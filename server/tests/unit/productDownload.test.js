'use strict';
/**
 * GET /api/products/download/:token
 *   - an uploaded file (our `products` bucket) is served through a short-lived signed URL;
 *   - an external File URL the host pasted (e.g. Google Drive) is returned as-is,
 *     not fed to Storage signing (which 404'd every paid buyer);
 *   - an expired link or a spent 3-download grant points the buyer at the
 *     self-serve "Get your link again" on the product page, not at the seller.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), storage: { from: jest.fn() } } }));
jest.mock('../../utils/httpError', () => ({ safeError: (res, e) => res.status(500).json({ message: String((e && e.message) || e) }) }));

const { supabaseAdmin } = require('../../config/supabase');
const { downloadProduct, freeDownload } = require('../../controllers/productController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};

const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString();
const PAST = new Date(Date.now() - 60 * 1000).toISOString();

let update;
let createSignedUrl;
const setup = (purchase) => {
  update = jest.fn(() => ({ eq: () => Promise.resolve({}) }));
  supabaseAdmin.from.mockImplementation(() => ({
    select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: purchase, error: null }) }) }),
    update,
  }));
  createSignedUrl = jest.fn((key) => Promise.resolve({ data: { signedUrl: `https://signed/${key}` }, error: null }));
  supabaseAdmin.storage.from.mockReturnValue({ createSignedUrl });
};

const purchase = (fileUrl, over = {}) => ({
  id: 'pur_1', payment_status: 'paid', download_token_expires_at: FUTURE, download_count: 0,
  products: { file_url: fileUrl, title: 'Guide' }, ...over,
});

const call = async () => {
  const r = res();
  await downloadProduct({ params: { token: 'tok' } }, r);
  return r;
};

beforeEach(() => jest.clearAllMocks());

describe('downloadProduct — file location', () => {
  test('uploaded file in our products bucket is signed', async () => {
    setup(purchase('https://x.supabase.co/storage/v1/object/public/products/h1/guide.pdf'));
    const r = await call();
    expect(createSignedUrl).toHaveBeenCalledWith('h1/guide.pdf', 60);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ file_url: 'https://signed/h1/guide.pdf', downloads_remaining: 2 }));
  });

  test('bare storage key is signed', async () => {
    setup(purchase('h1/guide.pdf'));
    const r = await call();
    expect(createSignedUrl).toHaveBeenCalledWith('h1/guide.pdf', 60);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ file_url: 'https://signed/h1/guide.pdf' }));
  });

  test('external File URL is returned as-is, never signed', async () => {
    const drive = 'https://drive.google.com/file/d/abc/view?usp=sharing';
    setup(purchase(drive));
    const r = await call();
    expect(createSignedUrl).not.toHaveBeenCalled();
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ file_url: drive, title: 'Guide', downloads_remaining: 2 }));
    expect(update).toHaveBeenCalledWith({ download_count: 1 });
  });

  test('a file that cannot be signed 404s without spending a download', async () => {
    setup(purchase('h1/missing.pdf'));
    createSignedUrl.mockResolvedValueOnce({ data: null, error: { message: 'not found' } });
    const r = await call();
    expect(r.status).toHaveBeenCalledWith(404);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('downloadProduct — only a plain file of this host is signed', () => {
  const HOST = '11111111-2222-3333-4444-555555555555';
  const OTHER = '99999999-8888-7777-6666-555555555555';
  const ours = 'https://x.supabase.co/storage/v1/object/public/products/';
  const of = (fileUrl) => ({ ...purchase(fileUrl), products: { file_url: fileUrl, title: 'Guide', host_id: HOST } });

  test.each([
    `${ours}products/${HOST}/1700000000000_ab12cd.pdf`,
    `${ours}${HOST}/guide.pdf`,
    'demo/guide.pdf',
  ])('signs %s', async (fileUrl) => {
    setup(of(fileUrl));
    const r = await call();
    expect(createSignedUrl).toHaveBeenCalledTimes(1);
    expect(r.status).not.toHaveBeenCalled();
  });

  test.each([
    `${ours}../kyc/${HOST}/pan_1_a.pdf`,
    `${ours}%2e%2e/kyc/${HOST}/pan_1_a.pdf`,
    `${ours}products/${HOST}/../../../kyc/x.pdf`,
    `https://elsewhere.example/object/public/products/../../bucket/kyc/empty`,
    `${ours}products/${OTHER}/1700000000000_ab12cd.pdf`,
    '../kyc/x.pdf',
  ])('refuses %s without calling storage or spending a download', async (fileUrl) => {
    setup(of(fileUrl));
    const r = await call();
    expect(createSignedUrl).not.toHaveBeenCalled();
    expect(r.status).toHaveBeenCalledWith(404);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('downloadProduct — lapsed grant points at self-serve resend', () => {
  test('expired link', async () => {
    setup(purchase('h1/guide.pdf', { download_token_expires_at: PAST }));
    const r = await call();
    expect(r.status).toHaveBeenCalledWith(410);
    const { message } = r.json.mock.calls[0][0];
    expect(message).toMatch(/Already bought it\? Get your link again/);
    expect(message).not.toMatch(/seller/i);
  });

  test('3-download limit reached', async () => {
    setup(purchase('h1/guide.pdf', { download_count: 3 }));
    const r = await call();
    expect(r.status).toHaveBeenCalledWith(410);
    const { message } = r.json.mock.calls[0][0];
    expect(message).toMatch(/Already bought it\? Get your link again/);
    expect(message).not.toMatch(/seller/i);
  });
});

describe('freeDownload — no file, no token', () => {
  test('a product with only a Product URL (no File URL) is refused before any purchase row', async () => {
    const insert = jest.fn();
    supabaseAdmin.from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({
        data: { id: 'prod_1', title: 'Guide', price: 0, host_id: 'h1', file_url: null, product_url: 'https://shop.example.com/guide' },
      }) }) }),
      insert,
    }));
    const r = res();
    await freeDownload({ user: { id: 'u1' }, body: { product_id: 'prod_1', buyer_email: 'b@x.com' } }, r);
    expect(r.status).toHaveBeenCalledWith(404);
    expect(insert).not.toHaveBeenCalled();
  });
});

test('freeDownload: a wrong code is tagged as the code, so checkout can say so', async () => {
  const spy = jest.spyOn(require('../../utils/otpStore'), 'verifyContact').mockResolvedValue({ valid: false });
  const r = res();
  await freeDownload({ body: { product_id: 'prod_1', buyer_email: 'b@x.com', otp: '000000' } }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ field: 'otp' }));
  spy.mockRestore();
});

describe('downloadProduct — files in R2', () => {
  const HOST = '11111111-2222-3333-4444-555555555555';
  const OTHER = '99999999-8888-7777-6666-555555555555';
  const r2 = 'https://acct1.r2.cloudflarestorage.com/files/';
  const ENV = { R2_ACCOUNT_ID: 'acct1', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'dummy', R2_PRIVATE_BUCKET: 'files' };
  const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  const clear = () => { for (const k of Object.keys(ENV)) delete process.env[k]; };
  const of = (fileUrl, title = 'Guide') => ({ ...purchase(fileUrl), products: { file_url: fileUrl, title, host_id: HOST } });
  const realFetch = global.fetch;
  const stored = (status) => { global.fetch = jest.fn(async () => new Response(null, { status, headers: { 'content-length': '9', etag: '"e"' } })); };
  beforeEach(() => { Object.assign(process.env, ENV); stored(200); });
  afterEach(() => { global.fetch = realFetch; clear(); for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; });

  test('is signed for 60 seconds and named after the product', async () => {
    setup(of(`${r2}products/${HOST}/1_a.pdf`, 'Yoga: été/1'));
    const r = await call();
    const u = new URL(r.json.mock.calls[0][0].file_url);
    expect(u.origin + u.pathname).toBe(`${r2}products/${HOST}/1_a.pdf`);
    expect(u.searchParams.get('X-Amz-Expires')).toBe('60');
    expect(u.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(u.searchParams.get('response-content-disposition')).toBe(`attachment; filename*=UTF-8''${encodeURIComponent('Yoga: été/1.pdf')}`);
    expect(createSignedUrl).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({ download_count: 1 });
  });

  test.each([['Guide.PDF', 'Guide.PDF'], ['Guide pdf', 'Guide pdf.pdf']])('the title %s downloads as %s', async (title, name) => {
    setup(of(`${r2}products/${HOST}/1_a.pdf`, title));
    const r = await call();
    expect(new URL(r.json.mock.calls[0][0].file_url).searchParams.get('response-content-disposition'))
      .toBe(`attachment; filename*=UTF-8''${encodeURIComponent(name)}`);
  });

  test.each([
    ['a file that is gone', () => stored(404), `${r2}products/${HOST}/1_a.pdf`],
    ['a file R2 cannot confirm', () => stored(403), `${r2}products/${HOST}/1_a.pdf`],
    ['an http address of ours', () => {}, `${r2}products/${HOST}/1_a.pdf`.replace('https:', 'http:')],
    ['another host\'s file', () => {}, `${r2}products/${OTHER}/1_a.pdf`],
    ['an address with a query', () => {}, `${r2}products/${HOST}/1_a.pdf?x=1`],
    ['our own file while R2 is not set up', clear, `${r2}products/${HOST}/1_a.pdf`],
  ])('%s is a 404 that spends no download', async (_, prepare, fileUrl) => {
    prepare();
    setup(of(fileUrl));
    const r = await call();
    expect(r.status).toHaveBeenCalledWith(404);
    expect(r.json).toHaveBeenCalledWith({ message: 'File not found. Contact the seller.' });
    expect(update).not.toHaveBeenCalled();
  });
});
