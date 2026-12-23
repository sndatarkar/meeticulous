'use strict';
// M6 billing: activation is idempotent on razorpay_subscription_id, writes the
// membership subscription row, guards missing notes, and upgrades a free row on conflict.

const mockCalls = [];
let mockExisting = null;      // result of the select-by-subscription-id
let mockInsertErr = null;     // error returned by insert
let mockSubSeq = [];          // per-read results for the subscriptions table, before mockExisting
jest.mock('../../../config/supabase', () => {
  const chain = (table, op) => {
    const q = {
      _t: table, _op: op, _f: {},
      select: () => q, update: (patch) => { q._patch = patch; q._op = 'update'; return q; },
      insert: (row) => { q._row = row; q._op = 'insert'; return q; },
      eq: (k, v) => { q._f[k] = v; return q; },
      in: () => q,
      maybeSingle: async () => ({ data: table === 'community_membership_subscriptions' && mockSubSeq.length ? mockSubSeq.shift() : mockExisting, error: null }),
    };
    // insert() resolves (no .single here) via thenable
    q.then = (res, rej) => {
      mockCalls.push({ table, op: q._op, patch: q._patch, row: q._row, filter: q._f });
      const err = q._op === 'insert' ? mockInsertErr : null;
      return Promise.resolve({ data: null, error: err }).then(res, rej);
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => chain(t) } };
});
// Razorpay rail not exercised in these pure-activation tests.
jest.mock('../../../services/razorpaySubscriptions', () => ({
  planStillExists: jest.fn(), createSubscription: jest.fn(), cancelSubscription: jest.fn(),
}));
// Never send real notifications from tests.
jest.mock('../../../services/community/membershipNotify', () => ({
  newMember: jest.fn(), paymentFailed: jest.fn(), renewed: jest.fn(), newPost: jest.fn(), welcome: jest.fn(), confirmed: jest.fn(), planChanged: jest.fn(), cancelled: jest.fn(), ended: jest.fn(), renewalReminder: jest.fn() }));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: jest.fn() }));

const billing = require('../../../services/membershipBillingService');
const membershipNotify = require('../../../services/community/membershipNotify');

const sub = (over) => ({
  id: 'sub_1', current_end: 1893456000,
  notes: { kind: 'membership', member_id: 'm1', host_id: 'h1', tier_id: 't1' },
  ...over,
});

beforeEach(() => { mockCalls.length = 0; mockExisting = null; mockInsertErr = null; mockSubSeq = []; membershipNotify.newMember.mockClear(); });

describe('activateFromSubscription', () => {
  test('ignores a subscription without membership notes', async () => {
    const r = await billing.activateFromSubscription({ rzpSub: sub({ notes: { kind: 'plan', vendor_id: 'v' } }) });
    expect(r.activated).toBe(false);
    expect(mockCalls.some((c) => c.op === 'insert' || c.op === 'update')).toBe(false);
  });

  test('new subscription: inserts an active membership row', async () => {
    mockExisting = null;
    const r = await billing.activateFromSubscription({ rzpSub: sub() });
    expect(r.activated).toBe(true);
    const ins = mockCalls.find((c) => c.op === 'insert');
    expect(ins.row).toMatchObject({ member_id: 'm1', host_id: 'h1', tier_id: 't1', status: 'active', razorpay_subscription_id: 'sub_1' });
  });

  test('redelivered webhook: existing row is updated, not duplicated', async () => {
    mockExisting = { id: 'row1' };
    const r = await billing.activateFromSubscription({ rzpSub: sub() });
    expect(r.activated).toBe(true);
    expect(mockCalls.some((c) => c.op === 'insert')).toBe(false);
    const upd = mockCalls.find((c) => c.op === 'update');
    expect(upd.patch).toMatchObject({ status: 'active', tier_id: 't1' });
  });

  test('free->paid upgrade: insert conflict (23505) updates the current row to the paid tier', async () => {
    mockExisting = null;
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    const r = await billing.activateFromSubscription({ rzpSub: sub() });
    expect(r.activated).toBe(true);
    const upd = mockCalls.find((c) => c.op === 'update');
    expect(upd.patch).toMatchObject({ status: 'active', razorpay_subscription_id: 'sub_1', tier_id: 't1' });
    expect(membershipNotify.newMember).toHaveBeenCalledTimes(1);
  });

  // Razorpay sends 'activated' and 'charged' together; on 2026-12-16 (first live member)
  // both found no row, so the host was told "New member joined" twice.
  test('two webhooks at once: the one that loses the insert does not announce the member again', async () => {
    mockSubSeq = [null, { id: 'row1' }]; // no row at first; by the conflict, the other webhook wrote it
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    const r = await billing.activateFromSubscription({ rzpSub: sub() });
    expect(r.activated).toBe(true);
    expect(membershipNotify.newMember).not.toHaveBeenCalled();
  });
});

// A fully refunded charge ends the membership now (refund.processed webhook).
describe('cancelForRefund', () => {
  const { cancelSubscription } = require('../../../services/razorpaySubscriptions');
  const charge = { id: 'mc1', subscription_row_id: 'row1' };
  beforeEach(() => cancelSubscription.mockReset());

  test('active paid row: cancels at Razorpay immediately and marks the row canceled', async () => {
    mockExisting = { id: 'row1', razorpay_subscription_id: 'sub_1', status: 'active' };
    const r = await billing.cancelForRefund(charge);
    expect(r).toEqual({ canceled: true, subscriptionId: 'sub_1' });
    expect(cancelSubscription).toHaveBeenCalledWith('sub_1', false);
    const upd = mockCalls.find((c) => c.op === 'update');
    expect(upd).toMatchObject({ table: 'community_membership_subscriptions', patch: { status: 'canceled' }, filter: { id: 'row1' } });
  });

  test('redelivered webhook: row already canceled → no second cancel, no write', async () => {
    mockExisting = { id: 'row1', razorpay_subscription_id: 'sub_1', status: 'canceled' };
    const r = await billing.cancelForRefund(charge);
    expect(r.canceled).toBe(false);
    expect(cancelSubscription).not.toHaveBeenCalled();
    expect(mockCalls.some((c) => c.op === 'update')).toBe(false);
  });

  test('Razorpay cancel fails: throws and leaves the row untouched', async () => {
    mockExisting = { id: 'row1', razorpay_subscription_id: 'sub_1', status: 'past_due' };
    cancelSubscription.mockRejectedValueOnce(new Error('rzp down'));
    await expect(billing.cancelForRefund(charge)).rejects.toThrow(/cancel/);
    expect(mockCalls.some((c) => c.op === 'update')).toBe(false);
  });

  test('charge with no linked row: nothing to cancel', async () => {
    const r = await billing.cancelForRefund({ id: 'mc2', subscription_row_id: null });
    expect(r.canceled).toBe(false);
    expect(cancelSubscription).not.toHaveBeenCalled();
  });
});

describe('failed renewal -> recovery', () => {
  test('markPending sets past_due on that subscription (grace starts)', async () => {
    await billing.markPending(sub());
    const up = mockCalls.find((c) => c.op === 'update');
    expect(up.patch.status).toBe('past_due');
    expect(up.filter.razorpay_subscription_id).toBe('sub_1');
    expect(require('../../../services/community/membershipNotify').paymentFailed).toHaveBeenCalledWith(expect.objectContaining({ memberId: 'm1' }));
  });

  test('a later successful charge restores active and moves the period end forward', async () => {
    mockExisting = { id: 'row1' };
    await billing.activateFromSubscription({ rzpSub: sub({ current_end: 1893456000 }) });
    const up = mockCalls.find((c) => c.op === 'update');
    expect(up.patch).toMatchObject({ status: 'active', current_period_end: new Date(1893456000 * 1000).toISOString() });
  });
});

describe('endLapsedMembership (rejoin after a lapse)', () => {
  const rzp = require('../../../services/razorpaySubscriptions');
  const lapsed = { id: 'row_old', razorpay_subscription_id: 'sub_old' };

  test('cancels the old Razorpay subscription immediately, then closes the row', async () => {
    rzp.cancelSubscription.mockResolvedValueOnce({});
    await billing.endLapsedMembership(lapsed);
    expect(rzp.cancelSubscription).toHaveBeenCalledWith('sub_old', false);
    const up = mockCalls.find((c) => c.op === 'update');
    expect(up.patch.status).toBe('canceled');
    expect(up.filter.id).toBe('row_old');
  });

  test('cancel failure throws and leaves the row untouched', async () => {
    rzp.cancelSubscription.mockRejectedValueOnce(new Error('rzp down'));
    await expect(billing.endLapsedMembership(lapsed)).rejects.toThrow(/cancel/);
    expect(mockCalls.some((c) => c.op === 'update')).toBe(false);
  });
});
