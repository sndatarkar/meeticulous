// host_webhooks ships OFF and must stay off when its row is missing or unreadable.
const inserted = [];
const mockFrom = jest.fn(() => ({
  select: () => Promise.resolve({ data: [], error: null }),
  insert: (rows) => { inserted.push(...rows); return Promise.resolve({ error: null }); },
  update: () => ({ eq: () => Promise.resolve({ error: null }) }),
}));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));
jest.mock('../../services/auditService', () => ({ audit: jest.fn() }));

const { syncRegistry } = require('../../controllers/featureFlagController');
const { isFeatureEnabled } = require('../../services/featureFlags');

test('host_webhooks is seeded OFF', async () => {
  await syncRegistry();
  expect(inserted.find((r) => r.key === 'host_webhooks').enabled).toBe(false);
});
test('host_webhooks stays off when its row is missing', async () => {
  expect(await isFeatureEnabled('host_webhooks')).toBe(false);
});
