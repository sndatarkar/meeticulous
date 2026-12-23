'use strict';
// Rejoining after a lapsed membership (renewal failed, grace over). The old Razorpay
// subscription is cancelled immediately and the old row closed BEFORE a new one starts,
// so two mandates never bill at once. Inside grace the member still gets the 409.

let mockTier = null;
let mockCurrent = null;
let mockCurrentErr = null;
let mockInsertErrs = [];
// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../../services/payoutEligibility', () => ({ ...jest.requireActual('../../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = {
      _t: table,
      select: () => q, eq: () => q, in: () => q, update: () => q,
      insert: () => { q._ins = true; return q; },
      single: async () => ({ data: { id: 'row_new' }, error: mockInsertErrs.shift() || null }),
      maybeSingle: async () => {
        if (q._t === 'community_membership_subscriptions') return { data: mockCurrentErr ? null : mockCurrent, error: mockCurrentErr };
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
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../../services/membershipBillingService', () => ({
  startPaidSubscription: jest.fn(async () => ({ id: 'sub_new' })),
  endLapsedMembership: jest.fn(async () => {}),
}));
jest.mock('../../../services/razorpayConfig', () => ({ getKeyId: async () => 'rzp_test_key' }));

const billing = require('../../../services/membershipBillingService');
const ctl = require('../../../controllers/membershipController');

const mkRes = () => { const r = {}; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const req = (body) => ({ user: { id: 'm1' }, body, ip: '127.0.0.1' });
const inDays = (n) => new Date(Date.now() + n * 24 * 3600 * 1000).toISOString();

const premium = { id: 't_premium', name: 'Premium', type: 'paid', status: 'live', price_inr: 499, program: { host_id: 'h1', status: 'live' } };
const freeTier = { id: 't_free', name: 'Free', type: 'free', status: 'live', price_inr: 0, program: { host_id: 'h1', status: 'live' } };
const paidRow = (periodEndDays) => ({
  id: 'row_old', tier_id: 't_premium', status: 'past_due', current_period_end: inDays(periodEndDays),
  razorpay_subscription_id: 'sub_old', tier: { id: 't_premium', type: 'paid', price_inr: 499 },
});

beforeEach(() => { mockTier = premium; mockCurrent = null; mockCurrentErr = null; mockInsertErrs = []; jest.clearAllMocks(); });

test('POST /subscribe on a host without approved KYC/PAN → 403, nothing started', async () => {
  mockSeller.ready = false;
  const r = mkRes();
  try { await ctl.createPaidSubscription(req({ tier_id: 't_premium' }), r); } finally { mockSeller.ready = true; }
  expect(r.statusCode).toBe(403);
  expect(r.body.code).toBe('seller_not_ready');
  expect(billing.startPaidSubscription).not.toHaveBeenCalled();
});

// A failed read used to look like "not a member", so a paying member could start a second mandate.
test('POST /subscribe when the current membership cannot be read → error, nothing started', async () => {
  mockCurrentErr = { code: 'PGRST201', message: 'Could not embed because more than one relationship was found' };
  const r = mkRes();
  await ctl.createPaidSubscription(req({ tier_id: 't_premium' }), r);
  expect(r.statusCode).toBeGreaterThanOrEqual(500);
  expect(billing.startPaidSubscription).not.toHaveBeenCalled();
});

describe('POST /subscribe over a lapsed membership', () => {
  test('lapsed past grace → old ended first, then a new subscription starts', async () => {
    mockCurrent = paidRow(-5);
    const r = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_premium' }), r);
    expect(billing.endLapsedMembership).toHaveBeenCalledWith(mockCurrent);
    expect(billing.startPaidSubscription).toHaveBeenCalled();
    expect(billing.endLapsedMembership.mock.invocationCallOrder[0])
      .toBeLessThan(billing.startPaidSubscription.mock.invocationCallOrder[0]);
    expect(r.statusCode).toBe(201);
    expect(r.body.subscription_id).toBe('sub_new');
  });

  test('still inside grace → 409, nothing cancelled', async () => {
    mockCurrent = paidRow(-1);
    const r = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_premium' }), r);
    expect(r.statusCode).toBe(409);
    expect(billing.endLapsedMembership).not.toHaveBeenCalled();
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });

  test('cancel fails → clear 502, no new subscription created', async () => {
    mockCurrent = paidRow(-5);
    billing.endLapsedMembership.mockRejectedValueOnce(new Error('rzp down'));
    const r = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 't_premium' }), r);
    expect(r.statusCode).toBe(502);
    expect(r.body.message).toMatch(/previous membership/i);
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });
});

describe('POST /join (free) over a lapsed paid membership', () => {
  test('lapsed → old ended, free row inserted', async () => {
    mockTier = freeTier; mockCurrent = paidRow(-5);
    const r = mkRes();
    await ctl.joinFree(req({ tier_id: 't_free' }), r);
    expect(billing.endLapsedMembership).toHaveBeenCalledWith(mockCurrent);
    expect(r.statusCode).toBe(201);
  });

  test('inside grace → 409 as before', async () => {
    mockTier = freeTier; mockCurrent = paidRow(-1);
    mockInsertErrs = [{ code: '23505' }];
    const r = mkRes();
    await ctl.joinFree(req({ tier_id: 't_free' }), r);
    expect(r.statusCode).toBe(409);
    expect(billing.endLapsedMembership).not.toHaveBeenCalled();
  });

  test('cancel fails → 502, no free row inserted', async () => {
    mockTier = freeTier; mockCurrent = paidRow(-5);
    billing.endLapsedMembership.mockRejectedValueOnce(new Error('rzp down'));
    const r = mkRes();
    await ctl.joinFree(req({ tier_id: 't_free' }), r);
    expect(r.statusCode).toBe(502);
  });
});
