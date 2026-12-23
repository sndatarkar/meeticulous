'use strict';
// The hourly check: whatever a missed webhook left behind is fixed from Razorpay's own record.
const mockHolder = {};
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t) } }));
jest.mock('../../../services/razorpaySubscriptions', () => ({ fetchSubscription: jest.fn(), fetchSubscriptionInvoices: jest.fn(async () => []), fetchPayment: jest.fn(), cancelSubscription: jest.fn(async () => ({})) }));
const mockAll = jest.fn(async () => ({ items: [] }));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: async () => ({ subscriptions: { all: mockAll } }) }));
jest.mock('../../../services/membershipBillingService', () => ({ activateFromSubscription: jest.fn(async () => ({ activated: true })), markCancelled: jest.fn(), markHalted: jest.fn(), endLapsedMembership: jest.fn() }));
jest.mock('../../../services/membershipPlanChange', () => ({ settlePlanChange: jest.fn(async () => ({ settled: true })), dropPending: jest.fn() }));

const fakeDb = require('../../helpers/fakeDb');
const rail = require('../../../services/razorpaySubscriptions');
const billing = require('../../../services/membershipBillingService');
const change = require('../../../services/membershipPlanChange');
const { reconcile } = require('../../../services/membershipReconciler');
const iso = (d) => new Date(Date.now() + d * 864e5).toISOString();
const unix = (d) => Math.floor((Date.now() + d * 864e5) / 1000);
const row = (o) => ({ id: 'r1', status: 'active', razorpay_subscription_id: 'sub_1', current_period_end: iso(-0.2), pending_subscription_id: null, updated_at: iso(-5), ...o });
const setup = (...r) => { mockHolder.db = fakeDb({ community_membership_subscriptions: r }); };
beforeEach(() => { jest.clearAllMocks(); mockAll.mockResolvedValue({ items: [] }); });

test('a renewal whose webhook was missed is applied, with its payment', async () => {
  setup(row());
  const sub = { id: 'sub_1', status: 'active', current_end: unix(29), notes: { kind: 'membership' } };
  rail.fetchSubscription.mockResolvedValue(sub);
  rail.fetchSubscriptionInvoices.mockResolvedValue([{ status: 'paid', payment_id: 'pay_old', paid_at: 1 }, { status: 'paid', payment_id: 'pay_new', paid_at: 9 }]);
  rail.fetchPayment.mockImplementation(async (id) => ({ id }));
  expect((await reconcile()).healed).toBe(1);
  expect(billing.activateFromSubscription).toHaveBeenCalledWith({ rzpSub: sub, rzpPayment: { id: 'pay_new' } });
});
test('a period that is not over is left alone', async () => {
  setup(row({ current_period_end: iso(5) }));
  await reconcile();
  expect(rail.fetchSubscription).not.toHaveBeenCalled();
});
test('ended at Razorpay: ended here', async () => {
  setup(row()); rail.fetchSubscription.mockResolvedValue({ id: 'sub_1', status: 'cancelled' });
  await reconcile();
  expect(billing.markCancelled).toHaveBeenCalled();
});
test('a paid change whose tab was closed is settled', async () => {
  setup(row({ current_period_end: iso(9), pending_subscription_id: 'sub_p' }));
  rail.fetchSubscription.mockResolvedValue({ id: 'sub_p', status: 'authenticated', notes: { change: 'upgrade' } });
  await reconcile();
  expect(change.settlePlanChange).toHaveBeenCalled();
});
test('a checkout left open for hours is dropped; a fresh one is not', async () => {
  setup(row({ current_period_end: iso(9), pending_subscription_id: 'sub_p' }));
  rail.fetchSubscription.mockResolvedValue({ id: 'sub_p', status: 'created', notes: {} });
  await reconcile();
  expect(change.dropPending).toHaveBeenCalledTimes(1);
  setup(row({ current_period_end: iso(9), pending_subscription_id: 'sub_p', updated_at: new Date().toISOString() }));
  await reconcile();
  expect(change.dropPending).toHaveBeenCalledTimes(1);
});
test('a first payment we never heard about gets its membership', async () => {
  setup();
  const sub = { id: 'sub_9', status: 'active', current_end: unix(29), notes: { kind: 'membership', member_id: 'm' } };
  mockAll.mockResolvedValue({ items: [sub, { id: 'x', status: 'created', notes: { kind: 'membership' } }, { id: 'y', status: 'active', notes: { plan: 'pro' } }] });
  await reconcile();
  expect(billing.activateFromSubscription).toHaveBeenCalledTimes(1);
});
test('one unreadable subscription does not stop the rest', async () => {
  setup(row(), row({ id: 'r2', razorpay_subscription_id: 'sub_2' }));
  rail.fetchSubscription.mockRejectedValueOnce(new Error('does not exist')).mockResolvedValueOnce({ id: 'sub_2', status: 'cancelled' });
  await reconcile();
  expect(billing.markCancelled).toHaveBeenCalledTimes(1);
});
test.each([['the membership itself', row({ status: 'past_due', current_period_end: iso(-5) })], ['a scheduled change', row({ status: 'past_due', current_period_end: iso(-5), pending_subscription_id: 'sub_p', pending_approved_at: iso(-20) })]])('retries used up and grace over (%s): ended, back to the free tier', async (_n, r) => {
  setup(r);
  rail.fetchSubscription.mockImplementation(async (id) => ({ id, status: id === 'sub_1' && r.pending_subscription_id ? 'cancelled' : 'halted' }));
  await reconcile();
  expect(billing.endLapsedMembership).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }), { keepFree: true });
});
test('still inside grace: left to be paid', async () => {
  setup(row({ status: 'past_due', current_period_end: iso(-1) })); rail.fetchSubscription.mockResolvedValue({ id: 'sub_1', status: 'halted' });
  await reconcile();
  expect(billing.endLapsedMembership).not.toHaveBeenCalled();
});
