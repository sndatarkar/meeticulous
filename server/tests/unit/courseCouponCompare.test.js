/**
 * tests/unit/courseCouponCompare.test.js
 * v3.248: courses.compare_price (struck-through "original price") + promo codes
 * on course checkout. Money path: the discount is always recomputed server-side.
 */
// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../services/payoutEligibility', () => ({ ...jest.requireActual('../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/planService', () => ({ hostRate: jest.fn().mockResolvedValue(10), showsBranding: jest.fn((p) => p.plan !== 'pro') }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18 }) }));
const mockOrdersCreate = jest.fn().mockResolvedValue({ id: 'order_1', amount: 40000, currency: 'INR' });
const mockOrdersFetch = jest.fn();
jest.mock('../../services/razorpayConfig', () => ({
  getClient: async () => ({ orders: { create: mockOrdersCreate, fetch: mockOrdersFetch } }),
  getKeyId: async () => 'rzp_test',
  getKeySecret: async () => 'secret',
}));
jest.mock('../../utils/razorpaySignature', () => ({ verifySignature: jest.fn(() => true) }));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../services/catalogSlug', () => ({ resolveCatalogItem: jest.fn(), UUID_RE: /./ }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/couponService', () => ({
  ...jest.requireActual('../../services/couponService'),
  validate: jest.fn(),
  redeem: jest.fn(),
}));

const { supabaseAdmin } = require('../../config/supabase');
const { resolveCatalogItem } = require('../../services/catalogSlug');
const featureFlags = require('../../services/featureFlags');
const couponService = require('../../services/couponService');
const {
  createCourse, updateCourse, getCoursePublic, createCourseOrder, enrollFreeCourse,
  verifyCoursePayment, materializeCoursePurchase, validateCourseCoupon, getHostCoursesPublic,
} = require('../../controllers/courseController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};
const user = { id: 'buyer-1', phone: '+919999900000' };
const COURSE = { id: 'c1', title: 'T', price: 500, host_id: 'h1', is_active: true, delivery_mode: 'watch' };
const COUPON = { id: 'cp1', code: 'SAVE20' };

// rpc mock: claim_coupon_redemption answers from `claims` (true → claimed id, false → null).
let claims;
const rpcCalls = (name) => supabaseAdmin.rpc.mock.calls.filter((c) => c[0] === name);
beforeEach(() => {
  jest.clearAllMocks();
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  claims = [];
  supabaseAdmin.rpc.mockImplementation(async (name, args) => {
    if (name === 'claim_coupon_redemption') return { data: (claims.length ? claims.shift() : true) ? args.c_id : null, error: null };
    return { data: null, error: null };
  });
});

// courses.select().eq().single() -> course; purchases lookups -> `owned`; inserts captured.
const wireCheckout = (course, { owned = null, inserts = [], insertErrors = [] } = {}) =>
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return { select: () => ({ eq: () => ({ single: async () => ({ data: course }) }) }) };
    return {
      select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: async () => ({ data: owned }) }; return q; },
      insert: (row) => {
        inserts.push(row); const err = insertErrors.shift() || null;
        return { select: () => ({ single: async () => ({ data: err ? null : { id: 'p1' }, error: err }) }), error: err, then: (f) => f({ error: err }) };
      },
    };
  });

describe('compare_price', () => {
  const wireCreate = (captured, errors = []) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return {
      select: () => ({ eq: () => ({ like: () => ({ data: [] }) }) }),
      insert: (p) => { captured.push(p); const err = errors.shift() || null; return { select: () => ({ single: () => ({ data: err ? null : { id: 'c1', ...p }, error: err }) }) }; },
    };
    return { delete: () => ({ eq: () => ({}) }), insert: () => ({}) };
  });

  test('create stores compare_price only when it is greater than price', async () => {
    const cap = [];
    wireCreate(cap);
    await createCourse({ body: { title: 'X', price: 500, compare_price: 800 }, user: { id: 'h1' } }, res());
    expect(cap[0].compare_price).toBe(800);

    const cap2 = [];
    wireCreate(cap2);
    await createCourse({ body: { title: 'X', price: 500, compare_price: 500 }, user: { id: 'h1' } }, res());
    expect(cap2[0].compare_price == null).toBe(true);

    const cap3 = [];
    wireCreate(cap3);
    await createCourse({ body: { title: 'X', price: 500, compare_price: 'abc' }, user: { id: 'h1' } }, res());
    expect(cap3[0].compare_price == null).toBe(true);
  });

  test('create saves without compare_price when v3.248 is missing', async () => {
    const cap = [];
    wireCreate(cap, [{ message: "Could not find the 'compare_price' column of 'courses' in the schema cache" }]);
    const r = res();
    await createCourse({ body: { title: 'X', price: 500, compare_price: 800 }, user: { id: 'h1' } }, r);
    expect(r.status).toHaveBeenCalledWith(201);
    expect(cap).toHaveLength(2);
    expect('compare_price' in cap[1]).toBe(false);
    expect(cap[1].delivery_mode).toBe('watch'); // only the v3.248 column is dropped
  });

  const wireUpdate = (stored, captured, errors = []) => supabaseAdmin.from.mockImplementation(() => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => ({ data: stored }) }) }) }),
    update: (u) => { captured.push(u); const err = errors.shift() || null; return { eq: () => ({ eq: () => ({ select: () => ({ single: () => ({ data: err ? null : { id: 'c1', ...u }, error: err }) }) }) }) }; },
  }));

  test('update: compare_price <= price (stored price on a partial PUT) is stored as null', async () => {
    const cap = [];
    wireUpdate({ price: 500 }, cap);
    await updateCourse({ body: { compare_price: 400 }, params: { id: 'c1' }, user: { id: 'h1' } }, res());
    expect(cap[0]).toHaveProperty('compare_price', null);

    const cap2 = [];
    wireUpdate({ price: 500 }, cap2);
    await updateCourse({ body: { price: 300, compare_price: 400 }, params: { id: 'c1' }, user: { id: 'h1' } }, res());
    expect(cap2[0]).toHaveProperty('compare_price', 400);
  });

  test('update retries without compare_price when the column is missing', async () => {
    const cap = [];
    wireUpdate(null, cap, [{ message: 'column courses.compare_price does not exist' }]);
    const r = res();
    await updateCourse({ body: { price: 300, compare_price: 400 }, params: { id: 'c1' }, user: { id: 'h1' } }, r);
    expect(r.status).not.toHaveBeenCalled();
    expect(cap).toHaveLength(2);
    expect('compare_price' in cap[1]).toBe(false);
    expect(cap[1].price).toBe(300);
  });

  test('public payload: compare_price only when > price, else null', async () => {
    supabaseAdmin.from.mockImplementation(() => ({ select: () => ({ eq: () => ({ single: () => ({ data: { id: 'h1' } }) }) }) }));
    resolveCatalogItem.mockResolvedValue({ error: null, data: { id: 'c1', price: 500, compare_price: 800, course_lessons: [] } });
    const r = res();
    await getCoursePublic({ params: { username: 'u', slug: 's' } }, r);
    expect(r.json.mock.calls[0][0].compare_price).toBe(800);

    resolveCatalogItem.mockResolvedValue({ error: null, data: { id: 'c1', price: 500, compare_price: 500, course_lessons: [] } });
    const r2 = res();
    await getCoursePublic({ params: { username: 'u', slug: 's' } }, r2);
    expect(r2.json.mock.calls[0][0].compare_price).toBeNull();
  });

  test('public payload: the host carries show_branding (Pro hides it), never the plan', async () => {
    const pick = (plan) => supabaseAdmin.from.mockImplementation(() => ({ select: (cols) => {
      expect(cols).toMatch(/plan_expires_at/);
      return { eq: () => ({ single: () => ({ data: { id: 'h1', plan, plan_expires_at: null } }) }) };
    } }));
    resolveCatalogItem.mockResolvedValue({ error: null, data: { id: 'c1', price: 500, course_lessons: [], profiles: { name: 'Jane', username: 'jane' } } });
    pick('pro');
    const r = res();
    await getCoursePublic({ params: { username: 'u', slug: 's' } }, r);
    expect(r.json.mock.calls[0][0].profiles).toEqual({ name: 'Jane', username: 'jane', show_branding: false });
    pick('free');
    const r2 = res();
    await getCoursePublic({ params: { username: 'u', slug: 's' } }, r2);
    expect(r2.json.mock.calls[0][0].profiles.show_branding).toBe(true);
    expect(JSON.stringify(r2.json.mock.calls[0][0])).not.toMatch(/plan/);
  });

  test('public payload: missing compare_price column falls back to the v3.247 shape (keeps delivery_mode)', async () => {
    supabaseAdmin.from.mockImplementation(() => ({ select: () => ({ eq: () => ({ single: () => ({ data: { id: 'h1' } }) }) }) }));
    resolveCatalogItem
      .mockResolvedValueOnce({ data: null, error: { message: 'column courses.compare_price does not exist' } })
      .mockResolvedValueOnce({ error: null, data: { id: 'c1', price: 500, delivery_mode: 'online', course_lessons: [] } });
    const r = res();
    await getCoursePublic({ params: { username: 'u', slug: 's' } }, r);
    const cols = resolveCatalogItem.mock.calls.map((c) => c[3]);
    expect(cols[0]).toMatch(/compare_price/);
    expect(cols[1]).not.toMatch(/compare_price/);
    expect(cols[1]).toMatch(/delivery_mode/);
    expect(r.json.mock.calls[0][0]).toMatchObject({ delivery_mode: 'online', compare_price: null });
  });
});

describe('getHostCoursesPublic compare_price', () => {
  const wireList = (rowsFor) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'profiles') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'h1' } }) }) }) };
    if (table === 'courses') return { select: (c) => ({ eq: () => ({ eq: async () => rowsFor(c) }) }) };
    return { select: () => ({ eq: () => ({ data: [] }) }) }; // catalog order lookup
  });

  test('compare_price only when > price; missing column falls back', async () => {
    const cols = [];
    wireList((c) => { cols.push(c); return { data: [{ id: 'a', price: 500, compare_price: 800, course_lessons: [] }, { id: 'b', price: 500, compare_price: 300, course_lessons: [] }], error: null }; });
    const r = res();
    await getHostCoursesPublic({ params: { username: 'u' } }, r);
    const rows = r.json.mock.calls[0][0];
    expect(rows.find((x) => x.id === 'a').compare_price).toBe(800);
    expect(rows.find((x) => x.id === 'b').compare_price).toBeNull();

    const cols2 = [];
    wireList((c) => { cols2.push(c); return c.includes('compare_price') ? { data: null, error: { message: 'column courses.compare_price does not exist' } } : { data: [{ id: 'a', price: 500, course_lessons: [] }], error: null }; });
    const r2 = res();
    await getHostCoursesPublic({ params: { username: 'u' } }, r2);
    expect(cols2).toHaveLength(2);
    expect(r2.json.mock.calls[0][0][0].compare_price).toBeNull();
  });
});

describe('POST /courses/coupon/validate', () => {
  test('valid code -> { ok, discount, total, code }', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 100 });
    const r = res();
    await validateCourseCoupon({ body: { course_id: 'c1', code: 'save20' } }, r);
    expect(couponService.validate).toHaveBeenCalledWith('save20', { hostId: 'h1', servicePrice: 500 });
    expect(r.json).toHaveBeenCalledWith({ ok: true, discount: 100, total: 400, code: 'SAVE20' });
  });

  test('invalid / expired code -> 400 with the reason', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: false, reason: 'This coupon has expired.' });
    const r = res();
    await validateCourseCoupon({ body: { course_id: 'c1', code: 'OLD' } }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith({ message: 'This coupon has expired.' });
  });

  test('coupons flag off -> 400 "Promo codes aren\'t available"', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(false);
    wireCheckout(COURSE);
    const r = res();
    await validateCourseCoupon({ body: { course_id: 'c1', code: 'SAVE20' } }, r);
    expect(featureFlags.isFeatureEnabled).toHaveBeenCalledWith('coupons');
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith({ message: "Promo codes aren't available" });
    expect(couponService.validate).not.toHaveBeenCalled();
  });
});

describe('create-order with a coupon', () => {
  test('charges price - discount from the DB price and ignores any client amount', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 100 });
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', coupon_code: 'SAVE20', amount: 1, total: 1, price: 1, discount: 499 }, user }, r);
    expect(couponService.validate).toHaveBeenCalledWith('SAVE20', { hostId: 'h1', servicePrice: 500 });
    const order = mockOrdersCreate.mock.calls[0][0];
    expect(order.amount).toBe(40000);
    expect(order.notes).toMatchObject({ course_price: 500, coupon_id: 'cp1', discount_amount: 100 });
    expect(r.json.mock.calls[0][0]).toMatchObject({ course_price: 500, discount: 100, total: 400 });
  });

  test('no coupon -> notes carry no coupon keys, full price charged', async () => {
    wireCheckout(COURSE);
    await createCourseOrder({ body: { course_id: 'c1' }, user }, res());
    const order = mockOrdersCreate.mock.calls[0][0];
    expect(order.amount).toBe(50000);
    expect('coupon_id' in order.notes).toBe(false);
    expect(couponService.validate).not.toHaveBeenCalled();
  });

  test('invalid code -> 400, no order', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: false, reason: 'Invalid coupon code.' });
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', coupon_code: 'NOPE' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(mockOrdersCreate).not.toHaveBeenCalled();
  });

  test('a code leaving under ₹1 -> 400, no Razorpay order', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 499.5 });
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', coupon_code: 'ALMOST' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith({ message: 'This code leaves less than ₹1 to pay' });
    expect(mockOrdersCreate).not.toHaveBeenCalled();
  });

  test('100% code -> 400 { free_with_code: true }, no Razorpay order', async () => {
    wireCheckout(COURSE);
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    const r = res();
    await createCourseOrder({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json.mock.calls[0][0]).toMatchObject({ free_with_code: true });
    expect(mockOrdersCreate).not.toHaveBeenCalled();
  });
});

describe('enroll-free with a coupon', () => {
  test('a full-discount code enrolls a priced course and records the coupon', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(inserts[0]).toMatchObject({ amount_paid: 0, coupon_id: 'cp1', discount_amount: 500, payment_status: 'paid' });
    expect(rpcCalls('claim_coupon_redemption')).toEqual([['claim_coupon_redemption', { c_id: 'cp1' }]]);
    expect(couponService.redeem).not.toHaveBeenCalled();
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1' });
  });

  test('claim returns nothing -> 400 "This code has been fully used", no insert', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    claims = [false];
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith({ message: 'This code has been fully used' });
    expect(inserts).toHaveLength(0);
  });

  test('concurrent enroll-free on a 1-use code: exactly one purchase', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    claims = [true, false, false];
    const rs = [res(), res(), res()];
    await Promise.all(rs.map((r, i) => enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user: { id: `buyer-${i}` } }, r)));
    expect(inserts).toHaveLength(1);
    expect(rs.filter((r) => r.status.mock.calls.some((c) => c[0] === 400))).toHaveLength(2);
  });

  test('a failed insert gives the claim back', async () => {
    wireCheckout(COURSE, { insertErrors: [{ message: 'connection reset' }] });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(500);
    expect(rpcCalls('release_coupon_redemption')).toEqual([['release_coupon_redemption', { c_id: 'cp1' }]]);
  });

  test('claim RPC missing (v3.248 not applied) -> falls back to the legacy counter', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    supabaseAdmin.rpc.mockImplementation(async (name) => (name === 'claim_coupon_redemption'
      ? { data: null, error: { message: 'Could not find the function public.claim_coupon_redemption(c_id) in the schema cache' } }
      : { data: null, error: null }));
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(couponService.redeem).toHaveBeenCalledWith('cp1');
    expect(inserts).toHaveLength(1);
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1' });
  });

  test('a partial code on a priced course is 400 and redeems nothing', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 100 });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'SAVE20' }, user }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(inserts).toHaveLength(0);
    expect(rpcCalls('claim_coupon_redemption')).toHaveLength(0);
  });

  test('coupon columns missing -> purchase still recorded without them', async () => {
    const inserts = [];
    wireCheckout(COURSE, { inserts, insertErrors: [{ message: 'column course_purchases.coupon_id does not exist' }] });
    couponService.validate.mockResolvedValue({ ok: true, coupon: COUPON, discount: 500 });
    const r = res();
    await enrollFreeCourse({ body: { course_id: 'c1', coupon_code: 'FREE' }, user }, r);
    expect(inserts).toHaveLength(2);
    expect('coupon_id' in inserts[1]).toBe(false);
    expect(r.json).toHaveBeenCalledWith({ course_id: 'c1' });
  });
});

describe('verify + materialize with a coupon', () => {
  const NOTES = { course_id: 'c1', kind: 'course', buyer_id: 'b1', course_price: '500', platform_fee: '0', platform_fee_gst: '0', gst_rate: '0.18', commission_pct: '10', coupon_id: 'cp1', discount_amount: '100' };
  const wireVerify = (inserts, existing = null) => supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'courses') return { select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'c1', price: 500, host_id: 'h1', title: 'T' } }) }) }) };
    return {
      select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: async () => ({ data: existing }) }; return q; },
      insert: (row) => { inserts.push(row); return { select: () => ({ single: async () => ({ data: { id: 'p1' }, error: null }) }) }; },
    };
  });
  const body = { course_id: 'c1', razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_1', razorpay_signature: 'sig' };

  test('accepts the discounted amount, stores coupon + commission on the paid amount, redeems once', async () => {
    const inserts = [];
    wireVerify(inserts);
    mockOrdersFetch.mockResolvedValue({ amount: 40000, notes: NOTES });
    const r = res();
    await verifyCoursePayment({ body, user, ip: '1' }, r);
    expect(r.status).not.toHaveBeenCalled();
    expect(inserts[0]).toMatchObject({ amount_paid: 400, coupon_id: 'cp1', discount_amount: 100, commission_applied: 40 });
    expect(rpcCalls('claim_coupon_redemption')).toEqual([['claim_coupon_redemption', { c_id: 'cp1' }]]);
  });

  test('materialize grants access even when the claim finds the code used up', async () => {
    const inserts = [];
    wireVerify(inserts);
    claims = [false];
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const out = await materializeCoursePurchase({ course: { id: 'c1', host_id: 'h1' }, notes: NOTES, orderId: 'order_1', paymentId: 'pay_1' });
    expect(out.reused).toBe(false);
    expect(inserts).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  test('rejects an order whose amount does not match the discounted total', async () => {
    const inserts = [];
    wireVerify(inserts);
    mockOrdersFetch.mockResolvedValue({ amount: 50000, notes: NOTES });
    const r = res();
    await verifyCoursePayment({ body, user, ip: '1' }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(inserts).toHaveLength(0);
    expect(rpcCalls('claim_coupon_redemption')).toHaveLength(0);
  });

  test('a reused (already materialized) order does not redeem again', async () => {
    const inserts = [];
    wireVerify(inserts, { id: 'p0' });
    const out = await materializeCoursePurchase({ course: { id: 'c1', host_id: 'h1' }, notes: NOTES, orderId: 'order_1', paymentId: 'pay_1' });
    expect(out.reused).toBe(true);
    expect(inserts).toHaveLength(0);
    expect(rpcCalls('claim_coupon_redemption')).toHaveLength(0);
  });

  test('missing coupon columns -> retried without them, purchase kept', async () => {
    const inserts = [];
    const errs = [{ message: 'column course_purchases.discount_amount does not exist' }];
    supabaseAdmin.from.mockImplementation(() => ({
      select: () => { const q = { eq: () => q, limit: () => q, maybeSingle: async () => ({ data: null }) }; return q; },
      insert: (row) => { inserts.push(row); const err = errs.shift() || null; return { select: () => ({ single: async () => ({ data: err ? null : { id: 'p1' }, error: err }) }) }; },
    }));
    const out = await materializeCoursePurchase({ course: { id: 'c1', host_id: 'h1' }, notes: NOTES, orderId: 'order_1', paymentId: 'pay_1' });
    expect(out.reused).toBe(false);
    expect(inserts).toHaveLength(2);
    expect('coupon_id' in inserts[1]).toBe(false);
    expect(inserts[1].amount_paid).toBe(400);
  });
});
