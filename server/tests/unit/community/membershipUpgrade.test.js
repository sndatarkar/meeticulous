'use strict';
// Tier moves through /subscribe, /renew-mandate, /subscription/sync and /cancel: who may
// start one and what the browser is told. The move itself is membershipPlanChange.test.js.

let mockTier = null;        // tier being joined (the /subscribe lookup)
let mockCurrent = null;     // caller's live membership with this host

// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../../services/payoutEligibility', () => ({ ...jest.requireActual('../../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = {
      _t: table,
      select: () => q, eq: () => q, in: () => q, update: () => q, insert: () => q,
      maybeSingle: async () => {
        if (q._t === 'community_membership_subscriptions') return { data: mockCurrent, error: null };
        if (q._t === 'community_membership_tiers') return { data: mockTier, error: null };
        return { data: null, error: null };
      },
    };
    q.then = (res, rej) => Promise.resolve({ data: null, error: null }).then(res, rej);
    return q;
  };
  return { supabaseAdmin: { from: (t) => builder(t) } };
});
jest.mock('../../../services/community/store', () => ({}));
jest.mock('../../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));

jest.mock('../../../services/membershipBillingService', () => ({
  startPaidSubscription: jest.fn(async () => ({ id: 'sub_new' })),
  activateFromSubscription: jest.fn(async () => ({ activated: true })),
  cancelForMember: jest.fn(async () => ({ canceled: true })),
}));
jest.mock('../../../services/membershipPlanChange', () => ({ startPlanChange: jest.fn(), settlePlanChange: jest.fn() }));
jest.mock('../../../services/razorpaySubscriptions', () => ({ fetchSubscription: jest.fn() }));
jest.mock('../../../services/razorpayConfig', () => ({ getKeyId: async () => 'rzp_test_key' }));

const billing = require('../../../services/membershipBillingService');
const change = require('../../../services/membershipPlanChange');
const { fetchSubscription } = require('../../../services/razorpaySubscriptions');
const ctl = require('../../../controllers/membershipController');

const mkRes = () => { const r = {}; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const req = (body) => ({ user: { id: 'm1' }, body, ip: '127.0.0.1' });
const inDays = (n) => new Date(Date.now() + n * 24 * 3600 * 1000).toISOString();

const premium = { id: 't_premium', name: 'Premium', type: 'paid', status: 'live', price_inr: 499, program: { host_id: 'h1', status: 'live' } };
const founding = { id: 't_founding', name: 'Founding', type: 'paid', status: 'live', price_inr: 1499, program: { host_id: 'h1', status: 'live' } };

const held = (o = {}) => ({
  id: 's1', tier_id: 't_premium', status: 'active', razorpay_subscription_id: 'sub_old', billing_cadence: 'monthly',
  current_period_end: inDays(15), tier: premium, ...o,
});
const run = async (fn, body) => { const res = mkRes(); await fn(req(body), res); return res; };

beforeEach(() => {
  mockTier = founding; mockCurrent = null;
  jest.clearAllMocks();
  change.startPlanChange.mockResolvedValue({ subscription: { id: 'sub_chg' }, change: { kind: 'upgrade', dueNowInr: 500, remainingDays: 15 } });
});

describe('/subscribe', () => {
  test('no membership yet: ordinary subscription', async () => {
    const res = await run(ctl.createPaidSubscription, { tier_id: 't_founding' });
    expect(res.statusCode).toBe(201);
    expect(res.body.subscription_id).toBe('sub_new');
    expect(change.startPlanChange).not.toHaveBeenCalled();
  });
  test('free to paid: ordinary subscription', async () => {
    mockCurrent = { id: 's1', tier_id: 't_sub', razorpay_subscription_id: null, tier: { type: 'free', price_inr: null } };
    expect((await run(ctl.createPaidSubscription, { tier_id: 't_founding' })).body.subscription_id).toBe('sub_new');
    expect(change.startPlanChange).not.toHaveBeenCalled();
  });
  test('already on this tier and cycle: 409', async () => {
    mockCurrent = held({ tier_id: 't_founding', tier: founding });
    expect((await run(ctl.createPaidSubscription, { tier_id: 't_founding' })).statusCode).toBe(409);
  });
  test('upgrade: one approval, with the amount due now and the renewal date', async () => {
    mockCurrent = held();
    const res = await run(ctl.createPaidSubscription, { tier_id: 't_founding' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({ upgrade: true, change: 'upgrade', subscription_id: 'sub_chg', due_now_inr: 500, remaining_days: 15, starts_at: mockCurrent.current_period_end, from_tier: { name: 'Premium' } });
    expect(change.startPlanChange).toHaveBeenCalledWith(expect.objectContaining({ current: mockCurrent, tier: founding, cadence: 'monthly', memberId: 'm1', hostId: 'h1' }));
  });
  test('a downgrade is a scheduled change, not a refusal', async () => {
    mockTier = premium; mockCurrent = held({ tier_id: 't_founding', tier: founding });
    change.startPlanChange.mockResolvedValue({ subscription: { id: 'sub_chg' }, change: { kind: 'period_end', dueNowInr: 0, remainingDays: 0 } });
    const res = await run(ctl.createPaidSubscription, { tier_id: 't_premium' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({ upgrade: false, change: 'period_end', due_now_inr: 0 });
  });
  test.each([['unavailable', 503], ['wait', 409], ['scheduled', 409], ['settled', 409]])('refused as %s: %i, and no key to pay with', async (refused, code) => {
    mockCurrent = held(); change.startPlanChange.mockResolvedValue({ refused });
    const res = await run(ctl.createPaidSubscription, { tier_id: 't_founding' });
    expect(res.statusCode).toBe(code);
    expect(res.body.subscription_id).toBeUndefined();
    expect(res.body.message).toBeTruthy();
  });
});

describe('/renew-mandate (undo a cancel, new payment method)', () => {
  test('same tier and cycle, even when the tier is closed to new members', async () => {
    const closed = { ...premium, status: 'archived' };
    mockCurrent = held({ cancel_at_period_end: true, tier: closed, billing_cadence: 'annual' });
    mockCurrent.tier.price_inr_yearly = 4990;
    change.startPlanChange.mockResolvedValue({ subscription: { id: 'sub_chg' }, change: { kind: 'period_end', dueNowInr: 0, remainingDays: 0 } });
    const res = await run(ctl.renewMandate, { host_id: 'h1' });
    expect(res.statusCode).toBe(201);
    expect(change.startPlanChange).toHaveBeenCalledWith(expect.objectContaining({ tier: closed, cadence: 'annual' }));
  });
  test('nothing paid to renew: 404', async () => {
    mockCurrent = { id: 's1', tier_id: 't_sub', razorpay_subscription_id: null, tier: { type: 'free' } };
    expect((await run(ctl.renewMandate, { host_id: 'h1' })).statusCode).toBe(404);
  });
});

describe('/subscription/sync', () => {
  const sub = (o) => ({ id: 'sub_x', status: 'active', notes: { member_id: 'm1' }, ...o });
  test('another member cannot sync it', async () => {
    fetchSubscription.mockResolvedValue(sub({ notes: { member_id: 'someone' } }));
    expect((await run(ctl.syncPaidSubscription, { subscription_id: 'sub_x' })).statusCode).toBe(403);
    expect(billing.activateFromSubscription).not.toHaveBeenCalled();
  });
  test('an approved mandate that has not charged grants nothing', async () => {
    fetchSubscription.mockResolvedValue(sub({ status: 'authenticated' }));
    const res = await run(ctl.syncPaidSubscription, { subscription_id: 'sub_x' });
    expect(billing.activateFromSubscription).not.toHaveBeenCalled();
    expect(res.body.pending).toBe(true);
  });
  test('a charged one activates', async () => {
    fetchSubscription.mockResolvedValue(sub());
    const res = await run(ctl.syncPaidSubscription, { subscription_id: 'sub_x' });
    expect(billing.activateFromSubscription).toHaveBeenCalled();
    expect(res.body.pending).toBe(false);
  });
  test('a plan change is settled, and says whether it landed', async () => {
    fetchSubscription.mockResolvedValue(sub({ status: 'authenticated', notes: { member_id: 'm1', change: 'upgrade' } }));
    change.settlePlanChange.mockResolvedValue({ settled: false, pending: true });
    expect((await run(ctl.syncPaidSubscription, { subscription_id: 'sub_x' })).body.pending).toBe(true);
    change.settlePlanChange.mockResolvedValue({ settled: true, tierId: 't' });
    expect((await run(ctl.syncPaidSubscription, { subscription_id: 'sub_x' })).body).toMatchObject({ pending: false, change: 'upgrade' });
  });
});

test('/cancel ends now only for an explicit true', async () => {
  await run(ctl.cancelSubscription, { host_id: 'h1', now: 'false' });
  await run(ctl.cancelSubscription, { host_id: 'h1', now: true });
  expect(billing.cancelForMember.mock.calls.map((c) => c[0].now)).toEqual([false, true]);
});
