'use strict';
// /subscribe with a billing cadence (v3.254). Monthly stays the default; yearly is
// only offered on a tier with a yearly price; a paid member cannot hop cadence via
// the upgrade path (that would prorate across two different cycle lengths).

let mockTier = null;
let mockCurrent = null;

// The seller-readiness gate (KYC) is covered elsewhere; these hosts are ready.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../../services/payoutEligibility', () => ({ ...jest.requireActual('../../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = {
      _t: table,
      select: () => q, eq: () => q, in: () => q, update: () => q, insert: () => q,
      maybeSingle: async () => ({ data: table === 'community_membership_subscriptions' ? mockCurrent : mockTier, error: null }),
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
  createUpgradeOrder: jest.fn(async ({ quote }) => ({ id: 'order_1', amount: Math.round(quote.dueNowInr * 100), currency: 'INR' })),
}));
jest.mock('../../../services/razorpayConfig', () => ({ getKeyId: async () => 'rzp_test_key' }));

const billing = require('../../../services/membershipBillingService');
const ctl = require('../../../controllers/membershipController');

const mkRes = () => { const r = {}; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const req = (body) => ({ user: { id: 'm1' }, body, ip: '127.0.0.1' });
const inDays = (n) => new Date(Date.now() + n * 24 * 3600 * 1000).toISOString();

const inner = { id: 't_inner', name: 'Inner', type: 'paid', status: 'live', price_inr: 599, price_inr_yearly: 5750, program: { host_id: 'h1', status: 'live' } };
const backer = { id: 't_backer', name: 'Backer', type: 'paid', status: 'live', price_inr: 199, price_inr_yearly: 1900, program: { host_id: 'h1', status: 'live' } };

beforeEach(() => { mockTier = inner; mockCurrent = null; jest.clearAllMocks(); });

describe('createPaidSubscription — cadence', () => {
  test('no cadence = monthly', async () => {
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner' }), res);
    expect(res.statusCode).toBe(201);
    expect(billing.startPaidSubscription).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'monthly' }));
    expect(res.body).toMatchObject({ cadence: 'monthly', price_inr: 599 });
  });

  test('yearly starts an annual subscription at the yearly price', async () => {
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'yearly' }), res);
    expect(res.statusCode).toBe(201);
    expect(billing.startPaidSubscription).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'annual' }));
    expect(res.body).toMatchObject({ cadence: 'annual', price_inr: 5750 });
  });

  test('yearly on a tier without a yearly price is refused', async () => {
    mockTier = { ...inner, price_inr_yearly: null };
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'yearly' }), res);
    expect(res.statusCode).toBe(400);
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });

  test('an unknown cadence is refused', async () => {
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'weekly' }), res);
    expect(res.statusCode).toBe(400);
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });

  test('yearly -> dearer yearly prorates over 365 days at yearly prices', async () => {
    mockCurrent = {
      id: 's1', tier_id: 't_backer', billing_cadence: 'annual', razorpay_subscription_id: 'sub_old',
      current_period_end: inDays(73), tier: backer,
    };
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'yearly' }), res);
    expect(res.statusCode).toBe(201);
    expect(res.body.upgrade).toBe(true);
    expect(res.body.credit_inr).toBe(380);       // 1900 × 73/365
    expect(res.body.due_now_inr).toBe(5370);     // 5750 − 380
    expect(billing.createUpgradeOrder).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'annual' }));
  });

  test('a paid member cannot switch cadence through an upgrade', async () => {
    mockCurrent = {
      id: 's1', tier_id: 't_backer', billing_cadence: 'monthly', razorpay_subscription_id: 'sub_old',
      current_period_end: inDays(10), tier: backer,
    };
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'yearly' }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.cadence_switch).toBe(true);
    expect(billing.createUpgradeOrder).not.toHaveBeenCalled();
  });

  test('a row with no stored cadence counts as monthly', async () => {
    mockCurrent = {
      id: 's1', tier_id: 't_backer', razorpay_subscription_id: 'sub_old',
      current_period_end: inDays(15), tier: backer,
    };
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner' }), res);
    expect(res.body.upgrade).toBe(true);
    expect(res.body.credit_inr).toBe(99.5);      // 199 × 15/30
  });

  test('free -> yearly paid is an ordinary annual subscription', async () => {
    mockCurrent = { id: 's1', tier_id: 't_free', razorpay_subscription_id: null, tier: { id: 't_free', type: 'free', price_inr: null } };
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_inner', cadence: 'yearly' }), res);
    expect(res.statusCode).toBe(201);
    expect(billing.startPaidSubscription).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'annual' }));
  });
});
