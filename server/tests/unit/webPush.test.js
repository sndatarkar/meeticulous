// webPush — gating, payload, dead-device pruning. pushController.parseSubscription
// — the trust-boundary validation of what the browser posts.

let mockSubs;          // rows returned for push_subscriptions select
let mockFlag;          // web_push flag value
let mockDeleted;       // ids deleted
let mockUpdated;       // { id, patch } updates
let mockSendImpl;      // (sub, payload) => Promise
const mockSent = [];

jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: (sub, payload, opts) => { mockSent.push({ sub, payload: JSON.parse(payload), opts }); return mockSendImpl(sub); },
}));

jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => mockFlag }));

jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      if (table === 'in_app_notifications') {
        const c = { select: () => c, eq: () => c, is: () => Promise.resolve({ count: 3 }) };
        return c;
      }
      return {
        select: () => ({ eq: () => Promise.resolve({ data: mockSubs, error: null }) }),
        delete: () => ({ eq: (_c, id) => { mockDeleted.push(id); return Promise.resolve({}); } }),
        update: (patch) => ({ eq: (_c, id) => { mockUpdated.push({ id, patch }); return Promise.resolve({}); } }),
      };
    },
  },
}));

const push = require('../../services/push/webPush');
const { parseSubscription } = require('../../controllers/pushController');

const sub = (id, failure_count = 0) => ({ id, endpoint: `https://push.example/${id}`, p256dh: 'p', auth: 'a', failure_count });

beforeEach(() => {
  process.env.VAPID_PUBLIC_KEY = 'pub';
  process.env.VAPID_PRIVATE_KEY = 'priv';
  push._reset();
  mockFlag = true;
  mockSubs = [sub('a')];
  mockDeleted = [];
  mockUpdated = [];
  mockSent.length = 0;
  mockSendImpl = () => Promise.resolve({ statusCode: 201 });
});

describe('sendToUser gating', () => {
  test('flag off → sends nothing', async () => {
    mockFlag = false;
    expect(await push.sendToUser('u1', { title: 'Hi' })).toEqual({ sent: 0, reason: 'flag_off' });
    expect(mockSent).toHaveLength(0);
  });

  test('no VAPID env → sends nothing', async () => {
    delete process.env.VAPID_PRIVATE_KEY;
    push._reset();
    expect((await push.sendToUser('u1', { title: 'Hi' })).reason).toBe('no_vapid');
  });

  test('no devices → no send', async () => {
    mockSubs = [];
    expect((await push.sendToUser('u1', { title: 'Hi' })).reason).toBe('no_devices');
  });
});

describe('sendToUser delivery', () => {
  test('sends to every device with title, body, safe url and unread badge', async () => {
    mockSubs = [sub('a'), sub('b')];
    const r = await push.sendToUser('u1', { title: 'New booking', body: 'Priya', link: '/dashboard/bookings', tag: 'BOOKING_NEW' });
    expect(r).toEqual({ sent: 2 });
    expect(mockSent[0].payload).toEqual({ title: 'New booking', body: 'Priya', url: '/dashboard/bookings', tag: 'BOOKING_NEW', badge: 3 });
    expect(mockSent[0].sub).toEqual({ endpoint: 'https://push.example/a', keys: { p256dh: 'p', auth: 'a' } });
  });

  test('410 Gone deletes the device', async () => {
    mockSendImpl = () => Promise.reject(Object.assign(new Error('gone'), { statusCode: 410 }));
    expect(await push.sendToUser('u1', { title: 'x' })).toEqual({ sent: 0 });
    expect(mockDeleted).toEqual(['a']);
  });

  test('other failure counts up, and the 5th in a row deletes', async () => {
    mockSendImpl = () => Promise.reject(Object.assign(new Error('boom'), { statusCode: 500 }));
    await push.sendToUser('u1', { title: 'x' });
    expect(mockUpdated[0].patch.failure_count).toBe(1);
    expect(mockDeleted).toEqual([]);

    mockSubs = [sub('a', push.MAX_FAILURES - 1)];
    await push.sendToUser('u1', { title: 'x' });
    expect(mockDeleted).toEqual(['a']);
  });

  test('a success after failures resets the count', async () => {
    mockSubs = [sub('a', 2)];
    await push.sendToUser('u1', { title: 'x' });
    expect(mockUpdated).toEqual([{ id: 'a', patch: { failure_count: 0 } }]);
  });

  test('never rejects', async () => {
    mockSubs = null; // simulate a broken read shape
    await expect(push.sendToUser('u1', { title: 'x' })).resolves.toBeDefined();
  });
});

describe('safeLink', () => {
  test.each([
    ['/dashboard/bookings', '/dashboard/bookings'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    [null, '/'],
  ])('%s → %s', (input, out) => expect(push.safeLink(input)).toBe(out));
});

describe('parseSubscription', () => {
  const good = { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } }, platform: 'android' };

  test('accepts a browser subscription', () => {
    expect(parseSubscription(good)).toEqual({ endpoint: 'https://fcm.googleapis.com/x', p256dh: 'k', auth: 'a', platform: 'android' });
  });

  test('rejects non-https endpoints and missing keys', () => {
    expect(parseSubscription({ subscription: { ...good.subscription, endpoint: 'http://x' } })).toBeNull();
    expect(parseSubscription({ subscription: { endpoint: good.subscription.endpoint, keys: {} } })).toBeNull();
    expect(parseSubscription({})).toBeNull();
  });

  test('unknown platform → null, not an error', () => {
    expect(parseSubscription({ ...good, platform: 'toaster' }).platform).toBeNull();
  });
});
