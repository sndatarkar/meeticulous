/**
 * tests/unit/productController.test.js
 * Tests createProduct/updateProduct persisting the v2.9 link fields
 * (product_url, file_name, file_size_bytes) with schema-fallback.
 */
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: { from: jest.fn() },
}));

const { supabaseAdmin } = require('../../config/supabase');
const { createProduct, updateProduct } = require('../../controllers/productController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};
const req = (body, params = {}, user = { id: 'host-1' }) => ({ body, params, user });

const SCHEMA_ERR = { message: "Could not find the 'product_url' column of 'products' in the schema cache" };

beforeEach(() => jest.clearAllMocks());

describe('createProduct — v2.9 link fields', () => {
  test('inserts product_url/file_name/file_size_bytes when columns exist', async () => {
    let inserted;
    supabaseAdmin.from.mockReturnValue({
      // uniqueHostSlug() looks up the host's existing slugs first.
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          like: jest.fn().mockResolvedValue({ data: [] }),
        }),
      }),
      insert: jest.fn().mockImplementation((p) => {
        inserted = p;
        return {
          select: jest.fn().mockReturnThis(),
          single: jest.fn().mockResolvedValue({ data: { id: 'p1', ...p }, error: null }),
        };
      }),
    });
    const r = res();
    await createProduct(
      req({
        title: 'Guide', price: 0,
        product_url: 'https://store.example/guide',
        file_url: 'https://cdn/x.pdf', file_name: 'guide.pdf', file_size_bytes: 12345,
      }),
      r,
    );
    expect(r.status).toHaveBeenCalledWith(201);
    expect(inserted.product_url).toBe('https://store.example/guide');
    expect(inserted.file_name).toBe('guide.pdf');
    expect(inserted.file_size_bytes).toBe(12345);
    // Ownership: insert payload must carry host_id = req.user.id
    expect(inserted.host_id).toBe('host-1');
  });

  test('falls back (drops new fields) and still creates when columns missing', async () => {
    const calls = [];
    supabaseAdmin.from.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          like: jest.fn().mockResolvedValue({ data: [] }),
        }),
      }),
      insert: jest.fn().mockImplementation((p) => {
        calls.push(p);
        const first = calls.length === 1;
        return {
          select: jest.fn().mockReturnThis(),
          single: jest.fn().mockResolvedValue(
            first
              ? { data: null, error: SCHEMA_ERR }
              : { data: { id: 'p1', ...p }, error: null },
          ),
        };
      }),
    });
    const r = res();
    await createProduct(
      req({
        title: 'Guide', price: 0,
        product_url: 'https://store.example/guide',
        file_name: 'guide.pdf', file_size_bytes: 12345,
      }),
      r,
    );
    expect(r.status).toHaveBeenCalledWith(201);
    // First insert had the new fields; the retry dropped them.
    expect(calls[0]).toHaveProperty('product_url');
    expect(calls[1]).not.toHaveProperty('product_url');
    expect(calls[1]).not.toHaveProperty('file_name');
    expect(calls[1]).not.toHaveProperty('file_size_bytes');
    expect(calls[1].title).toBe('Guide');
  });
});

describe('updateProduct — v2.9 link fields', () => {
  test('updates product_url/file_name/file_size_bytes when columns exist', async () => {
    let updated;
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockImplementation((p) => {
        updated = p;
        return {
          eq: jest.fn().mockReturnThis(),
          select: jest.fn().mockReturnThis(),
          single: jest.fn().mockResolvedValue({ data: { id: 'p1', ...p }, error: null }),
        };
      }),
    });
    const r = res();
    await updateProduct(
      req(
        { product_url: 'https://store.example/v2', file_name: 'v2.pdf', file_size_bytes: 999 },
        { id: 'p1' },
      ),
      r,
    );
    expect(updated.product_url).toBe('https://store.example/v2');
    expect(updated.file_name).toBe('v2.pdf');
    expect(updated.file_size_bytes).toBe(999);
  });

  test('enforces host_id ownership scope on update', async () => {
    // Capture every argument pair passed to .eq() on the update chain so we can
    // assert that BOTH .eq('id', productId) and .eq('host_id', userId) are applied.
    const eqCalls = [];
    const eqMock = jest.fn().mockImplementation((col, val) => {
      eqCalls.push([col, val]);
      return chainObj; // eslint-disable-line no-use-before-define
    });
    const chainObj = {
      eq: eqMock,
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockResolvedValue({ data: { id: 'p1', title: 'X' }, error: null }),
    };
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockReturnValue(chainObj),
    });

    const r = res();
    await updateProduct(req({ title: 'X' }, { id: 'p1' }, { id: 'vendor-42' }), r);

    // Must have called .eq('id', 'p1') and .eq('host_id', 'vendor-42')
    expect(eqCalls).toContainEqual(['id', 'p1']);
    expect(eqCalls).toContainEqual(['host_id', 'vendor-42']);
    expect(r.json).toHaveBeenCalled();
  });

  test('falls back (drops new fields) and still updates when columns missing', async () => {
    const calls = [];
    supabaseAdmin.from.mockReturnValue({
      update: jest.fn().mockImplementation((p) => {
        calls.push(p);
        const first = calls.length === 1;
        return {
          eq: jest.fn().mockReturnThis(),
          select: jest.fn().mockReturnThis(),
          single: jest.fn().mockResolvedValue(
            first
              ? { data: null, error: SCHEMA_ERR }
              : { data: { id: 'p1', ...p }, error: null },
          ),
        };
      }),
    });
    const r = res();
    await updateProduct(
      req({ title: 'New', product_url: 'https://x', file_name: 'n.pdf', file_size_bytes: 7 }, { id: 'p1' }),
      r,
    );
    expect(calls[0]).toHaveProperty('product_url');
    expect(calls[1]).not.toHaveProperty('product_url');
    expect(calls[1]).not.toHaveProperty('file_name');
    expect(calls[1]).not.toHaveProperty('file_size_bytes');
    expect(calls[1].title).toBe('New');
  });
});

describe('file_url — a link into our storage must be the host\'s own upload', () => {
  const HOST = '11111111-2222-3333-4444-555555555555';
  const OTHER = '99999999-8888-7777-6666-555555555555';
  const ours = 'https://x.supabase.co/storage/v1/object/public/products/';
  const bad = [
    `${ours}products/${OTHER}/a.pdf`, `${ours}../kyc/a.pdf`, `${ours}demo/a.pdf`, `${ours}products/${HOST}/%2e%2e/a.pdf`,
    'https://elsewhere.example/object/public/products/../../kyc/a.pdf',
  ];

  test.each(bad)('create refuses %s before any database call', async (file_url) => {
    const r = res();
    await createProduct(req({ title: 'Guide', price: 0, file_url }, {}, { id: HOST }), r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });

  const saved = (file_url) => {
    const save = jest.fn().mockReturnThis();
    supabaseAdmin.from.mockReturnValue({
      update: save, eq: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: { file_url }, error: null }),
      single: jest.fn().mockResolvedValue({ data: { id: 'p1' }, error: null }),
    });
    return save;
  };

  test.each(bad)('update refuses a change to %s and writes nothing', async (file_url) => {
    const save = saved(`${ours}products/${HOST}/1_a.pdf`);
    const r = res();
    await updateProduct(req({ file_url }, { id: 'p1' }, { id: HOST }), r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(save).not.toHaveBeenCalled();
  });

  test('an older link that the editor sends back unchanged does not block other edits', async () => {
    const old = `${ours}demo/a.pdf`;
    const save = saved(old);
    const r = res();
    await updateProduct(req({ title: 'New title', file_url: old }, { id: 'p1' }, { id: HOST }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: 'New title' }));
  });

  test.each([`${ours}products/${HOST}/1_a.pdf`, `${ours}${HOST}/a.pdf`, 'https://drive.google.com/file/d/abc/view?usp=sharing'])(
    'update keeps %s', async (file_url) => {
      const save = jest.fn().mockReturnThis();
      supabaseAdmin.from.mockReturnValue({
        update: save, eq: jest.fn().mockReturnThis(), select: jest.fn().mockReturnThis(),
        single: jest.fn().mockResolvedValue({ data: { id: 'p1' }, error: null }),
      });
      const r = res();
      await updateProduct(req({ file_url }, { id: 'p1' }, { id: HOST }), r);
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ file_url }));
    },
  );
});

describe('file_url — a link into our R2 bucket must be the host\'s own finished upload', () => {
  const HOST = '11111111-2222-3333-4444-555555555555';
  const OTHER = '99999999-8888-7777-6666-555555555555';
  const r2 = 'https://acct1.r2.cloudflarestorage.com/files/';
  const ENV = { R2_ACCOUNT_ID: 'acct1', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'dummy', R2_PRIVATE_BUCKET: 'files' };
  const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  const clear = () => { for (const k of Object.keys(ENV)) delete process.env[k]; };
  beforeEach(() => Object.assign(process.env, ENV));
  afterEach(() => { clear(); for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; });

  const create = async (file_url) => {
    const insert = jest.fn(() => ({ select: () => ({ single: async () => ({ data: { id: 'p1' }, error: null }) }) }));
    supabaseAdmin.from.mockReturnValue({ select: () => ({ eq: () => ({ like: async () => ({ data: [] }) }) }), insert });
    const r = res();
    await createProduct(req({ title: 'Guide', price: 0, file_url }, {}, { id: HOST }), r);
    return { r, insert };
  };
  const bad = [
    `${r2}products/${OTHER}/a.pdf`, `${r2}incoming/products/${HOST}/a.pdf`, `${r2}products/${HOST}/%2e%2e/${OTHER}/a.pdf`,
    `${r2}products/${HOST}/a.pdf?x=1`, `${r2}kyc/a.pdf`,
    `${r2}products/${HOST}/a.pdf`.replace('https:', 'http:'), `${r2}products/${HOST}/a.pdf`.replace('/files/', '/other/'),
  ];

  test.each(bad)('refuses %s', async (file_url) => {
    const { r, insert } = await create(file_url);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json.mock.calls[0][0].message).toBe('That file link is not one of your uploads. Please upload the file again.');
    expect(insert).not.toHaveBeenCalled();
  });

  test('refuses a temporary link while R2 is not set up', async () => {
    clear();
    expect((await create(bad[1])).insert).not.toHaveBeenCalled();
  });

  test('keeps the host\'s own file', async () => {
    const file_url = `${r2}products/${HOST}/1_a.pdf`;
    expect((await create(file_url)).insert).toHaveBeenCalledWith(expect.objectContaining({ file_url }));
  });
});
