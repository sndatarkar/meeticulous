'use strict';
// Billing side of the member pass (v3.255): a paid activation gets a member
// number + seat, an upgrade re-seats on the new tier, and a paid cancel marks
// the pass "cancels at period end" (access continues until then).

const mockCalls = [];
let mockMaybe = [];
const mockRpc = jest.fn(async () => ({ data: 1, error: null }));
jest.mock('../../../config/supabase', () => {
  const chain = (table) => {
    const q = { _f: {} };
    q.select = () => q; q.eq = (k, v) => { q._f[k] = v; return q; }; q.in = () => q;
    q.update = (patch) => { q._patch = patch; q._op = 'update'; return q; };
    q.insert = (row) => { q._row = row; q._op = 'insert'; return q; };
    q.maybeSingle = async () => ({ data: mockMaybe.shift() ?? null, error: null });
    q.then = (res, rej) => {
      mockCalls.push({ table, op: q._op, patch: q._patch, row: q._row, filter: q._f });
      return Promise.resolve({ data: null, error: null }).then(res, rej);
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => chain(t), rpc: (...a) => mockRpc(...a) } };
});
jest.mock('../../../services/razorpaySubscriptions', () => ({
  planStillExists: jest.fn(async () => true),
  createSubscription: jest.fn(async () => ({ id: 'sub_new' })),
  cancelSubscription: jest.fn(async () => ({})),
}));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: async () => ({}) }));
jest.mock('../../../services/membershipCharges', () => ({ recordSubscriptionCharge: jest.fn(), recordUpgradeCharge: jest.fn() }));
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), renewed: jest.fn() }));

const rail = require('../../../services/razorpaySubscriptions');
const billing = require('../../../services/membershipBillingService');

beforeEach(() => { mockCalls.length = 0; mockMaybe = []; jest.clearAllMocks(); });

const rzpSub = { id: 'sub_1', current_end: 1893456000, notes: { kind: 'membership', member_id: 'm1', host_id: 'h1', tier_id: 't1' } };

test('a first paid activation assigns a member number and a seat', async () => {
  mockMaybe = [null, { id: 'row9' }]; // no existing row; then the row id lookup
  await billing.activateFromSubscription({ rzpSub });
  expect(mockRpc).toHaveBeenCalledWith('assign_membership_no', { p_host: 'h1', p_member: 'm1' });
  expect(mockRpc).toHaveBeenCalledWith('assign_membership_seat', { p_sub: 'row9' });
});

test('a renewal re-runs the (idempotent) assignment on the existing row', async () => {
  mockMaybe = [{ id: 'row3' }];
  await billing.activateFromSubscription({ rzpSub });
  expect(mockRpc).toHaveBeenCalledWith('assign_membership_seat', { p_sub: 'row3' });
});

test('an upgrade re-seats the membership row on the new tier', async () => {
  await billing.applyUpgrade({
    notes: { member_id: 'm1', host_id: 'h1', tier_id: 't2', due_now_inr: 100 },
    current: { id: 's1', current_period_end: null, razorpay_subscription_id: null },
    tier: { id: 't2', name: 'Patron', price_inr: 1499, razorpay_plan_id_monthly: 'plan_m' },
  });
  expect(mockRpc).toHaveBeenCalledWith('assign_membership_seat', { p_sub: 's1' });
});

test('a paid cancel marks cancel_at_period_end and keeps access', async () => {
  mockMaybe = [{ id: 's1', razorpay_subscription_id: 'sub_1' }];
  const r = await billing.cancelForMember({ memberId: 'm1', hostId: 'h1' });
  expect(r.canceled).toBe(true);
  expect(rail.cancelSubscription).toHaveBeenCalledWith('sub_1', true);
  const upd = mockCalls.find((c) => c.op === 'update');
  expect(upd.patch).toMatchObject({ cancel_at_period_end: true });
  expect(upd.patch.status).toBeUndefined();
});
