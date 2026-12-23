'use strict';
// A paid membership whose renewal failed keeps access for MEMBERSHIP_GRACE_DAYS past
// current_period_end, then stops granting it. Decided at read time (no sweep job).

let mockSubs = [];
jest.mock('../../../config/supabase', () => {
  const q = () => {
    const b = {
      select: () => b, eq: () => b, in: () => b, order: () => b,
      then: (res, rej) => Promise.resolve({ data: mockSubs, error: null }).then(res, rej),
    };
    return b;
  };
  return { supabaseAdmin: { from: (t) => (t === 'community_membership_tiers'
    ? { select: () => ({ in: () => Promise.resolve({ data: [premium], error: null }) }) }
    : q()) } };
});

const premium = { id: 'tx', name: 'Premium', type: 'paid', price_inr: 999 };
const { hasAccessNow, maxTierRank, tierRank, MEMBERSHIP_GRACE_DAYS } =
  require('../../../services/community/entitlement');
const store = require('../../../services/community/store');
const { supabaseAdmin } = require('../../../config/supabase');

const DAY = 24 * 3600 * 1000;
const iso = (offsetDays) => new Date(Date.now() + offsetDays * DAY).toISOString();
const paidSub = (periodEndOffsetDays, status = 'active') =>
  ({ host_id: 'host1', status, current_period_end: iso(periodEndOffsetDays), tier: { type: 'paid', price_inr: 999 } });
const gated = () => ({ id: 'g1', audience: 'tier', audience_tier_id: 'tx', body: 'SECRET', media: [], author: { id: 'host1' } });

beforeEach(() => { mockSubs = []; });

describe('hasAccessNow', () => {
  test('grace is 3 days', () => expect(MEMBERSHIP_GRACE_DAYS).toBe(3));
  test('period not yet ended → access', () => expect(hasAccessNow(paidSub(10))).toBe(true));
  test('period ended, inside grace → access', () => expect(hasAccessNow(paidSub(-2))).toBe(true));
  test('period ended, past grace → no access', () => expect(hasAccessNow(paidSub(-4))).toBe(false));
  test('no grace for someone who cancelled: nothing is being retried', () => {
    expect(hasAccessNow({ ...paidSub(-0.1), cancel_at_period_end: true })).toBe(false);
    expect(hasAccessNow({ ...paidSub(1), cancel_at_period_end: true })).toBe(true);
  });
  test('free row (no period end) never lapses', () => expect(hasAccessNow({ current_period_end: null })).toBe(true));
  test('unparseable date fails closed', () => expect(hasAccessNow({ current_period_end: 'nope' })).toBe(false));
  test('idempotent: same row, same answer on re-check', () => {
    const r = paidSub(-4, 'past_due');
    expect([hasAccessNow(r), hasAccessNow(r)]).toEqual([false, false]);
  });
});

describe('the feed gate honours the grace window', () => {
  test('renewal failed, still inside grace → full post', async () => {
    mockSubs = [paidSub(-1, 'past_due')];
    const [p] = await store.gateItems([gated()], 'viewer');
    expect(p.body).toBe('SECRET');
  });

  test('renewal failed, past grace with no new charge → teaser', async () => {
    mockSubs = [paidSub(-5, 'active')]; // e.g. subscription.pending never arrived
    const [p] = await store.gateItems([gated()], 'viewer');
    expect(p.locked).toBe(true);
    expect(p.body).toBe('');
  });

  test('halted (past_due) past grace → teaser', async () => {
    mockSubs = [paidSub(-10, 'past_due')];
    const [p] = await store.gateItems([gated()], 'viewer');
    expect(p.locked).toBe(true);
  });

  test('renewal charged (period moved forward) → access restored', async () => {
    mockSubs = [paidSub(30, 'active')];
    const [p] = await store.gateItems([gated()], 'viewer');
    expect(p.body).toBe('SECRET');
  });

  test('free tier member keeps free-subscriber posts', async () => {
    mockSubs = [{ host_id: 'host1', status: 'active', current_period_end: null, tier: { type: 'free', price_inr: 0 } }];
    const [p] = await store.gateItems([{ ...gated(), audience: 'free_subscribers', audience_tier_id: null }], 'viewer');
    expect(p.body).toBe('SECRET');
  });
});

describe('maxTierRank', () => {
  test('ignores a lapsed paid row', async () => {
    mockSubs = [paidSub(-5)];
    expect(await maxTierRank(supabaseAdmin, { hostId: 'host1', viewerId: 'v' })).toBe(0);
  });
  test('counts a row inside grace', async () => {
    mockSubs = [paidSub(-1, 'past_due')];
    expect(await maxTierRank(supabaseAdmin, { hostId: 'host1', viewerId: 'v' })).toBe(tierRank(premium));
  });
});
