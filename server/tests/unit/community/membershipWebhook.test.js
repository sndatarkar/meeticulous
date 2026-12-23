'use strict';
// The real webhook handler: which membership step each Razorpay event reaches.
const crypto = require('crypto');
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(() => ({ insert: async () => ({ error: null }) })) } }));
const mockInvoice = jest.fn();
jest.mock('../../../services/razorpayConfig', () => ({ getWebhookSecret: jest.fn(async () => 'whsec'), getClient: jest.fn(async () => ({ invoices: { fetch: mockInvoice }, orders: { fetch: async () => ({ notes: {} }) } })) }));
jest.mock('../../../services/razorpaySubscriptions', () => ({ fetchSubscription: jest.fn(), fetchSubscriptionInvoices: jest.fn(async () => []), cancelSubscription: jest.fn() }));
jest.mock('../../../services/membershipBillingService', () => ({ activateFromSubscription: jest.fn(), markCancelled: jest.fn(), markHalted: jest.fn(), markPending: jest.fn() }));
jest.mock('../../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const rail = require('../../../services/razorpaySubscriptions');
const billing = require('../../../services/membershipBillingService');
const { auditLog } = require('../../../utils/logger');
const { handleWebhook } = require('../../../controllers/paymentController');

const send = async (event, payload, { secret = 'whsec' } = {}) => {
  const body = Buffer.from(JSON.stringify({ event, payload }));
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await handleWebhook({ body, ip: '1.1.1.1', headers: { 'x-razorpay-signature': crypto.createHmac('sha256', secret).update(body).digest('hex') } }, res);
  return res;
};
const subscription = (notes) => ({ subscription: { entity: { id: 'sub_n', status: 'authenticated', notes: { kind: 'membership', ...notes } } } });
const audited = () => auditLog.mock.calls.map((c) => c[0]);
beforeEach(() => jest.clearAllMocks());

test('a forged event reaches nothing', async () => {
  expect((await send('subscription.charged', subscription(), { secret: 'wrong' })).code).toBe(400);
  expect(billing.activateFromSubscription).not.toHaveBeenCalled();
});
test('an approved mandate never grants a tier', async () => {
  expect((await send('subscription.authenticated', subscription())).code).toBe(200);
  expect(billing.activateFromSubscription).not.toHaveBeenCalled();
});
test('the upgrade payment is recognised by its invoice', async () => {
  mockInvoice.mockResolvedValue({ id: 'inv_1', subscription_id: 'sub_n' });
  rail.fetchSubscription.mockResolvedValue({ id: 'sub_n', status: 'created', notes: { kind: 'membership', change: 'upgrade' } });
  expect((await send('payment.captured', { payment: { entity: { id: 'pay', order_id: 'o', invoice_id: 'inv_1', amount: 20000, notes: [] } } })).code).toBe(200);
  expect(audited()).toContain('WEBHOOK_MEMBERSHIP_UPGRADE_PAID');
});
test('any other subscription payment carries on as before', async () => {
  mockInvoice.mockResolvedValue({ id: 'inv_1', subscription_id: 'sub_pro' });
  rail.fetchSubscription.mockResolvedValue({ id: 'sub_pro', status: 'active', notes: { vendor_id: 'v' } });
  expect((await send('payment.captured', { payment: { entity: { id: 'pay', order_id: 'o', invoice_id: 'inv_1', amount: 100, notes: [] } } })).code).toBe(200);
  expect(audited()).not.toContain('WEBHOOK_MEMBERSHIP_UPGRADE_PAID');
});
test('Razorpay unreachable: 500, so it sends the event again', async () => {
  mockInvoice.mockRejectedValue(new Error('timeout'));
  expect((await send('payment.captured', { payment: { entity: { id: 'pay', order_id: 'o', invoice_id: 'inv_1', amount: 1, notes: [] } } })).code).toBe(500);
});
