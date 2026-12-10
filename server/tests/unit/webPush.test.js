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
    expect(r).toEqual({ sent: 2, platforms: ['unknown'] });
    expect(mockSent[0].payload).toEqual({ title: 'New booking', body: 'Priya', url: '/dashboard/bookings', tag: 'BOOKING_NEW', image: null, actions: [], icon: null, badge: 3 });
    expect(mockSent[0].opts.urgency).toBe('high'); // booking alerts wake the phone
    expect(mockSent[0].sub).toEqual({ endpoint: 'https://push.example/a', keys: { p256dh: 'p', auth: 'a' } });
  });

  test('410 Gone deletes the device', async () => {
    mockSendImpl = () => Promise.reject(Object.assign(new Error('gone'), { statusCode: 410 }));
    expect(await push.sendToUser('u1', { title: 'x' })).toEqual({ sent: 0, platforms: [] });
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

describe('image + buttons', () => {
  test('payload carries a valid image and up to 2 buttons with safe links', async () => {
    await push.sendToUser('u1', {
      title: 'Offer', image: 'https://meeticulous.com/og-image.png',
      actions: [{ title: 'Claim offer', link: '/pricing' }, { title: 'Not now', link: 'https://evil.example' }, { title: 'Third', link: '/x' }],
    });
    const p = mockSent[0].payload;
    expect(p.image).toBe('https://meeticulous.com/og-image.png');
    expect(p.actions).toEqual([
      { action: 'a0', title: 'Claim offer', url: '/pricing' },
      { action: 'a1', title: 'Not now', url: '/' },
    ]);
  });

  test.each([
    ['https://meeticulous.com/a.png', true],
    ['https://cdn.meeticulous.com/a.png', true],
    ['https://abcd1234.supabase.co/storage/v1/object/public/images/push/a.png', true],
    ['http://meeticulous.com/a.png', false],
    ['https://evilmeeticulous.com/a.png', false],
    ['https://meeticulous.com.evil.example/a.png', false],
    ['https://tracker.example/pixel.png', false],
    ['javascript:alert(1)', false],
    [null, false],
  ])('safeImage(%s) allowed=%s', (url, ok) => expect(push.safeImage(url) !== null).toBe(ok));

  test('buttons: blank titles dropped, long titles cut to 24', () => {
    expect(push.safeActions([{ title: '  ' }, { title: 'A very very long button label here', link: '/a' }]))
      .toEqual([{ action: 'a0', title: 'A very very long button ', url: '/a' }]);
    expect(push.safeActions('nope')).toEqual([]);
  });
});

describe('marketing tracking', () => {
  test('track adds a signed id, drops urgency to normal, keeps a safe thumbnail', async () => {
    await push.sendToUser('u1', { title: 'Offer', track: 'rcpt-1', icon: 'https://meeticulous.com/t.png' });
    const { payload, opts } = mockSent[0];
    expect(payload.trk.r).toBe('rcpt-1');
    expect(push.verifyTrackToken('rcpt-1', payload.trk.t)).toBe(true);
    expect(payload.icon).toBe('https://meeticulous.com/t.png');
    expect(opts.urgency).toBe('normal');
  });

  test('token is bound to its id and to the secret', () => {
    const t = push.trackToken('rcpt-1');
    expect(push.verifyTrackToken('rcpt-2', t)).toBe(false);
    expect(push.verifyTrackToken('rcpt-1', t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A'))).toBe(false);
    expect(push.verifyTrackToken('rcpt-1', undefined)).toBe(false);
  });

  test('optout entry becomes the "Turn off offers" button with no page', () => {
    expect(push.safeActions([{ title: 'Book', link: '/pricing' }, { title: 'Turn off offers', optout: true }]))
      .toEqual([{ action: 'a0', title: 'Book', url: '/pricing' }, { action: 'optout', title: 'Turn off offers' }]);
  });
});

describe('broadcast parseArgs', () => {
  const { parseArgs } = require('../../scripts/sendPushBroadcast');
  test('repeatable --action "Label|/path", plus --image and --to', () => {
    expect(parseArgs(['--title', 'T', '--action', 'View|/dashboard', '--action', 'Later|/', '--image', 'https://meeticulous.com/i.png', '--to', 'u1', '--send']))
      .toMatchObject({ title: 'T', send: true, to: 'u1', image: 'https://meeticulous.com/i.png', actions: [{ title: 'View', link: '/dashboard' }, { title: 'Later', link: '/' }] });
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
