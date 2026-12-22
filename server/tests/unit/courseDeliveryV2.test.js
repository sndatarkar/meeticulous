/**
 * tests/unit/courseDeliveryV2.test.js
 * v3.247: delivery_mode (watch|online), access_url, free-preview lessons.
 */
// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../services/payoutEligibility', () => ({ ...jest.requireActual('../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/planService', () => ({ hostRate: jest.fn().mockResolvedValue(5) }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18 }) }));
const mockOrdersCreate = jest.fn().mockResolvedValue({ id: 'order_1', amount: 50000, currency: 'INR' });
jest.mock('../../services/razorpayConfig', () => ({
  getClient: async () => ({ orders: { create: mockOrdersCreate } }),
  getKeyId: async () => 'rzp_test',
}));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../services/courseEmails', () => ({ sendCourseEnrolled: jest.fn() }));
jest.mock('../../services/catalogSlug', () => ({ resolveCatalogItem: jest.fn(), UUID_RE: /./ }));

const { supabaseAdmin } = require('../../config/supabase');
const { resolveCatalogItem } = require('../../services/catalogSlug');
const { createCourse, updateCourse, getMyCourses, getCoursePublic, getCourseContent, getPurchasedCourses, createCourseOrder, materializeCoursePurchase, enrollFreeCourse, getCourseBuyers } = require('../../controllers/courseController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};
const req = (body = {}, params = {}, user = { id: 'host-1' }) => ({ body, params, user });

beforeEach(() => jest.clearAllMocks());

const reviewQuery = () => {
  const query = {
    select: () => query,
    eq: () => query,
    neq: (column, value) => {
      expect([column, value]).toEqual(['status', 'hidden']);
      return query;
    },
    order: () => query,
    limit: () => ({ data: [{ id: 'r1', rating: 5 }] }),
  };
  return query;
};

const wireHost = () => supabaseAdmin.from.mockImplementation((table) => {
  if (table === 'reviews') return reviewQuery();
  if (table === 'profiles') return { select: () => ({ eq: () => ({ single: () => ({ data: { id: 'host-1' } }) }) }) };
  return {};
});

describe('getCoursePublic', () => {
  test('strips video_url except on preview lessons and never sends access_url', async () => {
    wireHost();
    resolveCatalogItem.mockResolvedValue({
      error: null,
      data: {
        id: 'c1', title: 'C', price: 100, delivery_mode: 'online', access_url: 'https://drive/x',
        course_lessons: [
          { id: 'a', title: 'One', video_url: 'https://v/1', is_preview: true, sort_order: 0 },
          { id: 'b', title: 'Two', video_url: 'https://v/2', is_preview: false, sort_order: 1 },
        ],
      },
    });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    const json = r.json.mock.calls[0][0];
    expect(json.course_lessons[0].video_url).toBe('https://v/1');
    expect('video_url' in json.course_lessons[1]).toBe(false);
    expect('access_url' in json).toBe(false);
    expect(json.delivery_mode).toBe('online');
  });

  test('falls back to legacy columns when v3.247 is missing', async () => {
    wireHost();
    resolveCatalogItem
      .mockResolvedValueOnce({ data: null, error: { message: 'column courses.delivery_mode does not exist' } })
      .mockResolvedValueOnce({
        error: null,
        data: { id: 'c1', title: 'C', price: 100, course_lessons: [{ id: 'a', title: 'One', sort_order: 0 }] },
      });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect(r.status).not.toHaveBeenCalled();
    const json = r.json.mock.calls[0][0];
    expect(json.delivery_mode).toBe('watch');
    expect('video_url' in json.course_lessons[0]).toBe(false);
  });
});

describe('createCourse delivery', () => {
  const wireCreate = (captured) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return {
      select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
      insert: (p) => { captured.course = p; return { select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }; },
    };
    if (table === 'course_lessons') return {
      delete: () => ({ eq: () => ({}) }),
      insert: (rows) => { captured.lessons = rows; return {}; },
    };
    return {};
  });

  test('rejects online mode without an https access link', async () => {
    const r = res();
    await createCourse(req({ title: 'X', price: 100, delivery_mode: 'online', access_url: 'drive.google.com/x' }), r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('stores delivery fields and lesson previews', async () => {
    const cap = {};
    wireCreate(cap);
    const r = res();
    await createCourse(req({
      title: 'X', price: 100, delivery_mode: 'online', access_url: 'https://drive.google.com/x',
      lessons: [{ title: 'Intro', video_url: 'https://v/1', is_preview: true }, { title: 'Title only' }],
    }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect(cap.course).toMatchObject({ delivery_mode: 'online', access_url: 'https://drive.google.com/x' });
    expect(cap.lessons).toHaveLength(2);
    expect(cap.lessons[0]).toMatchObject({ is_preview: true });
    expect(cap.lessons[1]).toMatchObject({ title: 'Title only', video_url: '', is_preview: false });
  });
});

describe('getCourseContent', () => {
  test('returns access_url and the buyer google email to a paid buyer', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => ({ data: { host_id: 'someone' } }),
            single: () => ({ data: { id: 'c1', title: 'C', delivery_mode: 'online', access_url: 'https://drive/x', course_lessons: [] }, error: null }),
          }),
        }),
      };
      if (table === 'course_purchases') return {
        select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: () => ({ data: { id: 'p1', buyer_google_email: 'b@gmail.com' } }) }) }) }) }) }),
      };
      return {};
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'buyer-1' }), r);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({
      delivery_mode: 'online', access_url: 'https://drive/x', google_email: 'b@gmail.com',
    }));
  });
});

const MISSING = { message: 'column courses.delivery_mode does not exist' };

describe('v3.247 missing-column handling', () => {
  const coursesTable = (insertImpl) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return {
      select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
      insert: insertImpl,
    };
    return { delete: () => ({ eq: () => ({}) }), insert: () => ({}) };
  });

  test('createCourse: online + missing columns -> 503, no retry', async () => {
    const insert = jest.fn(() => ({ select: () => ({ single: () => ({ data: null, error: MISSING }) }) }));
    coursesTable(insert);
    const r = res();
    await createCourse(req({ title: 'X', price: 1, delivery_mode: 'online', access_url: 'https://d/x' }), r);
    expect(r.status).toHaveBeenCalledWith(503);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  test('createCourse: watch + missing columns -> silent retry without delivery fields', async () => {
    const calls = [];
    coursesTable((p) => { calls.push(p); return { select: () => ({ single: () => (calls.length === 1 ? { data: null, error: MISSING } : { data: { id: 'c1', ...p }, error: null }) }) }; });
    const r = res();
    await createCourse(req({ title: 'X', price: 1 }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect('delivery_mode' in calls[1]).toBe(false);
  });

  test('updateCourse: online + missing columns -> 503', async () => {
    const update = jest.fn(() => ({ eq: () => ({ eq: () => ({ select: () => ({ single: () => ({ data: null, error: MISSING }) }) }) }) }));
    supabaseAdmin.from.mockImplementation(() => ({ update }));
    const r = res();
    await updateCourse(req({ delivery_mode: 'online', access_url: 'https://d/x' }, { id: 'c1' }), r);
    expect(r.status).toHaveBeenCalledWith(503);
    expect(update).toHaveBeenCalledTimes(1);
  });

  test('replaceLessons retries without is_preview on a missing column', async () => {
    const inserts = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
        insert: (p) => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }),
      };
      return { delete: () => ({ eq: () => ({}) }), insert: (rows) => { inserts.push(rows); return inserts.length === 1 ? { error: { message: 'Could not find the is_preview column' } } : {}; } };
    });
    const r = res();
    await createCourse(req({ title: 'X', price: 1, lessons: [{ title: 'A', is_preview: true }] }), r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect('is_preview' in inserts[1][0]).toBe(false);
  });

  test('replaceLessons: a real insert error surfaces as 500 (no silent loss)', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return {
        select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
        insert: (p) => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...p }, error: null }) }) }),
      };
      return { delete: () => ({ eq: () => ({}) }), insert: () => ({ error: { message: 'boom' } }) };
    });
    const r = res();
    await createCourse(req({ title: 'X', price: 1, lessons: [{ title: 'A' }] }), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});

describe('updateCourse partial delivery merge', () => {
  const wire = (stored, captured) => supabaseAdmin.from.mockImplementation(() => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => ({ data: stored }) }) }) }),
    update: (u) => { captured.u = u; return { eq: () => ({ eq: () => ({ select: () => ({ single: () => ({ data: { id: 'c1', ...u }, error: null }) }) }) }) }; },
  }));

  test('PUT {access_url} on an online course stays online', async () => {
    const cap = {};
    wire({ delivery_mode: 'online', access_url: 'https://old' }, cap);
    const r = res();
    await updateCourse(req({ access_url: 'https://new' }, { id: 'c1' }), r);
    expect(cap.u).toMatchObject({ delivery_mode: 'online', access_url: 'https://new' });
  });

  test('PUT {delivery_mode:online} uses the stored link', async () => {
    const cap = {};
    wire({ delivery_mode: 'watch', access_url: 'https://stored' }, cap);
    const r = res();
    await updateCourse(req({ delivery_mode: 'online' }, { id: 'c1' }), r);
    expect(cap.u).toMatchObject({ delivery_mode: 'online', access_url: 'https://stored' });
  });
});

describe('legacy fallbacks and payload hygiene', () => {
  test('non-http preview video_url is stripped from the public payload', async () => {
    wireHost();
    resolveCatalogItem.mockResolvedValue({ error: null, data: { id: 'c1', price: 1, course_lessons: [{ id: 'a', title: 'A', video_url: 'javascript:alert(1)', is_preview: true, sort_order: 0 }] } });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect('video_url' in r.json.mock.calls[0][0].course_lessons[0]).toBe(false);
  });

  test('getCoursePublic fallback fires through the real resolveCatalogItem', async () => {
    resolveCatalogItem.mockImplementation(jest.requireActual('../../services/catalogSlug').resolveCatalogItem);
    const cols = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'reviews') return reviewQuery();
      if (table === 'profiles') return { select: () => ({ eq: () => ({ single: () => ({ data: { id: 'host-1' } }) }) }) };
      return { select: (c) => {
        cols.push(c);
        const q = { eq: () => q, maybeSingle: () => (c.includes('delivery_mode') ? { data: null, error: MISSING } : { data: { id: 'c1', price: 1, course_lessons: [] }, error: null }) };
        return q;
      } };
    });
    const r = res();
    await getCoursePublic(req({}, { username: 'u', slug: 's' }), r);
    expect(cols).toHaveLength(2);
    expect(r.json.mock.calls[0][0].reviews).toEqual([{ id: 'r1', rating: 5 }]);
    expect(r.json.mock.calls[0][0].delivery_mode).toBe('watch');
  });

  test('getMyCourses falls back to legacy lesson columns', async () => {
    const sel = [];
    supabaseAdmin.from.mockImplementation(() => ({
      select: (c) => { sel.push(c); return { eq: () => ({ order: () => (c.includes('is_preview') ? { data: null, error: { message: 'column course_lessons.is_preview does not exist' } } : { data: [], error: null }) }) }; },
    }));
    const r = res();
    await getMyCourses(req(), r);
    expect(sel).toHaveLength(2);
    expect(r.status).not.toHaveBeenCalled();
  });

  test('getCourseContent: hasAccess falls back to id-only select on missing buyer_google_email', async () => {
    const cols = [];
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return { select: () => ({ eq: () => ({
        maybeSingle: () => ({ data: { host_id: 'x' } }),
        single: () => ({ data: { id: 'c1', course_lessons: [] }, error: null }),
      }) }) };
      return { select: (c) => { cols.push(c); const q = { eq: () => q, limit: () => q, maybeSingle: () => (c.includes('buyer_google_email') ? { data: null, error: { message: 'column course_purchases.buyer_google_email does not exist' } } : { data: { id: 'p1' } }) }; return q; } };
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'b' }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json.mock.calls[0][0].google_email).toBeNull();
  });

  test('getCourseContent: a non-missing-column purchase error is a 500, not a false 403', async () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return { select: () => ({ eq: () => ({ maybeSingle: () => ({ data: { host_id: 'x' } }) }) }) };
      return { select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: () => ({ data: null, error: { message: 'connection reset' } }) }; return q; } };
    });
    const r = res();
    await getCourseContent(req({}, { id: 'c1' }, { id: 'b' }), r);
    expect(r.status).toHaveBeenCalledWith(500);
  });
});

describe('orders, free enroll, buyers', () => {
  const COURSE = { id: 'c1', title: 'T', price: 500, host_id: 'h1', is_active: true, delivery_mode: 'online' };
  // courses.select().eq().single() -> course; purchases lookups -> `owned`.
  const wireCheckout = (course, { owned = null, inserts = [], insertErrors = [] } = {}) =>
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'courses') return { select: () => ({ eq: () => ({ single: async () => ({ data: course }) }) }) };
      return {
        select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: async () => ({ data: owned }) }; return q; },
        insert: (row) => { inserts.push(row); const err = insertErrors.shift() || null;
          return { select: () => ({ single: async () => ({ data: err ? null : { id: 'p1' }, error: err }) }), error: err, then: (f) => f({ error: err }) }; },
      };
    });
  const user = { id: 'buyer-1', phone: '+919999900000' };

  test('create-order for an online course without a valid google_email is 400', async () => {
    wireCheckout(COURSE);
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', google_email: 'nope' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json.mock.calls[0][0].message).toMatch(/Google email/);
    expect(mockOrdersCreate).not.toHaveBeenCalled();
  });

  test('create-order puts google_email, buyer_name, buyer_email, buyer_phone in order notes', async () => {
    wireCheckout(COURSE);
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', google_email: ' Me@Gmail.com ', buyer_name: 'A'.repeat(150), buyer_email: 'B@X.com', buyer_gstin: '27abcde1234f1z5' }, user }, r);
    expect(mockOrdersCreate.mock.calls[0][0].notes).toMatchObject({
      buyer_gstin: '27ABCDE1234F1Z5', google_email: 'me@gmail.com', buyer_name: 'A'.repeat(100), buyer_email: 'b@x.com', buyer_phone: '+919999900000',
    });
  });

  test('materializeCoursePurchase writes buyer details + buyer_google_email from notes', async () => {
    const inserts = [];
    wireCheckout(null, { inserts });
    await materializeCoursePurchase({
      course: { id: 'c1', host_id: 'h1' }, orderId: 'o1', paymentId: 'p1',
      notes: { course_price: '500', buyer_id: 'b1', buyer_name: 'Ann', buyer_email: 'a@x.com', buyer_phone: '+91', google_email: 'ann@gmail.com' },
    });
    expect(inserts[0]).toMatchObject({ buyer_name: 'Ann', buyer_email: 'a@x.com', buyer_phone: '+91', buyer_google_email: 'ann@gmail.com', payment_status: 'paid' });
  });

  test('materializeCoursePurchase retries without buyer_google_email, then without commission columns', async () => {
    const inserts = [];
    wireCheckout(null, { inserts, insertErrors: [
      { message: 'column course_purchases.buyer_google_email does not exist' },
      { message: 'column course_purchases.buyer_google_email does not exist' },
      { message: 'column course_purchases.commission_applied does not exist' },
    ] });
    const out = await materializeCoursePurchase({
      course: { id: 'c1', host_id: 'h1' }, orderId: 'o1', paymentId: 'p1',
      notes: { course_price: '500', commission_pct: '5', google_email: 'ann@gmail.com' },
    });
    expect(inserts).toHaveLength(4);
    expect('buyer_google_email' in inserts[2]).toBe(false);
    expect('commission_applied' in inserts[2]).toBe(true);
    expect('commission_applied' in inserts[3]).toBe(false);
    expect(inserts[3].payment_status).toBe('paid');
    expect(out.reused).toBe(false);
  });

  test('materializeCoursePurchase keeps buyer_google_email when only the commission columns are missing', async () => {
    const inserts = [];
    const missing = { message: 'column course_purchases.commission_applied does not exist' };
    wireCheckout(null, { inserts, insertErrors: [missing, missing, missing] });
    await materializeCoursePurchase({
      course: { id: 'c1', host_id: 'h1' }, orderId: 'o1', paymentId: 'p1',
      notes: { course_price: '500', commission_pct: '5', google_email: 'ann@gmail.com' },
    });
    // full+google → payout+google → payout → row+google (lands: no commission, email kept)
    expect(inserts).toHaveLength(4);
    expect('commission_applied' in inserts[3]).toBe(false);
    expect(inserts[3].buyer_google_email).toBe('ann@gmail.com');
  });

  test('enroll-free grants a paid 0-amount purchase for a free active course', async () => {
    const inserts = [];
    wireCheckout({ ...COURSE, price: 0, delivery_mode: 'watch' }, { inserts });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', buyer_name: 'Ann', buyer_phone: '9876543210', buyer_state: 'Maharashtra' }, user }, r);
    expect(inserts[0]).toMatchObject({ course_id: 'c1', host_id: 'h1', buyer_id: 'buyer-1', buyer_name: 'Ann', buyer_phone: '+919876543210', buyer_state: 'Maharashtra', amount_paid: 0, platform_fee: 0, payment_status: 'paid' });
    expect(supabaseAdmin.rpc).toHaveBeenCalledWith('increment_course_purchase_count', { row_id: 'c1' });
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1' });
  });

  test('enroll-free unique-violation (race) returns already_owned without incrementing', async () => {
    wireCheckout({ ...COURSE, price: 0, delivery_mode: 'watch' }, { insertErrors: [{ code: '23505', message: 'duplicate key' }] });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1' }, user }, r);
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1', already_owned: true });
    expect(supabaseAdmin.rpc).not.toHaveBeenCalled();
  });

  test('create-order omits empty buyer note keys', async () => {
    wireCheckout({ ...COURSE, delivery_mode: 'watch' });
    await createCourseOrder({ body: { course_id: 'c1' }, user: { id: 'buyer-1' } }, res());
    const notes = mockOrdersCreate.mock.calls[0][0].notes;
    for (const k of ['google_email', 'buyer_name', 'buyer_email', 'buyer_phone']) expect(k in notes).toBe(false);
  });

  test('enroll-free on a priced course is 400', async () => {
    wireCheckout(COURSE);
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', google_email: 'a@gmail.com' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('enroll-free twice returns already_owned without a second insert', async () => {
    const inserts = [];
    wireCheckout({ ...COURSE, price: 0, delivery_mode: 'watch' }, { inserts, owned: { id: 'p0' } });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1' }, user }, r);
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1', already_owned: true });
    expect(inserts).toHaveLength(0);
  });

  test('enroll-free online course needs google_email', async () => {
    wireCheckout({ ...COURSE, price: 0 });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json.mock.calls[0][0].message).toMatch(/Google email/);
  });

  test('getCourseBuyers 404s for a course the host does not own', async () => {
    supabaseAdmin.from.mockImplementation(() => ({ select: () => { const q = { eq: () => q, maybeSingle: async () => ({ data: null }) }; return q; } }));
    const r = res();
    await getCourseBuyers(req({}, { id: 'c1' }, { id: 'someone-else' }), r);
    expect(r.status).toHaveBeenCalledWith(404);
  });
});

describe('getPurchasedCourses', () => {
  const wirePurchases = (results, eqs) => supabaseAdmin.from.mockImplementation(() => ({
    select: (cols) => {
      const q = { cols, eq: (k, v) => { eqs.push([k, v]); return q; }, order: async () => results.shift() };
      return q;
    },
  }));

  test('includes the buyer review and purchase ID for editing', async () => {
    wirePurchases([{ data: [{ id: 'p', courses: { id: 'c' }, reviews: [
      { id: 'r', reviewer_id: 'buyer-1', rating: 5 },
    ] }] }], []);
    const r = res();
    await getPurchasedCourses(req({}, {}, { id: 'buyer-1' }), r);
    expect(r.json.mock.calls[0][0][0]).toMatchObject({ purchase_id: 'p', reviews_available: true, review: { id: 'r' } });
  });

  test('returns delivery mode, folder link and google email, scoped to the buyer', async () => {
    const eqs = [];
    wirePurchases([{ data: [{ created_at: 't', buyer_google_email: 'b@gmail.com', courses: { id: 'c1', title: 'C', delivery_mode: 'online', access_url: 'https://drive/x' } }], error: null }], eqs);
    const r = res();
    await getPurchasedCourses(req({}, {}, { id: 'buyer-1' }), r);
    expect(eqs).toEqual(expect.arrayContaining([['buyer_id', 'buyer-1'], ['payment_status', 'paid']]));
    expect(r.json.mock.calls[0][0][0]).toMatchObject({ id: 'c1', delivery_mode: 'online', access_url: 'https://drive/x', google_email: 'b@gmail.com', purchased_at: 't' });
  });

  test('falls back to legacy columns when v3.247 is missing', async () => {
    wirePurchases([
      { data: null, error: { message: 'column courses_1.delivery_mode does not exist' } },
      { data: [{ created_at: 't', courses: { id: 'c1', title: 'C' } }], error: null },
    ], []);
    const r = res();
    await getPurchasedCourses(req({}, {}, { id: 'buyer-1' }), r);
    expect(r.status).not.toHaveBeenCalled();
    expect(r.json.mock.calls[0][0][0]).toMatchObject({ id: 'c1', delivery_mode: 'watch', access_url: null, google_email: null });
  });
});
