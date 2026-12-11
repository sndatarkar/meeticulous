/**
 * Pricing v2 §2.1 Change A / acceptance test 5: a course carries no platform
 * fee — a ₹999 course costs the buyer exactly ₹999, and the verify path's
 * amount check (price + notes fee + notes GST) still matches the order.
 */
// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../services/payoutEligibility', () => ({ ...jest.requireActual('../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/planService', () => ({ hostRate: jest.fn().mockResolvedValue(7) }));
// Withholding rates zeroed so these fixtures assert commission / gateway only
// (withholding is covered in courseCapturePayout.test.js).
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18, tdsRate: 0, tdsRateNoPan: 0, tcsRate: 0 }) }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: async () => null }));
jest.mock('../../services/routeAutoPayoutService', () => ({ createHeldTransferForSale: async () => ({}) }));
const mockOrdersCreate = jest.fn().mockResolvedValue({ id: 'order_1', amount: 99900, currency: 'INR' });
jest.mock('../../services/razorpayConfig', () => ({
  getClient: async () => ({ orders: { create: mockOrdersCreate } }),
  getKeyId: async () => 'rzp_test',
}));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
// Any read (existing-purchase lookup, host tax context) finds nothing.
const readChain = () => {
  const c = { maybeSingle: async () => ({ data: null }) };
  for (const m of ['eq', 'limit', 'not']) c[m] = () => c;
  return c;
};
const { createCourseOrder, materializeCoursePurchase } = require('../../controllers/courseController');

test('₹999 course → order for exactly ₹999, fee and GST recorded as 0', async () => {
  const course = { id: 'c1', title: 'T', price: 999, host_id: 'h1', is_active: true };
  supabaseAdmin.from.mockImplementation((t) => t === 'courses'
    ? { select: () => ({ eq: () => ({ single: async () => ({ data: course }) }) }) }
    : { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) }) }) });
  const r = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  await createCourseOrder({ body: { course_id: 'c1' }, user: { id: 'buyer-1' } }, r);

  const order = mockOrdersCreate.mock.calls[0][0];
  expect(order.amount).toBe(99900);
  // Rate fixed at checkout from the host's `courses` rate (7 = a made-up mock rate).
  expect(order.notes).toMatchObject({ course_price: 999, platform_fee: 0, platform_fee_gst: 0, commission_pct: 7 });
  // verifyCoursePayment recomputes the amount from these notes — must equal the order.
  const n = order.notes;
  expect(Math.round((n.course_price + n.platform_fee + n.platform_fee_gst) * 100)).toBe(order.amount);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ total: 999, platform_fee: 0 }));
});

test('host without approved KYC/PAN → 403, no Razorpay order', async () => {
  const course = { id: 'c1', title: 'T', price: 999, host_id: 'h1', is_active: true };
  supabaseAdmin.from.mockImplementation((t) => t === 'courses'
    ? { select: () => ({ eq: () => ({ single: async () => ({ data: course }) }) }) }
    : { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) }) }) });
  mockOrdersCreate.mockClear();
  mockSeller.ready = false;
  const r = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  try { await createCourseOrder({ body: { course_id: 'c1' }, user: { id: 'buyer-1' } }, r); } finally { mockSeller.ready = true; }
  expect(r.status).toHaveBeenCalledWith(403);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'seller_not_ready' }));
  expect(mockOrdersCreate).not.toHaveBeenCalled();
});

test('course purchase snapshots commission at the checkout rate (₹999 at 12% → ₹119.88)', async () => {
  let inserted;
  supabaseAdmin.rpc = jest.fn().mockResolvedValue({});
  supabaseAdmin.from.mockImplementation(() => ({
    select: () => readChain(),
    insert: (row) => { inserted = row; return { select: () => ({ single: async () => ({ data: { id: 'cp1', ...row } }) }) }; },
  }));
  await materializeCoursePurchase({
    course: { id: 'c1', host_id: 'h1' },
    notes: { course_price: '999', platform_fee: '0', commission_pct: '12', gst_rate: '0.18', buyer_id: 'b1' },
    orderId: 'order_1', paymentId: 'pay_1',
  });
  expect(inserted).toMatchObject({ amount_paid: 999, platform_fee: 0, commission_percentage: 12,
    commission_applied: 119.88, commission_gst: 18.29, commission_taxable: 101.59 });
});

// Startup audit F-03: a course sale is owed to the host like a product sale —
// price minus commission. All-in (founder 2026-12-11): the actual Razorpay fee is
// still recorded but platform-borne.
test('course purchase snapshots vendor_amount = price − commission; gateway recorded', async () => {
  let inserted;
  supabaseAdmin.rpc = jest.fn().mockResolvedValue({});
  supabaseAdmin.from.mockImplementation(() => ({
    select: () => readChain(),
    insert: (row) => { inserted = row; return { select: () => ({ single: async () => ({ data: { id: 'cp1', ...row } }) }) }; },
  }));
  const razorpayConfig = require('../../services/razorpayConfig');
  razorpayConfig.getClient = async () => ({ payments: { fetch: async () => ({ fee: 2358, tax: 360 }) } }); // ₹23.58 incl ₹3.60 GST
  await materializeCoursePurchase({
    course: { id: 'c1', host_id: 'h1' },
    notes: { course_price: '999', platform_fee: '0', commission_pct: '12', gst_rate: '0.18', buyer_id: 'b1' },
    orderId: 'order_2', paymentId: 'pay_2',
  });
  // 999 − 119.88 = 879.12
  expect(inserted).toMatchObject({ vendor_amount: 879.12, razorpay_fee_actual: 19.98, razorpay_tax_actual: 3.6 });
});

test('pre-v3.246 DB: vendor_amount columns missing → base row still inserted (access never blocked)', async () => {
  const inserts = [];
  supabaseAdmin.rpc = jest.fn().mockResolvedValue({});
  supabaseAdmin.from.mockImplementation(() => ({
    select: () => readChain(),
    insert: (row) => {
      inserts.push(row);
      const err = 'vendor_amount' in row ? { message: "Could not find the 'vendor_amount' column" } : null;
      return { select: () => ({ single: async () => ({ data: err ? null : { id: 'cp1', ...row }, error: err }) }) };
    },
  }));
  const r = await materializeCoursePurchase({
    course: { id: 'c1', host_id: 'h1' },
    notes: { course_price: '500', platform_fee: '0', commission_pct: '0', buyer_id: 'b1' },
    orderId: 'order_3', paymentId: 'pay_3',
  });
  expect(r.purchase.id).toBe('cp1');
  expect(inserts.at(-1)).not.toHaveProperty('vendor_amount');
});
