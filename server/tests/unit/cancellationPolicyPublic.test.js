/**
 * tests/unit/cancellationPolicyPublic.test.js
 *
 * Audit B / F15: the public service payload (checkout) must show the policy the
 * booking will actually snapshot — resolveCancellationPolicy — not whatever tiers
 * the service row stores. While pro_cancellation_policy is OFF that is DEFAULT_TIERS.
 */
let mockFlagOn = false;
let mockPlan = 'premium';
const STRICT = { preset: 'strict', tiers: [{ hours: 48, pct: 1 }, { hours: 24, pct: 0.5 }, { hours: 0, pct: 0 }] };
const mockRows = {
  profiles: { id: 'h1', username: 'jane', plan: 'premium', plan_expires_at: '2099-01-01T00:00:00Z' },
  services: { id: 's1', host_id: 'h1', slug: 'call', price: 500, cancellation_policy: STRICT },
  availability: null,
};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const b = { select: () => b, eq: () => b, single: async () => ({ data: mockRows[table] ? { ...mockRows[table] } : null }) };
      return b;
    },
  },
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async (k) => k === 'pro_cancellation_policy' && mockFlagOn) }));
jest.mock('../../services/paidMode', () => ({ feeOnlyForHost: jest.fn(async () => false) }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn(async () => ({ platformFee: 10, gstRate: 18 })) }));
jest.mock('../../services/planService', () => ({
  showsBranding: jest.fn(() => false),
  resolveVendorPlan: jest.fn((p) => (p && 'plan_expires_at' in p ? mockPlan : 'free')),
  isFreeSlug: jest.fn((s) => s === 'free'),
}));

const { getServiceBySlug } = require('../../controllers/hostController');
const { DEFAULT_TIERS } = require('../../lib/cancellationPolicy');

const call = async () => {
  const r = { status: jest.fn(() => r), json: jest.fn(() => r) };
  await getServiceBySlug({ params: { username: 'jane', slug: 'call' } }, r);
  return r.json.mock.calls[0][0];
};

test('flag OFF → public payload shows the default tiers even when the row stores strict', async () => {
  mockFlagOn = false; mockPlan = 'premium';
  const out = await call();
  expect(out.service.cancellation_policy.tiers).toEqual(DEFAULT_TIERS);
});

test('flag ON + Pro host → the stored tiers show', async () => {
  mockFlagOn = true; mockPlan = 'premium';
  const out = await call();
  expect(out.service.cancellation_policy.tiers).toEqual(STRICT.tiers);
});

test('flag ON + host lapsed to Starter → default tiers (the booking would use them)', async () => {
  mockFlagOn = true; mockPlan = 'free';
  const out = await call();
  expect(out.service.cancellation_policy.tiers).toEqual(DEFAULT_TIERS);
});

test('plan_expires_at is still never sent to the client', async () => {
  mockFlagOn = false;
  const out = await call();
  expect(out.host).not.toHaveProperty('plan_expires_at');
});
