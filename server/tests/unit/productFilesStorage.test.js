/**
 * tests/unit/productFilesStorage.test.js
 * The storage layer for paid product files, and the listing rules the
 * account-deletion clean-up depends on.
 */
const mockApi = {};
const mockFrom = jest.fn(() => mockApi);

jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    storage: { from: (...a) => mockFrom(...a) },
    from: () => {
      const q = { select: () => q, delete: () => q, eq: () => q, in: () => q, then: (ok) => ok({ data: [], error: null }) };
      return q;
    },
  },
}));

const { purgeUserStorage } = require('../../utils/purgeUserStorage');

const file = (name) => ({ name, id: name });
const listing = (data) => Promise.resolve({ data, error: null });

beforeEach(() => {
  mockFrom.mockClear();
  mockApi.list = jest.fn(() => listing([]));
  mockApi.remove = jest.fn((keys) => listing(keys));
  mockApi.upload = jest.fn(() => listing({}));
  mockApi.createSignedUrl = jest.fn(() => listing({ signedUrl: 'https://signed/x' }));
  mockApi.getPublicUrl = jest.fn((key) => ({ data: { publicUrl: `https://p.supabase.co/storage/v1/object/public/products/${key}` } }));
});

describe('clean-up listing', () => {
  test('reads every page of 1000', async () => {
    const full = Array.from({ length: 1000 }, (_, i) => file(`${i}.pdf`));
    mockApi.list = jest.fn((prefix, { offset }) => listing(
      prefix !== 'products/u1' ? [] : offset === 0 ? full : [file('last.pdf')],
    ));
    const out = await purgeUserStorage('u1');
    expect(mockApi.list).toHaveBeenCalledWith('products/u1', { limit: 1000, offset: 1000 });
    expect(out.products).toBe(1001);
  });

  test('searches by name start, then checks the name itself', async () => {
    mockApi.list = jest.fn((prefix) => listing(prefix === 'covers' ? [file('U1_a.jpg'), file('u1x_b.jpg'), file('u1_c.jpg')] : []));
    await purgeUserStorage('u1');
    expect(mockApi.list).toHaveBeenCalledWith('covers', { limit: 1000, offset: 0, search: 'u1_' });
    expect(mockApi.remove.mock.calls).toEqual([[['covers/u1_c.jpg']]]);
  });

  test('goes into sub-folders', async () => {
    mockApi.list = jest.fn((prefix) => listing(
      prefix === 'u1' ? [{ name: 'a', id: null }] : prefix === 'u1/a' ? [{ name: 'b', id: null }] : prefix === 'u1/a/b' ? [file('c.zip')] : [],
    ));
    await purgeUserStorage('u1');
    expect(mockApi.remove).toHaveBeenCalledWith(['u1/a/b/c.zip']);
  });

  test('a listing that fails or throws does not throw out', async () => {
    mockApi.list = jest.fn((prefix) => (prefix === 'u1' ? Promise.reject(new Error('down')) : Promise.resolve({ data: null, error: { message: 'down' } })));
    await expect(purgeUserStorage('u1')).resolves.toEqual({ images: 0, kyc: 0, support: 0, products: 0 });
  });

  test('a removal that throws does not throw out', async () => {
    mockApi.list = jest.fn((prefix) => listing(prefix === 'u1' ? [file('a.pdf')] : []));
    mockApi.remove = jest.fn(() => Promise.reject(new Error('down')));
    await expect(purgeUserStorage('u1')).resolves.toMatchObject({ products: 0 });
  });
});

describe('supabaseStore', () => {
  const store = () => require('../../services/storage/supabaseStore')('products');

  test('put stores the file as a download, and may overwrite', async () => {
    const buf = Buffer.from('%PDF');
    await store().put('products/h1/a.pdf', buf);
    expect(mockFrom).toHaveBeenCalledWith('products');
    expect(mockApi.upload).toHaveBeenCalledWith('products/h1/a.pdf', buf,
      { upsert: true, contentType: 'application/octet-stream', contentDisposition: 'attachment' });
  });

  test('put throws the storage error', async () => {
    mockApi.upload = jest.fn(() => Promise.resolve({ data: null, error: { message: 'bucket missing' } }));
    await expect(store().put('k', Buffer.from('x'))).rejects.toEqual({ message: 'bucket missing' });
  });

  test('signedUrl gives the address for the asked time, or null', async () => {
    await expect(store().signedUrl('h1/a.pdf', 60, 'a.pdf')).resolves.toBe('https://signed/x');
    expect(mockApi.createSignedUrl).toHaveBeenCalledWith('h1/a.pdf', 60);
    mockApi.createSignedUrl = jest.fn(() => Promise.resolve({ data: null, error: { message: 'no' } }));
    await expect(store().signedUrl('h1/a.pdf', 60)).resolves.toBeNull();
  });

  test('list returns full keys', async () => {
    mockApi.list = jest.fn((prefix) => listing(prefix === 'u1' ? [{ name: 'a', id: null }, file('b.pdf')] : [file('c.pdf')]));
    await expect(store().list('u1')).resolves.toEqual(['u1/a/c.pdf', 'u1/b.pdf']);
  });

  test('remove returns how many went, and 0 without a call for none', async () => {
    await expect(store().remove([])).resolves.toBe(0);
    expect(mockApi.remove).not.toHaveBeenCalled();
    await expect(store().remove(['a', 'b'])).resolves.toBe(2);
  });

  test('urlFor gives the saved address', () => {
    expect(store().urlFor('products/h1/a.pdf')).toBe('https://p.supabase.co/storage/v1/object/public/products/products/h1/a.pdf');
  });
});

describe('productFiles', () => {
  const productFiles = () => require('../../services/storage/productFiles');

  test('our saved address and a bare key are found, an external link is not', () => {
    const { locate, stores } = productFiles();
    const [store] = stores();
    expect(locate('https://p.supabase.co/storage/v1/object/public/products/h1/a.pdf')).toEqual({ store, key: 'h1/a.pdf' });
    expect(locate('h1/a.pdf')).toEqual({ store, key: 'h1/a.pdf' });
    expect(locate('https://drive.google.com/file/d/abc')).toBeNull();
    expect(locate('HTTP://example.com/a.pdf')).toBeNull();
  });

  test('the only store today is the products bucket', async () => {
    const { stores } = productFiles();
    expect(stores()).toHaveLength(1);
    await stores()[0].remove(['a']);
    expect(mockFrom).toHaveBeenCalledWith('products');
  });
});

describe('productFiles with R2', () => {
  const { locate, stores } = require('../../services/storage/productFiles');
  const ID = '11111111-2222-3333-4444-555555555555';
  const KEY = `products/${ID}/1_a.pdf`;
  const OURS = `https://acct1.r2.cloudflarestorage.com/files/${KEY}`;
  const ENV = { R2_ACCOUNT_ID: 'acct1', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'dummy', R2_PRIVATE_BUCKET: 'files' };
  const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  const clear = () => { for (const k of Object.keys(ENV)) delete process.env[k]; };
  beforeEach(() => Object.assign(process.env, ENV));
  afterEach(() => { clear(); for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v; });

  test('finds our own files, however the host name is written', () => {
    for (const url of [OURS, OURS.replace('https://acct1', 'HTTPS://ACCT1')]) {
      const found = locate(url);
      expect(found.key).toBe(KEY);
      expect(found.store.urlFor(found.key)).toBe(OURS);
    }
  });

  test.each([
    OURS.replace('acct1', 'acct2'), OURS.replace('acct1', 'files.acct2'), OURS.replace('acct1', 'xacct1'),
    OURS.replace('.r2.cloudflarestorage.com', '.r2.cloudflarestorage.com.evil.example'),
  ])('%s is an external link', (url) => expect(locate(url)).toBeNull());

  test.each([
    ['http', OURS.replace('https:', 'http:')],
    ['a double slash', OURS.replace('/files/', '//files/')],
    ['an encoded slash', OURS.replace('files/products', 'files%2Fproducts')],
    ['an encoded letter', OURS.replace('/files/', '/%66iles/')],
    ['the bucket as a sub-domain', `https://files.acct1.r2.cloudflarestorage.com/${KEY}`],
    ['a trailing dot on the host', OURS.replace('.com/', '.com./')],
    ['another port', OURS.replace('.com/', '.com:8443/')],
    ['another bucket on our account', OURS.replace('/files/', '/other/')],
    ['a bucket whose name starts with ours', OURS.replace('/files/', '/files2/')],
  ])('on our account, %s is ours with a key that is always refused', (_, url) => {
    const found = locate(url);
    expect(found).not.toBeNull();
    expect(require('../../utils/storageKey').isPlainKey(found.key)).toBe(false);
  });

  test('without R2 set up, an address shaped like ours has no store', () => {
    clear();
    expect(locate(OURS)).toEqual({ store: null, key: KEY });
    expect(locate(OURS.replace('/products/', '/incoming/products/'))).toEqual({ store: null, key: `incoming/${KEY}` });
    expect(locate('https://acct1.r2.cloudflarestorage.com/files/holiday.pdf')).toBeNull();
  });

  test('R2 is a second store only when it is set up', () => {
    expect(stores()).toHaveLength(2);
    clear();
    expect(stores()).toHaveLength(1);
  });
});
