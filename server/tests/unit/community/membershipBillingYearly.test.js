'use strict';
// Yearly billing on the Razorpay rail (v3.254): a yearly plan per tier at the yearly
// price, the cadence carried in notes so the webhook stores it, and a schema
// fallback so activation never fails before the column exists.

const mockCalls = [];
let mockExisting = null;
let mockErrs = [];            // queue of errors for successive writes
jest.mock('../../../config/supabase', () => {
  const chain = (table) => {
    const q = {
      _f: {},
      select: () => q, update: (patch) => { q._patch = patch; q._op = 'update'; return q; },
      insert: (row) => { q._row = row; q._op = 'insert'; return q; },
      eq: (k, v) => { q._f[k] = v; return q; }, in: () => q,
      maybeSingle: async () => ({ data: mockExisting, error: null }),
    };
    q.then = (res, rej) => {
      mockCalls.push({ table, op: q._op, patch: q._patch, row: q._row });
      const err = q._op === 'insert' || q._op === 'update' ? (mockErrs.shift() || null) : null;
      return Promise.resolve({ data: null, error: err }).then(res, rej);
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => chain(t) } };
});
const mockRzp = { plans: { create: jest.fn(async () => ({ id: 'plan_new' })) }, orders: { create: jest.fn(async (o) => ({ id: 'order_1', ...o })) } };
jest.mock('../../../services/razorpaySubscriptions', () => ({
  planStillExists: jest.fn(async () => true),
  createSubscription: jest.fn(async () => ({ id: 'sub_new' })),
  cancelSubscription: jest.fn(),
}));
jest.mock('../../../services/razorpayConfig', () => ({ getClient: async () => mockRzp }));
jest.mock('../../../services/membershipCharges', () => ({ recordSubscriptionCharge: jest.fn(), recordUpgradeCharge: jest.fn() }));
jest.mock('../../../services/community/membershipNotify', () => ({ newMember: jest.fn(), renewed: jest.fn() }));

const rail = require('../../../services/razorpaySubscriptions');
const billing = require('../../../services/membershipBillingService');

const tier = { id: 't1', name: 'Inner', price_inr: 599, price_inr_yearly: 5750, razorpay_plan_id_monthly: 'plan_m', razorpay_plan_id_annual: null };

beforeEach(() => { mockCalls.length = 0; mockExisting = null; mockErrs = []; jest.clearAllMocks(); });

describe('ensureTierPlan', () => {
  test('monthly reuses the cached monthly plan', async () => {
    expect(await billing.ensureTierPlan(tier, 'monthly')).toBe('plan_m');
    expect(mockRzp.plans.create).not.toHaveBeenCalled();
  });
  test('annual mints a yearly plan at the yearly price and caches it', async () => {
    expect(await billing.ensureTierPlan(tier, 'annual')).toBe('plan_new');
    expect(mockRzp.plans.create).toHaveBeenCalledWith(expect.objectContaining({
      period: 'yearly', interval: 1, item: expect.objectContaining({ amount: 575000 }),
    }));
    expect(mockCalls.find((c) => c.op === 'update').patch).toEqual({ razorpay_plan_id_annual: 'plan_new' });
  });
  test('annual without a yearly price throws', async () => {
    await expect(billing.ensureTierPlan({ ...tier, price_inr_yearly: null }, 'annual')).rejects.toThrow();
  });
});

describe('startPaidSubscription', () => {
  test('annual subscribes on the yearly plan with cadence in notes', async () => {
    await billing.startPaidSubscription({ tier, memberId: 'm1', hostId: 'h1', cadence: 'annual' });
    expect(rail.createSubscription).toHaveBeenCalledWith(expect.objectContaining({
      planId: 'plan_new', cadence: 'annual', notes: expect.objectContaining({ cadence: 'annual', tier_id: 't1' }),
    }));
  });
  test('the cookie choice rides in the notes, and only when there is one', async () => {
    await billing.startPaidSubscription({ tier, memberId: 'm1', hostId: 'h1', consent: 'a1m0' });
    expect(rail.createSubscription.mock.calls.at(-1)[0].notes.cc).toBe('a1m0');
    await billing.startPaidSubscription({ tier, memberId: 'm1', hostId: 'h1' });
    expect(rail.createSubscription.mock.calls.at(-1)[0].notes).not.toHaveProperty('cc');
  });

  test('no cadence stays monthly', async () => {
    await billing.startPaidSubscription({ tier, memberId: 'm1', hostId: 'h1' });
    expect(rail.createSubscription).toHaveBeenCalledWith(expect.objectContaining({ planId: 'plan_m', cadence: 'monthly' }));
  });
});

describe('activateFromSubscription stores the cadence', () => {
  const rzpSub = { id: 'sub_1', current_end: null, notes: { kind: 'membership', member_id: 'm1', host_id: 'h1', tier_id: 't1', cadence: 'annual' } };
  test('new row carries billing_cadence and a yearly period end', async () => {
    await billing.activateFromSubscription({ rzpSub });
    const ins = mockCalls.find((c) => c.op === 'insert');
    expect(ins.row.billing_cadence).toBe('annual');
    const days = (new Date(ins.row.current_period_end) - Date.now()) / 86400000;
    expect(Math.round(days)).toBe(365);
  });
  test('old notes without cadence activate as monthly', async () => {
    await billing.activateFromSubscription({ rzpSub: { ...rzpSub, notes: { ...rzpSub.notes, cadence: undefined } } });
    expect(mockCalls.find((c) => c.op === 'insert').row.billing_cadence).toBe('monthly');
  });
  test('missing billing_cadence column: retried without it, still activates', async () => {
    mockErrs = [{ message: "Could not find the 'billing_cadence' column of 'community_membership_subscriptions' in the schema cache" }];
    const r = await billing.activateFromSubscription({ rzpSub });
    expect(r.activated).toBe(true);
    const inserts = mockCalls.filter((c) => c.op === 'insert');
    expect(inserts).toHaveLength(2);
    expect(inserts[1].row).not.toHaveProperty('billing_cadence');
  });
});

describe('upgrade keeps the cadence', () => {
  test('order notes carry the cadence', async () => {
    await billing.createUpgradeOrder({ tier, current: { tier_id: 't0' }, memberId: 'm1', hostId: 'h1', quote: { dueNowInr: 5370, creditInr: 380 }, cadence: 'annual' });
    expect(mockRzp.orders.create.mock.calls[0][0].notes.cadence).toBe('annual');
  });
  test('applyUpgrade subscribes on the cadence the order was for', async () => {
    await billing.applyUpgrade({
      notes: { member_id: 'm1', host_id: 'h1', tier_id: 't1', cadence: 'annual', due_now_inr: 5370 },
      current: { id: 's1', current_period_end: null, razorpay_subscription_id: null }, tier,
    });
    expect(rail.createSubscription).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'annual', planId: 'plan_new' }));
  });
});
