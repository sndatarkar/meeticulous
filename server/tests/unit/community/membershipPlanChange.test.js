'use strict';
// Plan changes: a new Razorpay subscription the member approves, settled exactly once by
// whoever sees it first (browser return, webhook, reconciler). Shapes below are the ones
// Razorpay's test mode returned on 2026-12-23.

const mockHolder = {};
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: (t) => mockHolder.db.from(t), rpc: (...a) => mockHolder.db.rpc(...a) } }));
jest.mock('../../../services/razorpaySubscriptions', () => ({
  planStillExists: jest.fn(async () => true), createSubscription: jest.fn(async () => ({ id: 'sub_new' })),
  cancelSubscription: jest.fn(async () => ({})), fetchSubscription: jest.fn(), fetchSubscriptionInvoices: jest.fn(async () => []), fetchPayment: jest.fn(),
}));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: jest.fn() }));
jest.mock('../../../services/membershipCharges', () => ({ recordSubscriptionCharge: jest.fn(async () => ({})), recordUpgradeCharge: jest.fn(async () => ({})) }));
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), renewed: jest.fn(), paymentFailed: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../../utils/adminAlert', () => ({ adminAlert: jest.fn(async () => {}) }));
jest.mock('../../../utils/logger', () => ({ ...jest.requireActual('../../../utils/logger'), securityLog: jest.fn(), auditLog: jest.fn() }));

const fakeDb = require('../../helpers/fakeDb');
const rail = require('../../../services/razorpaySubscriptions');
const charges = require('../../../services/membershipCharges');
const { adminAlert } = require('../../../utils/adminAlert');
const change = require('../../../services/membershipPlanChange');
const billing = require('../../../services/membershipBillingService');

const DAY = 864e5;
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString();
const T = {
  free: { id: 't_free', name: 'Explorer', type: 'free', status: 'live', price_inr: null, program_id: 'p1' },
  insider: { id: 't_in', name: 'Insider', type: 'paid', status: 'live', price_inr: 99, price_inr_yearly: 990, razorpay_plan_id_monthly: 'pl_in', razorpay_plan_id_annual: 'pl_in_y', program_id: 'p1' },
  pro: { id: 't_pro', name: 'Pro', type: 'paid', status: 'live', price_inr: 499, price_inr_yearly: 4990, razorpay_plan_id_monthly: 'pl_pro', razorpay_plan_id_annual: 'pl_pro_y', program_id: 'p1' },
};
const row = (o = {}) => ({
  id: 'r1', member_id: 'm1', host_id: 'h1', tier_id: 't_in', status: 'active', razorpay_subscription_id: 'sub_old',
  current_period_end: inDays(15), billing_cadence: 'monthly', cancel_at_period_end: false,
  pending_subscription_id: null, pending_tier_id: null, pending_cadence: null, pending_approved_at: null, ...o,
});
const live = (r) => ['active', 'past_due'].includes(r.status);
const setup = (r = row()) => {
  mockHolder.db = fakeDb({
    community_membership_subscriptions: r ? [r] : [],
    community_membership_tiers: Object.values(T).map((t) => ({ ...t })),
    community_membership_programs: [{ id: 'p1', host_id: 'h1', status: 'live' }],
    membership_charges: [],
  }, { unique: { community_membership_subscriptions: (a, b) => a.member_id === b.member_id && a.host_id === b.host_id && live(a) && live(b) } });
};
const rows = () => mockHolder.db.tables.community_membership_subscriptions;
const cur = (r) => ({ ...r, tier: Object.values(T).find((t) => t.id === r.tier_id) });
const notes = (o) => ({ kind: 'membership', member_id: 'm1', host_id: 'h1', cadence: 'monthly', from_sub: 'sub_old', ...o });

beforeEach(() => { jest.clearAllMocks(); setup(); rail.fetchSubscriptionInvoices.mockResolvedValue([]); rail.cancelSubscription.mockResolvedValue({}); });

describe('planChange decides what a move means', () => {
  test('dearer tier, same cycle: now, for the difference over the days left', () => {
    const c = change.planChange({ current: cur(row()), tier: T.pro, cadence: 'monthly' });
    expect(c).toMatchObject({ kind: 'upgrade', dueNowInr: 200, remainingDays: 15 }); // (499-99)*15/30
  });
  test.each([
    ['cheaper tier', row({ tier_id: 't_pro' }), T.insider, 'monthly'],
    ['other cycle', row(), T.insider, 'annual'],
    ['dearer tier on another cycle', row(), T.pro, 'annual'],
    ['same tier again (undo a cancel, new payment method)', row({ cancel_at_period_end: true }), T.insider, 'monthly'],
  ])('%s: at period end, nothing due', (_n, r, tier, cadence) => {
    const c = change.planChange({ current: cur(r), tier, cadence });
    expect(c).toMatchObject({ kind: 'period_end', dueNowInr: 0 });
    expect(c.startAt).toBe(Math.floor(Date.parse(r.current_period_end) / 1000));
  });
  test('a failed renewal restarts at the full price', () => {
    expect(change.planChange({ current: cur(row({ status: 'past_due', current_period_end: inDays(-1) })), tier: T.insider, cadence: 'monthly' }))
      .toMatchObject({ kind: 'restart', dueNowInr: 99 });
  });
  test('a renewal being charged right now has to finish first', () => {
    expect(change.planChange({ current: cur(row({ current_period_end: inDays(-0.1) })), tier: T.pro, cadence: 'monthly' }).kind).toBe('wait');
  });
});

describe('startPlanChange', () => {
  const start = (r, tier = T.pro, cadence = 'monthly') => change.startPlanChange({ current: cur(r), tier, cadence, memberId: 'm1', hostId: 'h1' });
  test('an upgrade asks for one approval: difference now, full price from period end', async () => {
    const r = await start(rows()[0]);
    expect(r.subscription.id).toBe('sub_new');
    const arg = rail.createSubscription.mock.calls[0][0];
    expect(arg.startAt).toBe(Math.floor(Date.parse(rows()[0].current_period_end) / 1000));
    expect(arg.addons).toEqual([{ item: expect.objectContaining({ amount: 20000, currency: 'INR' }) }]);
    expect(arg.notes).toMatchObject({ change: 'upgrade', from_sub: 'sub_old', tier_id: 't_pro', due_paise: 20000 });
  });
  test('opening checkout changes nothing the member has, and cancels nothing', async () => {
    await start(rows()[0]);
    expect(rows()[0]).toMatchObject({ tier_id: 't_in', razorpay_subscription_id: 'sub_old', status: 'active', pending_subscription_id: 'sub_new', pending_approved_at: null });
    expect(rail.cancelSubscription).not.toHaveBeenCalled();
  });
  test('before the migration, it stops before any Razorpay call', async () => {
    const r = row(); ['pending_subscription_id', 'pending_tier_id', 'pending_cadence', 'pending_approved_at'].forEach((k) => delete r[k]);
    setup(r);
    expect(await start(r)).toEqual({ refused: 'unavailable' });
    expect(rail.createSubscription).not.toHaveBeenCalled();
  });
  test('a second try drops the first unapproved checkout', async () => {
    setup(row({ pending_subscription_id: 'sub_p1' }));
    rail.fetchSubscription.mockResolvedValue({ id: 'sub_p1', status: 'created', notes: notes({ change: 'upgrade', tier_id: 't_pro' }) });
    await start(rows()[0]);
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_p1', false);
    expect(rows()[0].pending_subscription_id).toBe('sub_new');
  });
  test('a second try after the first was PAID applies the first instead of charging again', async () => {
    setup(row({ pending_subscription_id: 'sub_p1' }));
    rail.fetchSubscription.mockResolvedValue({ id: 'sub_p1', status: 'authenticated', notes: notes({ change: 'upgrade', tier_id: 't_pro', due_paise: 20000 }) });
    rail.fetchSubscriptionInvoices.mockResolvedValue([{ status: 'paid', amount: 20000, payment_id: 'pay_u', order_id: 'o_u' }]);
    expect(await start(rows()[0])).toEqual({ refused: 'settled' });
    expect(rail.createSubscription).not.toHaveBeenCalled();
    expect(rows()[0].tier_id).toBe('t_pro');
  });
  test('an approved change is not silently replaced', async () => {
    setup(row({ pending_subscription_id: 'sub_p1', pending_approved_at: inDays(-1) }));
    expect(await start(rows()[0])).toEqual({ refused: 'scheduled' });
    expect(rail.createSubscription).not.toHaveBeenCalled();
  });
  test('if the change cannot be stored, the new subscription is cancelled', async () => {
    const r = rows()[0];
    mockHolder.db.tables.community_membership_subscriptions = []; // the row vanished meanwhile
    expect(await start(r)).toEqual({ refused: 'unavailable' });
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_new', false);
  });
});

describe('settlePlanChange: upgrade', () => {
  const sub = (o) => ({ id: 'sub_new', status: 'authenticated', current_end: null, notes: notes({ change: 'upgrade', tier_id: 't_pro', due_paise: 20000 }), ...o });
  const paid = [{ status: 'paid', amount: 20000, payment_id: 'pay_u', order_id: 'o_u' }];
  beforeEach(() => setup(row({ pending_subscription_id: 'sub_new', pending_tier_id: 't_pro', pending_cadence: 'monthly' })));

  test('approved but not paid: still on the old tier', async () => {
    rail.fetchSubscriptionInvoices.mockResolvedValue([{ status: 'issued', amount: 20000, payment_id: null }]);
    expect(await change.settlePlanChange({ rzpSub: sub() })).toMatchObject({ settled: false, pending: true });
    expect(rows()[0]).toMatchObject({ tier_id: 't_in', razorpay_subscription_id: 'sub_old' });
    expect(rail.cancelSubscription).not.toHaveBeenCalled();
  });
  test('a different amount paid does not buy the upgrade', async () => {
    rail.fetchSubscriptionInvoices.mockResolvedValue([{ ...paid[0], amount: 100 }]);
    expect((await change.settlePlanChange({ rzpSub: sub() })).settled).toBe(false);
    expect(rows()[0].tier_id).toBe('t_in');
  });
  test('paid: new tier and mandate, period end kept, old mandate cancelled, money recorded', async () => {
    const end = rows()[0].current_period_end;
    rail.fetchSubscriptionInvoices.mockResolvedValue(paid);
    expect(await change.settlePlanChange({ rzpSub: sub() })).toMatchObject({ settled: true, tierId: 't_pro' });
    expect(rows()[0]).toMatchObject({ tier_id: 't_pro', razorpay_subscription_id: 'sub_new', current_period_end: end, pending_subscription_id: null, cancel_at_period_end: false });
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
    expect(charges.recordUpgradeCharge).toHaveBeenCalledWith(expect.objectContaining({ paymentId: 'pay_u', orderId: 'o_u', amountInr: 200 }));
  });
  test('seen three times: one move, one charge record', async () => {
    rail.fetchSubscriptionInvoices.mockResolvedValue(paid);
    for (let i = 0; i < 3; i++) expect((await change.settlePlanChange({ rzpSub: sub() })).settled).toBe(true);
    expect(charges.recordUpgradeCharge).toHaveBeenCalledTimes(1);
    expect(rows()).toHaveLength(1);
  });
  test('old mandate will not cancel: the member keeps the upgrade and a human is told', async () => {
    rail.fetchSubscriptionInvoices.mockResolvedValue(paid);
    rail.cancelSubscription.mockRejectedValue(new Error('rzp down'));
    expect((await change.settlePlanChange({ rzpSub: sub() })).settled).toBe(true);
    expect(adminAlert).toHaveBeenCalled();
  });
  test('paid, but the membership is gone: a human is told', async () => {
    setup(null);
    rail.fetchSubscriptionInvoices.mockResolvedValue(paid);
    expect((await change.settlePlanChange({ rzpSub: sub() })).settled).toBe(false);
    expect(adminAlert).toHaveBeenCalled();
  });
});

describe('settlePlanChange: at period end', () => {
  const sub = { id: 'sub_new', status: 'authenticated', current_end: null, notes: notes({ change: 'period_end', tier_id: 't_in' }) };
  beforeEach(() => setup(row({ tier_id: 't_pro', pending_subscription_id: 'sub_new', pending_tier_id: 't_in' })));

  test('approved: same tier until then, old mandate stopped so it cannot renew too', async () => {
    expect((await change.settlePlanChange({ rzpSub: sub })).settled).toBe(true);
    expect(rows()[0].tier_id).toBe('t_pro');
    expect(rows()[0].pending_approved_at).toBeTruthy();
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
  });
  test('the old mandate’s cancelled webhook does not end paid time', async () => {
    await change.settlePlanChange({ rzpSub: sub });
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ status: 'active', tier_id: 't_pro', cancel_at_period_end: false });
  });
  test('first charge of the new mandate makes the move', async () => {
    await change.settlePlanChange({ rzpSub: sub });
    await billing.activateFromSubscription({ rzpSub: { ...sub, status: 'active', current_end: Math.floor(Date.parse(inDays(45)) / 1000) }, rzpPayment: { id: 'pay_1', amount: 9900 } });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ tier_id: 't_in', razorpay_subscription_id: 'sub_new', status: 'active', pending_subscription_id: null, pending_approved_at: null });
  });
  test('undoing a cancel clears it once approved', async () => {
    setup(row({ cancel_at_period_end: true, pending_subscription_id: 'sub_new', pending_tier_id: 't_in' }));
    await change.settlePlanChange({ rzpSub: sub });
    expect(rows()[0].cancel_at_period_end).toBe(false);
  });
  test('not approved yet: nothing happens', async () => {
    expect(await change.settlePlanChange({ rzpSub: { ...sub, status: 'created' } })).toMatchObject({ settled: false, pending: true });
    expect(rail.cancelSubscription).not.toHaveBeenCalled();
  });
});

describe('charges and endings around a change', () => {
  test('a restart after a failed renewal moves to the new mandate and stops the old one', async () => {
    setup(row({ status: 'past_due', current_period_end: inDays(-1), pending_subscription_id: 'sub_new' }));
    await billing.activateFromSubscription({ rzpSub: { id: 'sub_new', status: 'active', current_end: Math.floor(Date.parse(inDays(30)) / 1000), notes: notes({ change: 'restart', tier_id: 't_in' }) }, rzpPayment: { id: 'p', amount: 9900 } });
    expect(rows()[0]).toMatchObject({ status: 'active', razorpay_subscription_id: 'sub_new' });
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
  });
  test('an old mandate that charges again never moves the member back', async () => {
    setup(row({ tier_id: 't_pro', razorpay_subscription_id: 'sub_new' }));
    const r = await billing.activateFromSubscription({ rzpSub: { id: 'sub_old', status: 'active', current_end: Math.floor(Date.parse(inDays(30)) / 1000), notes: notes({ from_sub: undefined, tier_id: 't_in' }) }, rzpPayment: { id: 'p', amount: 9900 } });
    expect(r.activated).toBe(false);
    expect(rows()[0]).toMatchObject({ tier_id: 't_pro', razorpay_subscription_id: 'sub_new' });
    expect(charges.recordSubscriptionCharge).toHaveBeenCalled(); // the money is still written down
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
    expect(adminAlert).toHaveBeenCalled();
  });
  test('cancelled at Razorpay with paid days left: access stays to the paid date', async () => {
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows()[0]).toMatchObject({ status: 'active', cancel_at_period_end: true });
  });
  test('cancelled at period end: ended, and moved to the free tier', async () => {
    setup(row({ cancel_at_period_end: true, current_period_end: inDays(-0.01) }));
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows().find((r) => r.id === 'r1').status).toBe('canceled');
    expect(rows().filter(live)).toEqual([expect.objectContaining({ tier_id: 't_free', member_id: 'm1' })]);
  });
  test('cancelled by hand after a full refund ends now, paid days or not', async () => {
    mockHolder.db.tables.membership_charges.push({ id: 'c1', kind: 'subscription', subscription_row_id: 'r1', payment_status: 'refunded', paid_at: inDays(-2) });
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows().find((r) => r.id === 'r1').status).toBe('canceled');
  });
  test('the member revokes a scheduled mandate: the change is dropped and the end date stands', async () => {
    setup(row({ pending_subscription_id: 'sub_new', pending_approved_at: inDays(-1) }));
    await billing.markCancelled({ id: 'sub_new', notes: {} });
    expect(rows()[0]).toMatchObject({ status: 'active', pending_subscription_id: null, cancel_at_period_end: true });
  });
  test('the scheduled mandate’s first charge fails: past due, on the old tier', async () => {
    setup(row({ pending_subscription_id: 'sub_new', pending_approved_at: inDays(-1) }));
    await billing.markHalted({ id: 'sub_new', notes: {} });
    expect(rows()[0]).toMatchObject({ status: 'past_due', tier_id: 't_in' });
  });
});

describe('cancelForMember', () => {
  test('default: ends at period end, and a scheduled change is dropped', async () => {
    setup(row({ pending_subscription_id: 'sub_new', pending_approved_at: inDays(-1) }));
    expect((await billing.cancelForMember({ memberId: 'm1', hostId: 'h1' })).canceled).toBe(true);
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_new', false);
    expect(rows()[0]).toMatchObject({ status: 'active', cancel_at_period_end: true, pending_subscription_id: null });
  });
  test('now: Razorpay stops at once and access ends, keeping the free tier', async () => {
    await billing.cancelForMember({ memberId: 'm1', hostId: 'h1', now: true });
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
    expect(rows().filter(live)).toEqual([expect.objectContaining({ tier_id: 't_free' })]);
  });
  test('now, but Razorpay refuses: the membership is left alone so nothing bills unseen', async () => {
    rail.cancelSubscription.mockRejectedValue(new Error('rzp down'));
    await expect(billing.cancelForMember({ memberId: 'm1', hostId: 'h1', now: true })).rejects.toThrow();
    expect(rows()[0].status).toBe('active');
  });
  test('leaving a free membership does not put them back on the free tier', async () => {
    setup(row({ tier_id: 't_free', razorpay_subscription_id: null, current_period_end: null }));
    await billing.cancelForMember({ memberId: 'm1', hostId: 'h1' });
    expect(rows().filter(live)).toEqual([]);
  });
});

describe('ending a membership also stops a scheduled change', () => {
  beforeEach(() => setup(row({ pending_subscription_id: 'sub_new', pending_approved_at: inDays(-1) })));
  test('full refund', async () => {
    await billing.cancelForRefund({ subscription_row_id: 'r1' });
    expect(rail.cancelSubscription.mock.calls.map((c) => c[0]).sort()).toEqual(['sub_new', 'sub_old']);
    expect(rows().filter(live)).toEqual([expect.objectContaining({ tier_id: 't_free' })]);
  });
  test('rejoining after a lapse', async () => {
    await billing.endLapsedMembership(rows()[0]);
    expect(rail.cancelSubscription.mock.calls.map((c) => c[0]).sort()).toEqual(['sub_new', 'sub_old']);
    expect(rows().filter(live)).toEqual([]);
  });
});

describe('cancelNow trusts Razorpay’s record, not the wording of an error', () => {
  beforeEach(() => rail.cancelSubscription.mockRejectedValue(new Error('Subscription cannot be cancelled right now')));
  test('still active: not cancelled', async () => { rail.fetchSubscription.mockResolvedValue({ status: 'active' }); expect(await change.cancelNow('s')).toBe(false); });
  test('already cancelled: done', async () => { rail.fetchSubscription.mockResolvedValue({ status: 'cancelled' }); expect(await change.cancelNow('s')).toBe(true); });
  test('unknown to this account: done', async () => { rail.fetchSubscription.mockRejectedValue(new Error('The id provided does not exist')); expect(await change.cancelNow('s')).toBe(true); });
});

// Found in review, 2026-12-23. Razorpay refuses more than the happy path does, so these use
// its real answers: a cancel at cycle end fails before the first charge, and a cancelled
// subscription cannot be cancelled again.
describe('when Razorpay says no', () => {
  const alreadyCancelled = () => {
    rail.cancelSubscription.mockRejectedValue(new Error('Subscription is not cancellable in cancelled status.'));
    rail.fetchSubscription.mockResolvedValue({ status: 'cancelled' });
  };
  test('cancelling right after an upgrade, before its first full charge, keeps the paid days', async () => {
    rail.cancelSubscription.mockImplementation(async (_id, atCycleEnd) => { if (atCycleEnd) throw new Error('no billing cycle is going on'); });
    expect((await billing.cancelForMember({ memberId: 'm1', hostId: 'h1' })).canceled).toBe(true);
    expect(rows()[0]).toMatchObject({ status: 'active', cancel_at_period_end: true });
  });
  test('cancel fails for real: the member is not told it worked', async () => {
    rail.cancelSubscription.mockRejectedValue(new Error('rzp down')); rail.fetchSubscription.mockResolvedValue({ status: 'active' });
    await expect(billing.cancelForMember({ memberId: 'm1', hostId: 'h1' })).rejects.toThrow();
    expect(rows()[0].cancel_at_period_end).toBe(false);
  });
  test('rejoining works when the old mandate is already gone', async () => {
    alreadyCancelled();
    await billing.endLapsedMembership(rows()[0]);
    expect(rows()[0].status).toBe('canceled');
  });
  test('a full refund ends access when the old mandate is already gone', async () => {
    alreadyCancelled();
    expect((await billing.cancelForRefund({ subscription_row_id: 'r1' })).canceled).toBe(true);
    expect(rows()[0].status).toBe('canceled');
  });
  test('an earlier checkout that cannot be read is not assumed abandoned', async () => {
    setup(row({ pending_subscription_id: 'sub_p1' }));
    rail.fetchSubscription.mockRejectedValue(new Error('timeout'));
    expect(await change.startPlanChange({ current: cur(rows()[0]), tier: T.pro, cadence: 'monthly', memberId: 'm1', hostId: 'h1' })).toEqual({ refused: 'wait' });
    expect(rail.cancelSubscription).not.toHaveBeenCalled();
  });
  test('an upgrade paid just as it was called off: a human is told to refund', async () => {
    rail.fetchSubscriptionInvoices.mockResolvedValue([{ status: 'paid', amount: 20000, payment_id: 'pay_u' }]);
    const r = await change.settlePlanChange({ rzpSub: { id: 'sub_new', status: 'cancelled', notes: notes({ change: 'upgrade', tier_id: 't_pro', due_paise: 20000 }) } });
    expect(r).toMatchObject({ settled: false, reason: 'cancelled' });
    expect(adminAlert.mock.calls[0][0].lines.join()).toContain('pay_u');
  });
});

describe('after a scheduled change fails to charge', () => {
  test('"Pay now" starts afresh instead of being refused', async () => {
    setup(row({ status: 'past_due', current_period_end: inDays(-1), pending_subscription_id: 'sub_p', pending_approved_at: inDays(-9) }));
    const r = await change.startPlanChange({ current: cur(rows()[0]), tier: T.insider, cadence: 'monthly', memberId: 'm1', hostId: 'h1' });
    expect(r.change.kind).toBe('restart');
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_p', false);
    expect(rows()[0]).toMatchObject({ pending_subscription_id: 'sub_new', pending_approved_at: null });
  });
});

describe('events that arrive late or twice', () => {
  const end = (d) => Math.floor(Date.parse(inDays(d)) / 1000);
  const ev = (id, d, n) => ({ rzpSub: { id, status: 'active', current_end: end(d), notes: notes(n) }, rzpPayment: { id: 'pay_x', amount: 9900 } });
  test('a replay of the current mandate leaves a newer scheduled change and a cancel alone', async () => {
    setup(row({ cancel_at_period_end: true, pending_subscription_id: 'sub_p', pending_approved_at: inDays(-1) }));
    await billing.activateFromSubscription(ev('sub_old', 15, { change: 'period_end', from_sub: 'sub_older', tier_id: 't_in' }));
    expect(rows()[0]).toMatchObject({ pending_subscription_id: 'sub_p', cancel_at_period_end: true });
  });
  test('a replay does not bring back an ended membership', async () => {
    setup(row({ status: 'canceled' }));
    expect((await billing.activateFromSubscription(ev('sub_old', 15, { from_sub: undefined, tier_id: 't_in' }))).activated).toBe(false);
    expect(rows()[0].status).toBe('canceled');
  });
  test('a genuinely new period does, in place of the free membership', async () => {
    setup(row({ status: 'canceled', current_period_end: inDays(-2) }));
    mockHolder.db.tables.community_membership_subscriptions.push(row({ id: 'r2', tier_id: 't_free', razorpay_subscription_id: null, current_period_end: null }));
    expect((await billing.activateFromSubscription(ev('sub_old', 28, { from_sub: undefined, tier_id: 't_in' }))).activated).toBe(true);
    expect(rows().filter(live).map((r) => r.id)).toEqual(['r1']);
  });
  test('a replayed charge from a replaced mandate raises no false refund alert', async () => {
    setup(row({ razorpay_subscription_id: 'sub_new' }));
    charges.recordSubscriptionCharge.mockResolvedValueOnce({ recorded: false, duplicate: true });
    await billing.activateFromSubscription(ev('sub_old', 15, { from_sub: undefined, tier_id: 't_in' }));
    expect(adminAlert).not.toHaveBeenCalled();
  });
  test('a late "payment pending" does not undo a renewal that went through', async () => {
    rail.fetchSubscription.mockResolvedValue({ status: 'active' });
    await billing.markPending({ id: 'sub_old', status: 'pending', notes: {} });
    expect(rows()[0].status).toBe('active');
  });
  test('the old mandate and its replacement both charged: kept once, and a human refunds', async () => {
    setup(row({ current_period_end: inDays(29), pending_subscription_id: 'sub_new' })); // the retry on sub_old succeeded
    const r = await billing.activateFromSubscription(ev('sub_new', 30, { change: 'restart', tier_id: 't_in' }));
    expect(r.activated).toBe(false);
    expect(rows()[0]).toMatchObject({ razorpay_subscription_id: 'sub_old', pending_subscription_id: null });
    expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_new', false);
    expect(adminAlert).toHaveBeenCalled();
  });
});

describe('refunds are recognised however the charge was linked', () => {
  test('by subscription id when the charge has no membership link', async () => {
    mockHolder.db.tables.membership_charges.push({ id: 'c', kind: 'subscription', subscription_row_id: null, razorpay_subscription_id: 'sub_old', payment_status: 'refunded', paid_at: inDays(-1) });
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows()[0].status).toBe('canceled');
  });
  test('and the refund itself ends the membership', async () => {
    expect((await billing.cancelForRefund({ subscription_row_id: null, razorpay_subscription_id: 'sub_old' })).canceled).toBe(true);
  });
  test('a refunded upgrade difference does not take the paid days', async () => {
    mockHolder.db.tables.membership_charges.push({ id: 'c', kind: 'upgrade', subscription_row_id: 'r1', payment_status: 'refunded', paid_at: inDays(-1) });
    await billing.markCancelled({ id: 'sub_old', notes: {} });
    expect(rows()[0]).toMatchObject({ status: 'active', cancel_at_period_end: true });
  });
});
