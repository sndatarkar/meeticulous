// Admin side of marketing push (slice 3): super-only guard, mandatory test send,
// and launch refusing untested content.
let mockCampaign;
const mockUpdates = [];
let mockProfile = { id: 'u-admin' };
jest.mock('../../config/supabase', () => {
  const make = (table) => {
    const q = {
      select: () => q, eq: () => q, limit: () => q, order: () => q,
      update: (v) => { mockUpdates.push({ table, v }); return q; },
      maybeSingle: () => Promise.resolve({ data: table === 'profiles' ? mockProfile : mockCampaign, error: null }),
      single: () => Promise.resolve({ data: mockCampaign, error: null }),
      then: (res) => res({ data: null, error: null }),
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => make(t) }, supabase: {} };
});
const mockSend = jest.fn();
jest.mock('../../services/push/webPush', () => ({
  sendToUser: (...a) => mockSend(...a), safeLink: (l) => l,
}));
jest.mock('../../services/auditService', () => ({ audit: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));

const ctrl = require('../../controllers/campaignAdminController');
const pushCampaign = require('../../services/push/pushCampaign');
const mkRes = () => { const r = {}; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; return r; };
const SUPER = { email: 'founder@x.com', permissions: ['*'] };
const MARKETER = { email: 'm@x.com', permissions: ['campaigns.manage'] };

beforeEach(() => {
  mockUpdates.length = 0; mockSend.mockReset(); mockProfile = { id: 'u-admin' };
  mockCampaign = { id: 'c1', channel: 'push', status: 'draft', push_title: 'Hi', push_body: 'Body', push_link: '/pricing', push_actions: [] };
});

test('a non-super admin cannot create, edit or test a push campaign', async () => {
  let res = mkRes(); await ctrl.createCampaign({ admin: MARKETER, body: { name: 'x', channel: 'push' } }, res);
  expect(res.code).toBe(403);
  res = mkRes(); await ctrl.updateCampaign({ admin: MARKETER, params: { id: 'c1' }, body: { push_title: 'y' } }, res);
  expect(res.code).toBe(403);
  res = mkRes(); await ctrl.testPush({ admin: MARKETER, params: { id: 'c1' }, body: {} }, res);
  expect(res.code).toBe(403);
  expect(mockSend).not.toHaveBeenCalled();
});

test('test send goes to the admin\'s own account and stamps the content', async () => {
  mockSend.mockResolvedValue({ sent: 1, platforms: ['android'] });
  const res = mkRes(); await ctrl.testPush({ admin: SUPER, params: { id: 'c1' }, body: {} }, res);
  expect(res.body).toMatchObject({ ok: true, to: 'founder@x.com', devices: 1 });
  const [uid, msg] = mockSend.mock.calls[0];
  expect(uid).toBe('u-admin');
  expect(msg.track).toBeUndefined(); // tests never count in stats
  expect(msg.actions.at(-1)).toMatchObject({ optout: true });
  const stamp = mockUpdates.find((u) => u.table === 'email_campaigns').v.design_json;
  expect(stamp.push_tested).toBe(pushCampaign.contentHash(mockCampaign));
});

test('test send with no device says so and does not unlock launch', async () => {
  mockSend.mockResolvedValue({ sent: 0, reason: 'no_devices' });
  const res = mkRes(); await ctrl.testPush({ admin: SUPER, params: { id: 'c1' }, body: {} }, res);
  expect(res.code).toBe(400);
  expect(res.body.message).toMatch(/no device/);
  expect(mockUpdates).toEqual([]);
});

test('edits to a push campaign cannot forge the test stamp', async () => {
  const res = mkRes();
  await ctrl.updateCampaign({ admin: SUPER, params: { id: 'c1' }, body: { push_title: 'New', design_json: { push_tested: 'forged' } } }, res);
  const upd = mockUpdates.find((u) => u.table === 'email_campaigns').v;
  expect(upd.push_title).toBe('New');
  expect(upd).not.toHaveProperty('design_json');
});

test('content hash changes with any visible field', () => {
  const h = pushCampaign.contentHash(mockCampaign);
  expect(pushCampaign.contentHash({ ...mockCampaign })).toBe(h);
  for (const k of ['push_title', 'push_body', 'push_image', 'push_icon', 'push_link']) {
    expect(pushCampaign.contentHash({ ...mockCampaign, [k]: 'changed' })).not.toBe(h);
  }
  expect(pushCampaign.contentHash({ ...mockCampaign, push_actions: [{ title: 'A', link: '/a' }] })).not.toBe(h);
});
