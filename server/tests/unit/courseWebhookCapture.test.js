/**
 * Course payment.captured webhook → course access. Covers the buyer whose browser
 * dies after paying, so POST /api/courses/verify never runs. Drives the real
 * handleWebhook + materializeCoursePurchase; only Razorpay, the DB and the
 * after-sale rails are faked.
 */
'use strict';

const crypto = require('crypto');

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/razorpayConfig', () => ({
  getWebhookSecret: jest.fn().mockResolvedValue('whsec_test'), getClient: jest.fn(),
  getKeyId: jest.fn(), getKeySecret: jest.fn(),
}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({}) }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn().mockResolvedValue('je-1') }));
jest.mock('../../services/routeAutoPayoutService', () => ({ createHeldTransferForSale: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const razorpayConfig = require('../../services/razorpayConfig');
const { adminAlert } = require('../../utils/adminAlert');
const { handleWebhook } = require('../../controllers/paymentController');

let db; let order;
beforeEach(() => {
  adminAlert.mockClear();
  db = { course: { id: 'c1', host_id: 'h1', title: 'SEO 101' }, courseError: null, purchases: [] };
  order = {
    id: 'order_1', amount: 90000,
    notes: { kind: 'course', course_id: 'c1', buyer_id: 'b1', course_price: '1000', discount_amount: '100', platform_fee: '0', platform_fee_gst: '0', commission_pct: '5' },
  };
  razorpayConfig.getClient.mockResolvedValue({
    orders: { fetch: async (id) => { if (!order || id !== order.id) throw new Error('order fetch failed'); return order; } },
    payments: { fetch: async () => ({ fee: 2360, tax: 360 }) },
  });
  supabaseAdmin.rpc.mockResolvedValue({ data: null, error: null });
  supabaseAdmin.from.mockImplementation((table) => {
    const filters = {};
    const c = {};
    for (const m of ['select', 'not', 'limit']) c[m] = () => c;
    c.eq = (k, v) => { filters[k] = v; return c; };
    const read = async () => {
      if (table === 'courses') return { data: filters.id === db.course?.id ? db.course : null, error: db.courseError };
      if (table === 'course_purchases') return { data: db.purchases.find((p) => p.razorpay_order_id === filters.razorpay_order_id) || null, error: null };
      return { data: null, error: null };
    };
    c.maybeSingle = read;
    c.single = read;
    c.insert = (row) => {
      if (table !== 'course_purchases') return Promise.resolve({ error: null });
      return { select: () => ({ single: async () => { const saved = { id: 'cp1', ...row }; db.purchases.push(saved); return { data: saved, error: null }; } }) };
    };
    return c;
  });
});

const capture = async (over = {}) => {
  const entity = { id: 'pay_1', order_id: 'order_1', amount: 90000, notes: order?.notes || { kind: 'course', course_id: 'c1' }, ...over };
  const body = Buffer.from(JSON.stringify({ event: 'payment.captured', payload: { payment: { entity } } }));
  const res = { statusCode: 200, status(s) { this.statusCode = s; return this; }, json(b) { this.body = b; return this; } };
  const signature = crypto.createHmac('sha256', 'whsec_test').update(body).digest('hex');
  await handleWebhook({ body, headers: { 'x-razorpay-signature': signature }, ip: '1.2.3.4' }, res);
  return res;
};

test('grants the buyer the course when only the webhook arrives', async () => {
  const res = await capture();
  expect(res.statusCode).toBe(200);
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({
    course_id: 'c1', buyer_id: 'b1', amount_paid: 900, payment_status: 'paid',
    razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1',
  });
  expect(adminAlert).not.toHaveBeenCalled();
});

test('a redelivered webhook does not record a second purchase', async () => {
  await capture();
  await capture();
  expect(db.purchases).toHaveLength(1);
});

test('trusts the order notes, not the payment notes', async () => {
  await capture({ notes: { kind: 'course', course_id: 'c-expensive', buyer_id: 'someone-else', course_price: '1' } });
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({ course_id: 'c1', buyer_id: 'b1', amount_paid: 900 });
});

// Razorpay does not document that a payment inherits its order's notes; its sample
// payloads show `notes: []`.
test('grants the course when the payment itself carries no notes', async () => {
  await capture({ notes: [] });
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({ course_id: 'c1', buyer_id: 'b1' });
});

test.each([
  ['payment amount differs from the order', () => {}, { amount: 100 }],
  ['order amount differs from the course price in its notes', () => { order.amount = 100; }, { amount: 100 }],
  ['order was not for a course', () => { order.notes = { booking_id: 'bk1' }; }, { notes: { kind: 'course', course_id: 'c1' } }],
  ['course no longer exists', () => { db.course = null; }, {}],
])('grants nothing and alerts an admin when the %s', async (_name, arrange, over) => {
  arrange();
  const res = await capture(over);
  expect(res.statusCode).toBe(200); // a retry cannot fix it
  expect(db.purchases).toHaveLength(0);
  expect(adminAlert).toHaveBeenCalledTimes(1);
  expect(adminAlert.mock.calls[0][0].lines.join('\n')).toContain('pay_1');
});

test.each([
  ['Razorpay order cannot be fetched', () => { order = null; }],
  ['course lookup errors', () => { db.course = null; db.courseError = { message: 'db down' }; }],
])('answers 500 so Razorpay retries when the %s', async (_name, arrange) => {
  arrange();
  const res = await capture();
  expect(res.statusCode).toBe(500);
  expect(db.purchases).toHaveLength(0);
});
