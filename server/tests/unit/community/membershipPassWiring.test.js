'use strict';
// Member pass wiring (v3.255): seat cap at join/subscribe/upgrade, member
// numbers + seats assigned on join, host tier fields (badge, cap, colourway),
// program pass family, and "cancels at period end" on a paid cancel.

const mockState = {};
const mockWrites = [];
const mockRpc = jest.fn(async () => ({ data: 1, error: null }));

// The seller-readiness gate (KYC) is covered elsewhere; these hosts are ready.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../../services/payoutEligibility', () => ({ ...jest.requireActual('../../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = { _t: table, _f: {}, _head: false };
    q.select = (cols, opts) => { if (opts && opts.head) q._head = true; return q; };
    q.eq = (k, v) => { q._f[k] = v; return q; };
    q.in = () => q;
    q.order = () => q;
    q.insert = (row) => { mockWrites.push({ table, op: 'insert', row }); q._op = 'insert'; return q; };
    q.update = (row) => { mockWrites.push({ table, op: 'update', row }); q._op = 'update'; return q; };
    q.upsert = (row) => { mockWrites.push({ table, op: 'upsert', row }); q._op = 'upsert'; return q; };
    q.maybeSingle = async () => ({ data: (mockState.maybe[table] || []).shift() ?? null, error: null });
    q.single = async () => ({ data: mockState.single?.[table] ?? { id: 'row1' }, error: mockState.singleErr?.[table] ?? null });
    q.then = (res, rej) => {
      const out = q._head
        ? { count: mockState.count?.[table] ?? 0, error: null }
        : { data: mockState.rows?.[table] ?? [], error: null };
      return Promise.resolve(out).then(res, rej);
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => builder(t), rpc: (...a) => mockRpc(...a) } };
});
jest.mock('../../../services/community/store', () => ({}));
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../../services/membershipBillingService', () => ({
  startPaidSubscription: jest.fn(async () => ({ id: 'sub_new' })),
}));
jest.mock('../../../services/membershipPlanChange', () => ({ startPlanChange: jest.fn() }));
jest.mock('../../../services/razorpayConfig', () => ({ getKeyId: async () => 'k' }));

const billing = require('../../../services/membershipBillingService');
const ctl = require('../../../controllers/membershipController');

const mkRes = () => { const r = {}; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const req = (body, params = {}) => ({ user: { id: 'm1' }, body, params, ip: '127.0.0.1' });

const freeTier = { id: 'tf', name: 'Friends', type: 'free', status: 'live', price_inr: null, max_members: 10, program: { host_id: 'h1', status: 'live' } };
const paidTier = { id: 'tp', name: 'Patron', type: 'paid', status: 'live', price_inr: 1499, max_members: 50, program: { host_id: 'h1', status: 'live' } };

beforeEach(() => {
  mockWrites.length = 0;
  mockRpc.mockClear();
  Object.assign(mockState, { maybe: {}, count: {}, rows: {}, single: {}, singleErr: {} });
  jest.clearAllMocks();
});

describe('seat cap on join', () => {
  test('a full free tier refuses the join with full:true', async () => {
    mockState.maybe.community_membership_tiers = [freeTier];
    mockState.count.community_membership_subscriptions = 10;
    const res = mkRes();
    await ctl.joinFree(req({ tier_id: 'tf' }), res);
    expect(res.statusCode).toBe(409);
    expect(res.body.full).toBe(true);
    expect(mockWrites.some((w) => w.op === 'insert')).toBe(false);
  });

  test('a free join with seats left goes in and gets a member number + seat', async () => {
    mockState.maybe.community_membership_tiers = [freeTier];
    mockState.count.community_membership_subscriptions = 3;
    mockState.single.community_membership_subscriptions = { id: 'sub1' };
    const res = mkRes();
    await ctl.joinFree(req({ tier_id: 'tf' }), res);
    expect(res.statusCode).toBe(201);
    expect(mockRpc).toHaveBeenCalledWith('assign_membership_no', { p_host: 'h1', p_member: 'm1' });
    expect(mockRpc).toHaveBeenCalledWith('assign_membership_seat', { p_sub: 'sub1' });
  });

  test('an uncapped tier never counts seats', async () => {
    mockState.maybe.community_membership_tiers = [{ ...freeTier, max_members: null }];
    mockState.count.community_membership_subscriptions = 9999;
    const res = mkRes();
    await ctl.joinFree(req({ tier_id: 'tf' }), res);
    expect(res.statusCode).toBe(201);
  });

  test('a full paid tier refuses /subscribe before any Razorpay call', async () => {
    mockState.maybe.community_membership_tiers = [paidTier];
    mockState.count.community_membership_subscriptions = 50;
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 'tp' }), res);
    expect(res.statusCode).toBe(409);
    expect(res.body.full).toBe(true);
    expect(billing.startPaidSubscription).not.toHaveBeenCalled();
  });

  test('an upgrade into a full tier is refused too', async () => {
    mockState.maybe.community_membership_tiers = [paidTier];
    mockState.maybe.community_membership_subscriptions = [{
      id: 's1', tier_id: 't_low', razorpay_subscription_id: 'sub_old', current_period_end: new Date(Date.now() + 864e6).toISOString(),
      tier: { id: 't_low', type: 'paid', price_inr: 199 },
    }];
    mockState.count.community_membership_subscriptions = 50;
    const res = mkRes();
    await ctl.createPaidSubscription(req({ tier_id: 'tp' }), res);
    expect(res.statusCode).toBe(409);
    expect(require('../../../services/membershipPlanChange').startPlanChange).not.toHaveBeenCalled();
  });
});

describe('host tier fields', () => {
  beforeEach(() => { mockState.maybe.community_membership_programs = [{ id: 'prog1' }]; });

  test('addTier stores badge, cap and colourway', async () => {
    const res = mkRes();
    await ctl.addTier({ user: { id: 'h1' }, body: { name: 'Patron', type: 'paid', price_inr: 1499, badge: '  Limited  ', max_members: 50, pass_colourway: 'vip' } }, res);
    expect(res.statusCode).toBe(201);
    expect(mockWrites.find((w) => w.op === 'insert').row).toMatchObject({ badge: 'Limited', max_members: 50, pass_colourway: 'vip' });
  });

  test('addTier refuses an unknown colourway', async () => {
    const res = mkRes();
    await ctl.addTier({ user: { id: 'h1' }, body: { name: 'X', type: 'free', pass_colourway: 'chartreuse' } }, res);
    expect(res.statusCode).toBe(400);
  });

  test('addTier refuses a bad cap', async () => {
    const res = mkRes();
    await ctl.addTier({ user: { id: 'h1' }, body: { name: 'X', type: 'free', max_members: -3 } }, res);
    expect(res.statusCode).toBe(400);
  });

  test('updateTier cannot set the cap below current members', async () => {
    mockState.maybe.community_membership_tiers = [{ id: 'tp', type: 'paid', price_inr: 1499, program: { host_id: 'h1' } }];
    mockState.count.community_membership_subscriptions = 12;
    const res = mkRes();
    await ctl.updateTier({ user: { id: 'h1' }, params: { id: 'tp' }, body: { max_members: 10 } }, res);
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/12 members/);
  });

  test('updateTier clears a cap with null', async () => {
    mockState.maybe.community_membership_tiers = [{ id: 'tp', type: 'paid', price_inr: 1499, program: { host_id: 'h1' } }];
    const res = mkRes();
    await ctl.updateTier({ user: { id: 'h1' }, params: { id: 'tp' }, body: { max_members: null } }, res);
    expect(mockWrites.find((w) => w.op === 'update').row).toMatchObject({ max_members: null });
  });
});

describe('program pass family', () => {
  test('upsertProgram stores a valid family', async () => {
    const res = mkRes();
    await ctl.upsertProgram({ user: { id: 'h1' }, body: { name: 'Vault', pass_family: 'stamp' } }, res);
    expect(mockWrites.find((w) => w.op === 'upsert').row).toMatchObject({ pass_family: 'stamp' });
  });
  test('upsertProgram refuses an unknown family', async () => {
    const res = mkRes();
    await ctl.upsertProgram({ user: { id: 'h1' }, body: { name: 'Vault', pass_family: 'neon' } }, res);
    expect(res.statusCode).toBe(400);
  });
});
