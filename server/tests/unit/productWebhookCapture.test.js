/**
 * payment.captured webhook → product purchase. The order we created decides what was
 * bought and for how much; the notes on the payment can be set from the browser.
 * Drives the real handleWebhook + materializeProductPurchase.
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
jest.mock('../../services/invoiceService', () => ({ generateInvoice: jest.fn().mockResolvedValue(null) }));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
jest.mock('../../utils/productEmail', () => ({
  sendProductDownloadEmail: jest.fn().mockResolvedValue(true), notifyProductWhatsApp: jest.fn().mockResolvedValue(true),
}));

const { supabaseAdmin } = require('../../config/supabase');
const razorpayConfig = require('../../services/razorpayConfig');
const { adminAlert } = require('../../utils/adminAlert');
const { sendProductDownloadEmail } = require('../../utils/productEmail');
const { handleWebhook } = require('../../controllers/paymentController');

// ₹500 product + ₹10 fee (GST inside) = ₹510.
const NOTES = {
  product_id: 'cheap', product_price: '500', platform_fee: '8.47', platform_fee_gst: '1.53', gst_rate: '18',
  commission_pct: '12', buyer_email: 'buyer@example.com', buyer_name: 'Buyer', buyer_phone: '',
};
let db; let order;
beforeEach(() => {
  jest.clearAllMocks();
  db = {
    products: { cheap: { id: 'cheap', host_id: 'h1', title: 'Cheap' }, costly: { id: 'costly', host_id: 'h2', title: 'Costly' } },
    productError: null, purchases: [],
  };
  order = { id: 'order_1', amount: 51000, currency: 'INR', notes: { ...NOTES } };
  razorpayConfig.getClient.mockResolvedValue({
    orders: { fetch: async (id) => { if (!order || id !== order.id) throw new Error('order fetch failed'); return order; } },
    payments: { fetch: async () => ({ fee: 1200, tax: 180 }) },
  });
  supabaseAdmin.rpc.mockResolvedValue({ data: null, error: null });
  supabaseAdmin.from.mockImplementation((table) => {
    const filters = {};
    const c = {};
    for (const m of ['select', 'not', 'limit', 'update', 'order', 'is']) c[m] = () => c;
    c.eq = (k, v) => { filters[k] = v; return c; };
    const read = async () => {
      if (table === 'products') return { data: db.products[filters.id] || null, error: db.productError };
      if (table === 'product_purchases') return { data: db.purchases.find((p) => p.razorpay_order_id === filters.razorpay_order_id) || null, error: null };
      return { data: null, error: null };
    };
    c.maybeSingle = read;
    c.single = read;
    c.insert = (row) => ({ select: () => ({ single: async () => {
      const saved = { id: 'pp1', ...row };
      if (table === 'product_purchases') db.purchases.push(saved);
      return { data: saved, error: null };
    } }) });
    return c;
  });
});

const capture = async (over = {}) => {
  const entity = { id: 'pay_1', order_id: 'order_1', amount: 51000, currency: 'INR', notes: order?.notes || NOTES, ...over };
  const body = Buffer.from(JSON.stringify({ event: 'payment.captured', payload: { payment: { entity } } }));
  const res = { statusCode: 200, status(s) { this.statusCode = s; return this; }, json(b) { this.body = b; return this; } };
  const signature = crypto.createHmac('sha256', 'whsec_test').update(body).digest('hex');
  await handleWebhook({ body, headers: { 'x-razorpay-signature': signature }, ip: '1.2.3.4' }, res);
  return res;
};

test('issues the product when only the webhook arrives', async () => {
  const res = await capture();
  expect(res.statusCode).toBe(200);
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({
    product_id: 'cheap', host_id: 'h1', amount_paid: 500, payment_status: 'paid', buyer_email: 'buyer@example.com',
    razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1',
  });
  expect(adminAlert).not.toHaveBeenCalled();
});

test('a second delivery records nothing new', async () => {
  await capture();
  await capture();
  expect(db.purchases).toHaveLength(1);
});

test('the order decides the product, price and buyer, not the payment notes', async () => {
  await capture({ notes: { ...NOTES, product_id: 'costly', product_price: '99000', buyer_email: 'someone@else.com' } });
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({ product_id: 'cheap', host_id: 'h1', amount_paid: 500, buyer_email: 'buyer@example.com' });
  expect(sendProductDownloadEmail).not.toHaveBeenCalledWith(expect.objectContaining({ to: 'someone@else.com' }));
});

test('issues the product when the payment itself carries no notes', async () => {
  await capture({ notes: [] });
  expect(db.purchases).toHaveLength(1);
  expect(db.purchases[0]).toMatchObject({ product_id: 'cheap' });
});

test.each([
  ['payment amount differs from the order', () => {}, { amount: 100 }],
  ['order amount differs from the price in its notes', () => { order.amount = 100; }, { amount: 100 }],
  ['order notes hold no price', () => { delete order.notes.product_price; }, {}],
  ['payment is in another currency', () => {}, { currency: 'USD' }],
  ['order was for a booking', () => { order.notes = { booking_id: 'bk1' }; }, { notes: NOTES }],
  ['order was for a course', () => { order.notes = { kind: 'course', course_id: 'c1', product_id: 'cheap' }; }, { notes: NOTES }],
  ['product no longer exists', () => { db.products = {}; }, {}],
  ['payment has no order', () => {}, { order_id: null }],
])('issues nothing and alerts an admin when the %s', async (_name, arrange, over) => {
  arrange();
  const res = await capture(over);
  expect(res.statusCode).toBe(200); // a retry cannot fix it
  expect(db.purchases).toHaveLength(0);
  expect(adminAlert).toHaveBeenCalledTimes(1);
});

test.each([
  ['order cannot be fetched', () => { order = null; }],
  ['product lookup fails', () => { db.productError = { message: 'timeout' }; }],
])('answers 500 so that Razorpay retries when the %s', async (_name, arrange) => {
  arrange();
  const res = await capture({ notes: NOTES });
  expect(res.statusCode).toBe(500);
  expect(db.purchases).toHaveLength(0);
});
