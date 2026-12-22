'use strict';

// Tests for Supreme team rollout:
//   1) planService.waivesPlatformFee
//   2) paidMode.feeOnlyForHost (Supreme exempt from fee-only mode)
//   3) guestPrice.withGuestPrices (₹0 booking_fee for Supreme)
//   4) aiController.generateAiListing (Supreme bypasses MAX_REGENERATIONS_PER_SESSION)
//   5) membershipController.addTier / getMyMembership (Supreme gets 4 tiers: 3 paid + 1 free)

let mockState = {};

jest.mock('../../config/supabase', () => {
  const builder = (table) => {
    const q = {
      _table: table,
      select: (cols, opts) => {
        q._cols = cols;
        q._head = !!(opts && opts.head);
        return q;
      },
      eq: (col, val) => {
        if (col === 'kind') q._kind = val;
        return q;
      },
      gte: () => q,
      order: () => q,
      limit: () => q,
      insert: (row) => {
        q._inserted = row;
        mockState.lastInsert = { table, row };
        return q;
      },
      update: () => q,
      delete: () => q,
      maybeSingle: async () => {
        if (table === 'profiles') return { data: mockState.profile ?? null, error: null };
        if (table === 'community_membership_programs') return { data: mockState.program ?? null, error: null };
        if (table === 'ai_listing_generations') return { data: mockState.ownedSession ?? null, error: null };
        return { data: null, error: null };
      },
      single: async () => {
        if (table === 'community_membership_tiers') return { data: mockState.insertedTier ?? { id: 't-new' }, error: null };
        if (table === 'ai_listing_generations') return { data: { id: 'usage-1' }, error: null };
        return { data: null, error: null };
      },
      then: (resolve) => {
        if (q._head && table === 'ai_listing_generations') {
          const count = q._kind === 'generate' ? (mockState.ownedSession ? 1 : 0) : (mockState.regenCount ?? 0);
          return resolve({ count, error: null });
        }
        if (table === 'subscription_plans') {
          return resolve({ data: mockState.plans ?? [], error: null });
        }
        if (table === 'community_membership_tiers') {
          return resolve({ data: mockState.existingTiers ?? [], error: null });
        }
        return resolve({ data: [], error: null });
      },
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => builder(t) } };
});

jest.mock('../../services/platformConfig', () => ({
  getConfig: jest.fn(async () => ({ platformFee: 10, gstRate: 0.18, feeOnlyMode: true })),
}));

jest.mock('../../services/ai/anthropicClient', () => ({
  isConfigured: jest.fn(() => true),
  MODELS: { listing: 'claude-sonnet-5' },
}));

jest.mock('../../services/ai/generateListing', () => ({
  generateListing: jest.fn(async () => ({
    fields: { title: 'Test', description: 'Desc' },
    model: 'sonnet',
  })),
}));

const planService = require('../../services/planService');
const paidMode = require('../../services/paidMode');
const { withGuestPrices } = require('../../services/guestPrice');
const aiController = require('../../controllers/aiController');
const membershipController = require('../../controllers/membershipController');

const mkRes = () => {
  const res = { statusCode: 200 };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

beforeEach(() => {
  mockState = {};
  planService.clearCache();
  paidMode.clearCache();
});

describe('planService.waivesPlatformFee', () => {
  test('waives fee for supreme, not for free or pro', () => {
    expect(planService.waivesPlatformFee('supreme')).toBe(true);
    expect(planService.waivesPlatformFee({ slug: 'supreme' })).toBe(true);
    expect(planService.waivesPlatformFee('free')).toBe(false);
    expect(planService.waivesPlatformFee('premium')).toBe(false);
    expect(planService.waivesPlatformFee(null)).toBe(false);
  });
});

describe('paidMode.feeOnlyForHost', () => {
  test('Supreme host is exempt from global fee_only_mode even without paid_enabled', async () => {
    mockState.profile = { paid_enabled: false, plan: 'supreme', plan_expires_at: null };
    expect(await paidMode.feeOnlyForHost('host-sup')).toBe(false);
  });

  test('Pro host without paid_enabled remains in fee_only_mode', async () => {
    mockState.profile = { paid_enabled: false, plan: 'premium', plan_expires_at: null };
    expect(await paidMode.feeOnlyForHost('host-pro')).toBe(true);
  });
});

describe('guestPrice.withGuestPrices', () => {
  test('Supreme host services carry ₹0 booking_fee on paid and ₹0 services', async () => {
    mockState.profile = { paid_enabled: false, plan: 'supreme', plan_expires_at: null };
    mockState.plans = [
      { slug: 'supreme', commission_percentage: 0, limits: { membership_tiers: 4 } },
    ];
    const out = await withGuestPrices(
      [{ id: 's1', price: 1000 }, { id: 's2', price: 0 }],
      'service',
      'host-sup',
    );
    expect(out[0]).toMatchObject({ guest_total: 1000, booking_fee: 0, host_earnings: 1000 });
    expect(out[1]).toMatchObject({ guest_total: 0, booking_fee: 0, host_earnings: 0 });
  });
});

describe('aiController regenerate cap', () => {
  const OWNED_UUID = '11111111-1111-4111-8111-111111111111';

  test('Supreme bypasses MAX_REGENERATIONS_PER_SESSION (8)', async () => {
    mockState.ownedSession = true;
    mockState.regenCount = 20;
    mockState.plans = [{ slug: 'supreme', limits: { ai_generations: -1 } }];
    const res = mkRes();
    await aiController.generateAiListing(
      { user: { id: 'host-sup' }, vendorPlan: 'supreme', body: { title: 'Coaching', session_id: OWNED_UUID } },
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body.fields).toEqual({ title: 'Test', description: 'Desc' });
    expect(res.body.session_id).toBe(OWNED_UUID);
  });

  test('Pro is still capped at MAX_REGENERATIONS_PER_SESSION (8)', async () => {
    mockState.ownedSession = true;
    mockState.regenCount = 8;
    const res = mkRes();
    await aiController.generateAiListing(
      { user: { id: 'host-pro' }, vendorPlan: 'premium', body: { title: 'Coaching', session_id: OWNED_UUID } },
      res,
    );
    expect(res.statusCode).toBe(429);
    expect(res.body.message).toMatch(/regeneration limit/i);
  });
});

describe('membershipController 4-tier Supreme limit', () => {
  test('getMyMembership returns max_tiers=4 and max_paid_tiers=3 for Supreme', async () => {
    mockState.profile = { plan: 'supreme', plan_expires_at: null };
    mockState.program = { id: 'p1', tiers: [] };
    const res = mkRes();
    await membershipController.getMyMembership({ user: { id: 'host-sup' } }, res);
    expect(res.body).toMatchObject({ max_tiers: 4, max_paid_tiers: 3 });
  });

  test('Supreme can add a 3rd paid tier and a 4th (free) tier', async () => {
    mockState.profile = { plan: 'supreme', plan_expires_at: null };
    mockState.program = { id: 'p1' };
    mockState.existingTiers = [{ type: 'paid' }, { type: 'paid' }];
    const resPaid = mkRes();
    await membershipController.addTier(
      { user: { id: 'host-sup' }, body: { name: 'Gold', type: 'paid', price_inr: 499 } },
      resPaid,
    );
    expect(resPaid.statusCode).toBe(201);

    mockState.existingTiers = [{ type: 'paid' }, { type: 'paid' }, { type: 'paid' }];
    const resFree = mkRes();
    await membershipController.addTier(
      { user: { id: 'host-sup' }, body: { name: 'Community', type: 'free' } },
      resFree,
    );
    expect(resFree.statusCode).toBe(201);
  });

  test('Supreme is capped at 4 total tiers and 3 paid tiers', async () => {
    mockState.profile = { plan: 'supreme', plan_expires_at: null };
    mockState.program = { id: 'p1' };

    mockState.existingTiers = [{ type: 'paid' }, { type: 'paid' }, { type: 'paid' }];
    const res4thPaid = mkRes();
    await membershipController.addTier(
      { user: { id: 'host-sup' }, body: { name: 'Platinum', type: 'paid', price_inr: 999 } },
      res4thPaid,
    );
    expect(res4thPaid.statusCode).toBe(400);
    expect(res4thPaid.body.message).toMatch(/at most 3 paid tiers/);

    mockState.existingTiers = [{ type: 'free' }, { type: 'paid' }, { type: 'paid' }, { type: 'paid' }];
    const res5th = mkRes();
    await membershipController.addTier(
      { user: { id: 'host-sup' }, body: { name: 'Extra', type: 'free' } },
      res5th,
    );
    expect(res5th.statusCode).toBe(400);
    expect(res5th.body.message).toMatch(/at most 4 tiers/);
  });
});
