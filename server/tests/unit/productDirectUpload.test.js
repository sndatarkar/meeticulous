/**
 * Paid product files that go straight from the host's browser to R2:
 * options -> start (signed upload link) -> finish (check, then move to the final key).
 */
const mockR2 = {};
let mockConfigured;
let mockFlag;
let mockProfile;
const mockPut = jest.fn();

jest.mock('../../services/storage/r2Store', () => () => (mockConfigured ? mockR2 : null));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async (k) => k === 'r2_product_files' && mockFlag) }));
jest.mock('../../services/storage/productFiles', () => ({
  ...jest.requireActual('../../services/storage/productFiles'),
  stores: () => [{ put: () => { throw new Error('the old path must not pick a store by position'); } }],
}));
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: () => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: mockProfile }) };
      return q;
    },
    storage: { from: (bucket) => ({
      upload: async (key) => { mockPut(bucket, key); return { error: null }; },
      getPublicUrl: (key) => ({ data: { publicUrl: `https://p.supabase.co/storage/v1/object/public/${bucket}/${key}` } }),
    }) },
  },
}));

const upload = require('../../controllers/uploadController');

const HOST = '11111111-2222-3333-4444-555555555555';
const OTHER = '99999999-8888-7777-6666-555555555555';
const MAX = 100 * 1024 * 1024;
const FAILED = 'File upload failed. Please try again.';
const TYPES = 'File type not supported. Allowed: PDF, DOC(X), PPT(X), XLS(X), ZIP, EPUB, MP3, PNG, JPG.';
const PDF = Buffer.from('%PDF-1.7 and more');

const call = async (handler, body) => {
  const out = { status: 200 };
  const res = { status: (s) => { out.status = s; return res; }, json: (b) => { out.body = b; return res; } };
  await handler({ user: { id: HOST }, body }, res);
  return out;
};

let logged;
beforeEach(() => {
  mockConfigured = true;
  mockFlag = true;
  mockProfile = { is_host: true };
  mockPut.mockClear();
  Object.assign(mockR2, {
    uploadUrl: jest.fn(async () => ({ url: 'https://signed-put', headers: { 'content-type': 'application/octet-stream' } })),
    head: jest.fn(async () => ({ size: 5000, etag: '"e1"' })),
    firstBytes: jest.fn(async () => PDF),
    copy: jest.fn(async () => true),
    remove: jest.fn(async () => 1),
    urlFor: (key) => `https://acct.r2.cloudflarestorage.com/files/${key}`,
  });
  logged = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => logged.mockRestore());

test('routes: all need a login, and start and finish share the upload limit', () => {
  const { protect } = require('../../middleware/authMiddleware');
  const { uploadLimiter } = require('../../middleware/security');
  const router = require('../../routes/uploadRoutes');
  const chain = (method, path) => router.stack
    .find((l) => l.route?.path === path && l.route.methods[method]).route.stack.map((s) => s.handle);
  expect(chain('get', '/product-file/options')).toEqual([protect, upload.productFileOptions]);
  expect(chain('post', '/product-file/start')).toEqual([protect, uploadLimiter, upload.startProductFile]);
  expect(chain('post', '/product-file/finish')).toEqual([protect, uploadLimiter, upload.finishProductFile]);
});

describe('options', () => {
  test('direct only when the switch is on and R2 is set up', async () => {
    expect((await call(upload.productFileOptions)).body).toEqual({ direct: true, max_bytes: 104857600 });
    mockFlag = false;
    expect((await call(upload.productFileOptions)).body).toEqual({ direct: false, max_bytes: 2097152 });
    mockFlag = true;
    mockConfigured = false;
    expect((await call(upload.productFileOptions)).body).toEqual({ direct: false, max_bytes: 2097152 });
  });
});

describe('start', () => {
  const start = (body) => call(upload.startProductFile, body);

  test('gives a 15-minute link to a temporary key in the host\'s own folder', async () => {
    const out = await start({ name: 'My Guide.PDF', size: MAX });
    expect(out.status).toBe(200);
    expect(out.body).toEqual({
      key: expect.stringMatching(new RegExp(`^incoming/products/${HOST}/\\d+_[a-z0-9]+\\.pdf$`)),
      url: 'https://signed-put',
      headers: { 'content-type': 'application/octet-stream' },
    });
    expect(mockR2.uploadUrl).toHaveBeenCalledWith(out.body.key, MAX, 900);
  });

  test.each([['the switch is off', () => { mockFlag = false; }], ['R2 is not set up', () => { mockConfigured = false; }]])(
    '409 when %s', async (_, off) => {
      off();
      const out = await start({ name: 'a.pdf', size: 10 });
      expect(out).toEqual({ status: 409, body: { message: 'Please refresh the page and try again.' } });
    },
  );

  test('403 for someone who is not a host', async () => {
    mockProfile = { is_host: false, role: 'guest' };
    expect(await start({ name: 'a.pdf', size: 10 })).toEqual({ status: 403, body: { message: 'Only vendors can upload files.' } });
  });

  test.each([0, -1, MAX + 1, 1.5, '10', [10], null, undefined, NaN])('400 for the size %p', async (size) => {
    expect(await start({ name: 'a.pdf', size })).toEqual({ status: 400, body: { message: 'File size must be under 100 MB' } });
    expect(mockR2.uploadUrl).not.toHaveBeenCalled();
  });

  test.each(['a.exe', 'a.pdf/../x', '', undefined, null, ['a.pdf'], { toString: 'x' }])('400 for the name %p', async (name) => {
    expect(await start({ name, size: 10 })).toEqual({ status: 400, body: { message: TYPES } });
    expect(mockR2.uploadUrl).not.toHaveBeenCalled();
  });

  test('a missing body is a 400', async () => {
    expect((await start(undefined)).status).toBe(400);
  });

  test('an R2 failure gives the plain message', async () => {
    mockR2.uploadUrl.mockRejectedValue(new Error('r2: bad key'));
    expect(await start({ name: 'a.pdf', size: 10 })).toEqual({ status: 500, body: { message: FAILED } });
  });
});

describe('finish', () => {
  const FINAL = `products/${HOST}/1700000000000_ab12cd.pdf`;
  const KEY = `incoming/${FINAL}`;
  const finish = (key) => call(upload.finishProductFile, { key });

  test('checks the stored file, copies exactly that file, then removes the temporary one', async () => {
    const order = [];
    mockR2.copy.mockImplementation(async () => { order.push('copy'); return true; });
    mockR2.remove.mockImplementation(async () => { order.push('remove'); return 1; });
    expect(await finish(KEY)).toEqual({ status: 200, body: { url: mockR2.urlFor(FINAL), size: 5000 } });
    expect(mockR2.firstBytes).toHaveBeenCalledWith(KEY, 16, '"e1"');
    expect(mockR2.copy).toHaveBeenCalledWith(KEY, FINAL, '"e1"');
    expect(mockR2.remove).toHaveBeenCalledWith([KEY]);
    expect(order).toEqual(['copy', 'remove']);
  });

  test('works when the switch was turned off after start', async () => {
    mockFlag = false;
    expect((await finish(KEY)).status).toBe(200);
  });

  test('409 when R2 is no longer set up', async () => {
    mockConfigured = false;
    expect((await finish(KEY)).status).toBe(409);
  });

  test.each([
    FINAL, `incoming/products/${OTHER}/1_a.pdf`, `incoming/products/${HOST}/../${OTHER}/1_a.pdf`,
    `incoming/products/${HOST}/%2e%2e/a.pdf`, `incoming/incoming/${FINAL}`, `incoming/products/${HOST}/a.exe`,
    `incoming/products/${HOST}/a`, 'incoming/', '', undefined, null, 5, [KEY], { key: KEY },
  ])('400 for the key %p, without asking R2', async (key) => {
    expect((await finish(key)).status).toBe(400);
    expect(mockR2.head).not.toHaveBeenCalled();
    expect(mockR2.copy).not.toHaveBeenCalled();
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  // Two finish calls can overlap: the other one copies the file and removes the temporary one.
  test.each(['firstBytes', 'copy'])('when %s fails but the file is already final, it answers with it', async (step) => {
    mockR2.head.mockImplementation(async (k) => (k === KEY ? { size: 5000, etag: '"e1"' } : { size: 5000 }));
    mockR2[step].mockRejectedValue(new Error(`r2 ${step} failed: 404`));
    expect(await finish(KEY)).toEqual({ status: 200, body: { url: mockR2.urlFor(FINAL), size: 5000 } });
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  test.each([
    ['is missing', async () => null],
    ['is too large', async () => ({ size: MAX + 1 })],
    ['cannot be read', async () => { throw new Error('r2 head failed: 500'); }],
  ])('a failed copy stays an error when the final file %s', async (_name, final) => {
    mockR2.head.mockImplementation(async (k) => (k === KEY ? { size: 5000, etag: '"e1"' } : final()));
    mockR2.copy.mockRejectedValue(new Error('r2 copy failed: 412'));
    expect(await finish(KEY)).toEqual({ status: 500, body: { message: FAILED } });
    expect(mockR2.head).toHaveBeenCalledWith(FINAL);
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  test('a repeated finish after success gives the same answer', async () => {
    mockR2.head.mockImplementation(async (key) => (key === FINAL ? { size: 5000, etag: '"e2"' } : null));
    expect(await finish(KEY)).toEqual({ status: 200, body: { url: mockR2.urlFor(FINAL), size: 5000 } });
    expect(mockR2.copy).not.toHaveBeenCalled();
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  test.each([0, MAX + 1])('a final file of size %p is not accepted for a repeated finish', async (size) => {
    mockR2.head.mockImplementation(async (key) => (key === FINAL ? { size, etag: '"e2"' } : null));
    expect((await finish(KEY)).status).toBe(400);
  });

  test('400 when there is no temporary and no final file', async () => {
    mockR2.head.mockResolvedValue(null);
    expect(await finish(KEY)).toEqual({ status: 400, body: { message: 'Upload not found. Please try again.' } });
    expect(mockR2.copy).not.toHaveBeenCalled();
  });

  test.each([0, MAX + 1])('a stored size of %p is refused and the file removed', async (size) => {
    mockR2.head.mockResolvedValue({ size, etag: '"e1"' });
    expect(await finish(KEY)).toEqual({ status: 400, body: { message: 'File size must be under 100 MB' } });
    expect(mockR2.remove).toHaveBeenCalledWith([KEY]);
    expect(mockR2.copy).not.toHaveBeenCalled();
  });

  test.each([Buffer.from('<html>hello</html>'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]), Buffer.from('%P')])(
    'content that is not the declared type is refused and the file removed', async (bytes) => {
      mockR2.firstBytes.mockResolvedValue(bytes);
      expect(await finish(KEY)).toEqual({ status: 400, body: { message: 'File content is not a valid file of the declared type.' } });
      expect(mockR2.remove).toHaveBeenCalledWith([KEY]);
      expect(mockR2.copy).not.toHaveBeenCalled();
    },
  );

  test('a missing ETag is a failure: nothing is copied or removed', async () => {
    mockR2.head.mockResolvedValue({ size: 5000, etag: null });
    expect(await finish(KEY)).toEqual({ status: 500, body: { message: FAILED } });
    expect(mockR2.copy).not.toHaveBeenCalled();
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  test.each(['head', 'firstBytes', 'copy'])('a failed %s gives the plain message and keeps the temporary file', async (op) => {
    mockR2.head.mockImplementation(async (k) => (k === KEY ? { size: 5000, etag: '"e1"' } : null)); // no final file yet
    mockR2[op].mockRejectedValue(new Error(`r2 ${op} failed: TimeoutError`));
    expect(await finish(KEY)).toEqual({ status: 500, body: { message: FAILED } });
    expect(mockR2.remove).not.toHaveBeenCalled();
  });

  test('a temporary file that could not be removed does not fail the upload', async () => {
    mockR2.remove.mockResolvedValue(0);
    expect((await finish(KEY)).status).toBe(200);
  });
});

test('the old upload path always saves to Supabase, even with R2 on', async () => {
  const out = { };
  const res = { status: (s) => { out.status = s; return res; }, json: (b) => { out.body = b; return res; } };
  await upload.uploadProductFile({ user: { id: HOST }, file: { size: PDF.length, buffer: PDF, originalname: 'a.pdf' } }, res);
  expect(out.status).toBeUndefined();
  expect(out.body.url).toContain('https://p.supabase.co/');
  expect(mockPut).toHaveBeenCalledWith('products', expect.stringMatching(new RegExp(`^products/${HOST}/`)));
});
