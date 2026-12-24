/**
 * tests/unit/serializeProfile.test.js
 * serializeProfile projects the is_host capability (Phase 0) and the Supreme
 * kill-switch-bypass hint (bypasses_flags + safety_keys, v3.36) the client uses
 * to keep gated UI visible for Supreme holders.
 */
// authController loads config/supabase at require-time (throws without env) —
// mock it minimally so the module loads.
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {},
  signInWithPassword: jest.fn(),
  mintSessionForEmail: jest.fn(),
}));
// serializeProfile resolves the caller's plan to derive bypasses_flags.
jest.mock('../../services/planService', () => ({
  getPlan: jest.fn(),
  // The real resolver: `plan` in the payload is the EFFECTIVE plan (audit F6).
  resolveVendorPlan: jest.requireActual('../../services/planService').resolveVendorPlan,
}));

const planService = require('../../services/planService');
const { serializeProfile } = require('../../controllers/authController');
const { SAFETY_KEYS } = require('../../config/featureRegistry');

beforeEach(() => {
  jest.clearAllMocks();
  planService.getPlan.mockResolvedValue({ slug: 'starter', bypasses_kill_switches: false });
});

describe('serializeProfile', () => {
  test('projects is_host from the profile row', async () => {
    const out = await serializeProfile({ id: 'u1', role: 'host', is_host: true }, null);
    expect(out.is_host).toBe(true);
    expect(out.role).toBe('host'); // role still returned during shim phases
  });

  test('returns the visibility setting: listed by default, hidden and closed when set', async () => {
    expect(await serializeProfile({ id: 'u1' }, null)).toMatchObject({ is_indexable: true, page_closed: false });
    expect(await serializeProfile({ id: 'u1', is_indexable: false, page_closed: true }, null)).toMatchObject({ is_indexable: false, page_closed: true });
  });

  test('is_host defaults to false when absent', async () => {
    const out = await serializeProfile({ id: 'u2', role: 'guest' }, null);
    expect(out.is_host).toBe(false);
  });

  test('bypasses_flags is false for a normal plan; safety_keys is the denylist', async () => {
    const out = await serializeProfile({ id: 'u3', plan: 'creator' }, null);
    expect(out.bypasses_flags).toBe(false);
    expect(out.safety_keys).toEqual(SAFETY_KEYS);
  });

  test('bypasses_flags is true when the resolved plan bypasses kill-switches', async () => {
    planService.getPlan.mockResolvedValue({ slug: 'supreme', bypasses_kill_switches: true });
    const out = await serializeProfile({ id: 'u4', plan: 'supreme' }, null);
    expect(out.bypasses_flags).toBe(true);
  });

  test('bypasses_flags fails safe to false when the plan lookup throws', async () => {
    planService.getPlan.mockRejectedValue(new Error('db down'));
    const out = await serializeProfile({ id: 'u5', plan: 'supreme' }, null);
    expect(out.bypasses_flags).toBe(false);
  });

  // Audit F6: the client gates on `plan`, so it must be the plan the server
  // enforces. The raw row value stays available as billing_plan for the
  // billing screens (renewal price, "Renew Pro").
  test('expired Pro serializes as free, keeps billing_plan', async () => {
    const out = await serializeProfile({ id: 'h', plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z' }, null);
    expect(out.plan).toBe('free');
    expect(out.billing_plan).toBe('premium');
  });

  test('live gift / founding keep their slug', async () => {
    const gifted = await serializeProfile({ id: 'g', plan: 'premium', plan_expires_at: '2099-01-01T00:00:00Z' }, null);
    expect(gifted.plan).toBe('premium');
    expect(gifted.billing_plan).toBe('premium');
    const founding = await serializeProfile({ id: 'f', plan: 'premium_founding', plan_expires_at: '2099-01-01T00:00:00Z' }, null);
    expect(founding.plan).toBe('premium_founding');
    expect(founding.billing_plan).toBe('premium_founding');
  });

  test('no plan at all is free on both fields', async () => {
    const out = await serializeProfile({ id: 'n' }, null);
    expect(out.plan).toBe('free');
    expect(out.billing_plan).toBe('free');
  });
});
