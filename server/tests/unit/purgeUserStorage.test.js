/**
 * tests/unit/purgeUserStorage.test.js
 * Verifies the account-deletion Storage sweep removes public profile/cover
 * images and every private KYC + host-doc object, and never throws.
 */
// Names must be `mock`-prefixed to be referenced inside the jest.mock factory.
const mockListMap = {};
const mockRemove = jest.fn((keys) => Promise.resolve({ data: keys.map((name) => ({ name })), error: null }));
const mockRemoved = []; // `${bucket}:${key}`, in order
let mockFrom;

jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    storage: {
      from: jest.fn((bucket) => ({
        // list resolves per (bucket, prefix) from mockListMap; default empty.
        list: jest.fn((prefix) =>
          Promise.resolve(mockListMap[`${bucket}:${prefix}`] || { data: [], error: null })),
        remove: (keys) => { mockRemoved.push(...keys.map((k) => `${bucket}:${k}`)); return mockRemove(keys); },
      })),
    },
    from: (...a) => mockFrom(...a),
  },
}));

const { supabaseAdmin } = require('../../config/supabase');
const { purgeUserStorage, hasSoldProducts, hasSoldCourses, hasPaidMembers, imagesPathFromUrl } = require('../../utils/purgeUserStorage');

const PUBLIC = 'https://proj.supabase.co/storage/v1/object/public/images/';

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockListMap)) delete mockListMap[k];
  mockRemoved.length = 0;
  process.env.SUPABASE_URL = 'https://proj.supabase.co';
  mockFrom = () => query({ data: [], error: null });
});

// A chainable query that resolves to `result` and reports its filters to `seen`.
const query = (result, seen = {}) => {
  const q = {
    select: () => q, delete: () => { seen.deleted = true; return q; },
    eq: (c, v) => { seen[c] = v; return q; }, in: (c, v) => { seen[c] = v; return q; },
    not: (c, op, v) => { seen[c] = `not ${op} ${v}`; return q; },
    then: (ok, bad) => Promise.resolve(result).then(ok, bad),
  };
  return q;
};
const files = (...names) => ({ data: names.map((name) => ({ name, id: name })), error: null });

describe('imagesPathFromUrl', () => {
  test('extracts the in-bucket path from a public images URL', () => {
    expect(imagesPathFromUrl(`${PUBLIC}profiles/a_1_x.jpg`)).toBe('profiles/a_1_x.jpg');
  });
  test('returns null for external / non-images / empty URLs', () => {
    expect(imagesPathFromUrl('https://lh3.googleusercontent.com/a/x')).toBeNull();
    expect(imagesPathFromUrl('')).toBeNull();
    expect(imagesPathFromUrl(null)).toBeNull();
    expect(imagesPathFromUrl('not a url')).toBeNull();
  });
});

describe('purgeUserStorage', () => {
  test('removes profile + cover images and all KYC/host-doc files', async () => {
    mockListMap['kyc:u1'] = { data: [{ name: 'selfie_1.jpg', id: 'x' }, { name: 'pan_2.pdf', id: 'y' }], error: null };
    mockListMap['kyc:host-docs/u1'] = { data: [{ name: 'agreement.pdf', id: 'z' }], error: null };

    const out = await purgeUserStorage('u1', {
      profile_image: `${PUBLIC}profiles/p.jpg`,
      cover_image: `${PUBLIC}covers/c.jpg`,
    });

    // images bucket removed with both derived keys
    expect(supabaseAdmin.storage.from).toHaveBeenCalledWith('images');
    expect(mockRemove).toHaveBeenCalledWith(['profiles/p.jpg', 'covers/c.jpg']);
    // kyc bucket removed with all three prefixed keys
    expect(mockRemove).toHaveBeenCalledWith(['u1/selfie_1.jpg', 'u1/pan_2.pdf', 'host-docs/u1/agreement.pdf']);
    expect(out).toMatchObject({ images: 2, kyc: 3 });
  });

  test('skips the images remove when there are no ownable image URLs', async () => {
    await purgeUserStorage('u1', { profile_image: 'https://lh3.googleusercontent.com/a/x', cover_image: null });
    // Only KYC list/remove paths run; no remove call with image keys.
    expect(mockRemove).not.toHaveBeenCalledWith(expect.arrayContaining(['profiles/p.jpg']));
  });

  test('never throws and returns zeros when userId is missing', async () => {
    await expect(purgeUserStorage(null)).resolves.toMatchObject({ images: 0, kyc: 0, support: 0, products: 0 });
  });

  test('removes every image the user uploaded, and no one else\'s', async () => {
    mockListMap['images:services'] = files('u1_1_a.jpg', 'u10_1_a.jpg', 'uX1_1_a.jpg');
    mockListMap['images:profiles'] = files('u1_2_old.jpg');
    await purgeUserStorage('u1');
    expect(mockRemoved.sort()).toEqual(['images:profiles/u1_2_old.jpg', 'images:services/u1_1_a.jpg']);
  });

  test('removes a profile row image only from the image folders, and not one naming another account', async () => {
    const ME = '11111111-1111-4111-8111-111111111111';
    const OTHER = '22222222-2222-4222-8222-222222222222';
    // Own images, in today's name shape and in shapes that carry no account id.
    for (const key of [`profiles/${ME}_1_a.jpg`, 'covers/1700000000_old name.jpg', `uploads/${ME.toUpperCase()}.png`]) {
      mockRemoved.length = 0;
      await purgeUserStorage(ME, { profile_image: PUBLIC + encodeURI(key) });
      expect(mockRemoved).toEqual([`images:${key}`]);
    }
    mockRemoved.length = 0;
    await purgeUserStorage(ME, { profile_image: `${PUBLIC}profiles/${OTHER}_1_a.jpg`, cover_image: `${PUBLIC}blog/post.webp` });
    await purgeUserStorage(ME, { profile_image: `${PUBLIC}root.jpg` });
    expect(mockRemoved).toEqual([]);
  });

  test('community photos: the post stops pointing at the photo before the file goes', async () => {
    mockListMap['images:community'] = files('u1_1_a.jpg');
    mockListMap['community-private:community'] = files('u1_2_b.jpg');
    const calls = [];
    mockFrom = (t) => {
      if (t !== 'community_media') return query({ data: [], error: null });
      const seen = { removedBefore: mockRemoved.length };
      calls.push(seen);
      return query({ error: null }, seen);
    };
    await purgeUserStorage('u1');
    expect(calls.every((c) => c.deleted)).toBe(true);
    expect(calls[0].removedBefore).toBe(0);
    expect(calls.flatMap((c) => c.url)).toEqual(expect.arrayContaining([`${PUBLIC}community/u1_1_a.jpg`, 'private:community/u1_2_b.jpg']));
    expect(mockRemoved).toEqual(expect.arrayContaining(['images:community/u1_1_a.jpg', 'community-private:community/u1_2_b.jpg']));
  });

  test('community photos stay when the post rows could not be cleared', async () => {
    mockListMap['images:community'] = files('u1_1_a.jpg');
    mockFrom = (t) => query(t === 'community_media' ? { error: { message: 'down' } } : { data: [], error: null });
    await purgeUserStorage('u1');
    expect(mockRemoved).toEqual([]);
  });

  test('removes screenshots from the user\'s own support chats', async () => {
    const seen = {};
    mockFrom = (t) => (t === 'support_threads' ? query({ data: [{ id: 't1' }], error: null }, seen) : query({ data: [], error: null }));
    mockListMap['support:t1'] = files('1_a.png');
    const out = await purgeUserStorage('u1');
    expect(seen.user_id).toBe('u1');
    expect(mockRemoved).toEqual(['support:t1/1_a.png']);
    expect(out.support).toBe(1);
  });

  test('removes every product file, in both folder forms', async () => {
    mockListMap['products:products/u1'] = files('1_a.pdf', '2_b.pdf');
    mockListMap['products:u1'] = { data: [{ name: 'pack', id: null }], error: null }; // older nested folders
    mockListMap['products:u1/pack'] = files('pack.zip');
    const out = await purgeUserStorage('u1');
    expect(mockRemoved.sort()).toEqual(['products:products/u1/1_a.pdf', 'products:products/u1/2_b.pdf', 'products:u1/pack/pack.zip']);
    expect(out.products).toBe(3);
  });
});

describe('hasSoldCourses', () => {
  test('true when any of the host\'s courses has a paid or refunded purchase', async () => {
    const seen = {};
    const tables = [];
    mockFrom = (t) => { tables.push(t); return query({ count: 1, error: null }, seen); };
    await expect(hasSoldCourses('u1')).resolves.toBe(true);
    expect(tables).toEqual(['course_purchases']);
    expect(seen).toEqual({ host_id: 'u1', payment_status: ['paid', 'refunded'] });
  });

  test('false when none was bought', async () => {
    mockFrom = () => query({ count: 0, error: null });
    await expect(hasSoldCourses('u1')).resolves.toBe(false);
  });

  test('throws when the lookup fails or the count is missing', async () => {
    mockFrom = () => query({ count: null, error: { message: 'down' } });
    await expect(hasSoldCourses('u1')).rejects.toMatchObject({ message: 'down' });
    mockFrom = () => query({ count: null, error: null });
    await expect(hasSoldCourses('u1')).rejects.toThrow('sales count unavailable');
  });
});

describe('hasPaidMembers', () => {
  test('true when a member with a Razorpay subscription is active or past due', async () => {
    const seen = {};
    const tables = [];
    mockFrom = (t) => { tables.push(t); return query({ count: 1, error: null }, seen); };
    await expect(hasPaidMembers('u1')).resolves.toBe(true);
    expect(tables).toEqual(['community_membership_subscriptions']);
    expect(seen).toEqual({ host_id: 'u1', status: ['active', 'past_due'], razorpay_subscription_id: 'not is null' });
  });

  test('false when there is none', async () => {
    mockFrom = () => query({ count: 0, error: null });
    await expect(hasPaidMembers('u1')).resolves.toBe(false);
  });

  test('throws when the lookup fails or the count is missing', async () => {
    mockFrom = () => query({ count: null, error: { message: 'down' } });
    await expect(hasPaidMembers('u1')).rejects.toMatchObject({ message: 'down' });
    mockFrom = () => query({ count: null, error: null });
    await expect(hasPaidMembers('u1')).rejects.toThrow('count unavailable');
  });
});

describe('hasSoldProducts', () => {
  // p2 has no file: a sale of it still counts.
  const products = { data: [{ id: 'p1' }, { id: 'p2' }], error: null };
  const answer = (purchases, seen, filters) => (t) => (t === 'products' ? query(products, filters) : query(purchases, seen));

  test('true when any of the host\'s products has a paid or refunded purchase', async () => {
    const seen = {};
    const filters = {};
    mockFrom = answer({ count: 1, error: null }, seen, filters);
    await expect(hasSoldProducts('u1')).resolves.toBe(true);
    expect(filters.host_id).toBe('u1');
    expect(seen.product_id).toEqual(['p1', 'p2']);
    expect(seen.payment_status).toEqual(['paid', 'refunded']);
  });

  test('false when none was bought', async () => {
    mockFrom = answer({ count: 0, error: null });
    await expect(hasSoldProducts('u1')).resolves.toBe(false);
  });

  test('false with no second lookup when the host has no products', async () => {
    const tables = [];
    mockFrom = (t) => { tables.push(t); return query({ data: [], error: null }); };
    await expect(hasSoldProducts('u1')).resolves.toBe(false);
    expect(tables).toEqual(['products']);
  });

  test('throws when the count is missing, instead of reading it as not sold', async () => {
    mockFrom = answer({ count: null, error: null });
    await expect(hasSoldProducts('u1')).rejects.toThrow('sales count unavailable');
  });

  test('throws when a lookup fails', async () => {
    mockFrom = answer({ count: null, error: { message: 'down' } });
    await expect(hasSoldProducts('u1')).rejects.toMatchObject({ message: 'down' });
    mockFrom = () => query({ data: null, error: { message: 'down' } });
    await expect(hasSoldProducts('u1')).rejects.toMatchObject({ message: 'down' });
  });
});

describe('purgeUserStorage — R2', () => {
  const ENV = { R2_ACCOUNT_ID: 'acct1', R2_ACCESS_KEY_ID: 'id', R2_SECRET_ACCESS_KEY: 'dummy', R2_PRIVATE_BUCKET: 'files' };
  const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  const clear = () => { for (const k of Object.keys(ENV)) delete process.env[k]; };
  const realFetch = global.fetch;
  let warn;
  beforeEach(() => { Object.assign(process.env, ENV); warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => {
    global.fetch = realFetch;
    warn.mockRestore();
    clear();
    for (const [k, v] of Object.entries(saved)) if (v !== undefined) process.env[k] = v;
  });

  test('removes finished and temporary uploads of this user', async () => {
    const deleted = [];
    global.fetch = jest.fn(async (r) => {
      const u = new URL(r.url);
      if (r.method === 'DELETE') { deleted.push(u.pathname); return new Response(null, { status: 204 }); }
      const prefix = u.searchParams.get('prefix');
      const has = prefix === 'products/u1/' || prefix === 'incoming/products/u1/';
      return new Response(`<ListBucketResult>${has ? `<Contents><Key>${prefix}a.pdf</Key></Contents>` : ''}</ListBucketResult>`);
    });
    const out = await purgeUserStorage('u1');
    expect(deleted.sort()).toEqual(['/files/incoming/products/u1/a.pdf', '/files/products/u1/a.pdf']);
    expect(out.products).toBe(2);
  });

  test('asks R2 only for its two folders, at the same time, and deletes at most 10 at once', async () => {
    const prefixes = [];
    let listing = 0; let mostLists = 0; let deleting = 0; let mostDeletes = 0;
    const pause = () => new Promise((ok) => { setTimeout(ok, 100); }); // long enough for ten to be open at once on a busy computer
    global.fetch = jest.fn(async (r) => {
      const u = new URL(r.url);
      if (r.method === 'DELETE') {
        mostDeletes = Math.max(mostDeletes, ++deleting); await pause(); deleting -= 1;
        return new Response(null, { status: 204 });
      }
      const prefix = u.searchParams.get('prefix');
      prefixes.push(prefix);
      mostLists = Math.max(mostLists, ++listing); await pause(); listing -= 1;
      const keys = prefix === 'products/u1/' ? Array.from({ length: 25 }, (_, i) => `<Key>${prefix}${i}.pdf</Key>`) : [];
      return new Response(`<ListBucketResult>${keys.join('')}</ListBucketResult>`);
    });
    const out = await purgeUserStorage('u1');
    expect(prefixes.sort()).toEqual(['incoming/products/u1/', 'products/u1/']);
    expect(mostLists).toBe(2);
    expect(mostDeletes).toBe(10);
    expect(out.products).toBe(25);
  });

  test('an R2 failure is logged and does not fail the clean-up', async () => {
    mockListMap['products:products/u1'] = files('1_a.pdf');
    global.fetch = jest.fn(async () => new Response('', { status: 403 }));
    await expect(purgeUserStorage('u1')).resolves.toMatchObject({ products: 1 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('r2'), expect.any(String));
  });
});
