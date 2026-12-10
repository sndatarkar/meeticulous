// campaignService.launch refuses a push campaign whose current content was never test-sent.
let mockCampaign;
jest.mock('../../config/supabase', () => {
  const q = { select: () => q, eq: () => q, update: () => q, single: () => Promise.resolve({ data: mockCampaign, error: null }) };
  return { supabaseAdmin: { from: () => q } };
});
jest.mock('../../services/segmentService', () => ({ resolve: async () => [], resolveRefs: async () => [] }));
jest.mock('../../services/push/webPush', () => ({ sendToUser: jest.fn(), safeLink: (l) => l }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));
const { launch } = require('../../services/campaignService');
const { contentHash } = require('../../services/push/pushCampaign');

const base = { id: 'c1', channel: 'push', status: 'draft', push_title: 'Hi', push_body: 'Body', push_link: '/', push_actions: [] };

test('untested push → test_required', async () => {
  mockCampaign = { ...base };
  expect(await launch('c1')).toEqual({ error: 'test_required' });
});

test('tested, then edited → test_required again', async () => {
  mockCampaign = { ...base, design_json: { push_tested: contentHash(base) }, push_title: 'Edited' };
  expect(await launch('c1')).toEqual({ error: 'test_required' });
});

test('tested content passes the gate', async () => {
  mockCampaign = { ...base, design_json: { push_tested: contentHash(base) } };
  expect(await launch('c1')).not.toEqual({ error: 'test_required' });
});
