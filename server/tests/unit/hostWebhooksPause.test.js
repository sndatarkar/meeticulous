'use strict';
// No network, no database: supabaseAdmin is the in-memory fake, postJson and the notifiers are mocks.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('../integration/fakeSupabase').makeFakeSupabase() }));
jest.mock('../../lib/webhookHttp', () => ({ postJson: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/planService', () => ({ resolveVendorPlan: jest.fn(), getPlan: jest.fn(), getLimit: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));

const crypto = require('crypto');
process.env.GOOGLE_TOKEN_KEY = crypto.randomBytes(32).toString('base64');
const { supabaseAdmin: db } = require('../../config/supabase');
const { postJson } = require('../../lib/webhookHttp');
const { isFeatureEnabled } = require('../../services/featureFlags');
const NotificationEngine = require('../../services/notificationEngine');
const { inAppNotify } = require('../../utils/inAppNotify');
const { encrypt } = require('../../utils/cryptoTokens');
const hw = require('../../services/hostWebhooks');

const NOW = new Date('2026-12-16T10:00:00.000Z');
const HOST = 'host-1';
const MIN = 60000;
const DAY = 24 * 60 * MIN;
const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();
const hook = () => db._rows('host_webhooks')[0];
const rows = () => db._rows('host_webhook_deliveries');

function seed({ failingSince = null, pendingRows = 1 } = {}) {
  db._reset({
    profiles: [{ id: HOST, name: 'Asha Rao', email: 'asha@example.com', username: 'asha' }],
    host_webhooks: [{
      id: 'wh-1', host_id: HOST, url: 'https://hooks.example.com/services/T0/SECRET-PATH', secret_enc: encrypt('whsec_one'),
      events: ['booking.confirmed'], status: 'active', failing_since: failingSince,
    }],
    host_webhook_deliveries: Array.from({ length: pendingRows }, (_, i) => ({
      id: `d${i + 1}`, webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: `k${i + 1}`, status: 'pending',
      attempts: 0, next_attempt_at: NOW.toISOString(), payload: { id: `evt_d${i + 1}` }, created_at: NOW.toISOString(),
    })),
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  postJson.mockReset().mockResolvedValue({ ok: false, statusCode: 500, error: 'http_error' });
  isFeatureEnabled.mockReset().mockResolvedValue(true);
  NotificationEngine.send.mockReset().mockResolvedValue({});
  inAppNotify.mockReset();
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('pausing after 3 days without success', () => {
  test('at 3 days and 1 minute: paused, pending rows failed, one email and one bell', async () => {
    seed({ failingSince: ago(3 * DAY + MIN), pendingRows: 2 });
    rows().push({ id: 'old', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'old', status: 'delivered', attempts: 1, created_at: NOW.toISOString() });
    expect(await hw.attemptDelivery('d1')).toBe('retry');
    expect(hook()).toMatchObject({ status: 'paused', updated_at: NOW.toISOString() });
    expect(rows().filter((r) => r.id !== 'old').map((r) => r.status)).toEqual(['failed', 'failed']);
    expect(rows().find((r) => r.id === 'old').status).toBe('delivered');
    expect(NotificationEngine.send).toHaveBeenCalledTimes(1);
    expect(inAppNotify).toHaveBeenCalledTimes(1);
  });

  test('email and bell carry the host name only, never the URL path', async () => {
    seed({ failingSince: ago(3 * DAY + MIN) });
    await hw.attemptDelivery('d1');
    const { event, data } = NotificationEngine.send.mock.calls[0][0];
    expect(event).toBe('HOST_WEBHOOK_PAUSED');
    expect(data).toMatchObject({ email: 'asha@example.com', name: 'Asha Rao', recipientUserId: HOST });
    expect(data.emailData).toMatchObject({ first_name: 'Asha', webhook_host: 'hooks.example.com' });
    const bell = inAppNotify.mock.calls[0][0];
    expect(bell).toMatchObject({ userId: HOST, role: 'host', type: 'HOST_WEBHOOK_PAUSED', link: '/dashboard/settings/integrations' });
    expect(bell.dedupeKey).toContain('wh-1');
    expect(JSON.stringify([data, bell])).not.toMatch(/SECRET-PATH|services\/T0/);
  });

  test('a later pause of the same webhook gets a different bell key', async () => {
    seed({ failingSince: ago(3 * DAY + MIN) });
    await hw.attemptDelivery('d1');
    jest.setSystemTime(new Date(NOW.getTime() + DAY));
    Object.assign(hook(), { status: 'active', failing_since: ago(4 * DAY) }); // resumed, failing again
    rows()[0].status = 'pending'; rows()[0].next_attempt_at = new Date(Date.now()).toISOString();
    await hw.attemptDelivery('d1');
    const keys = inAppNotify.mock.calls.map(([a]) => a.dedupeKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  test('two failures at once still send one email', async () => {
    seed({ failingSince: ago(3 * DAY + MIN), pendingRows: 2 });
    await Promise.all([hw.attemptDelivery('d1'), hw.attemptDelivery('d2')]);
    expect(hook().status).toBe('paused');
    expect(NotificationEngine.send).toHaveBeenCalledTimes(1);
    expect(inAppNotify).toHaveBeenCalledTimes(1);
  });

  test('at 2 days 23 hours it stays active and nobody is told', async () => {
    seed({ failingSince: ago(2 * DAY + 23 * 60 * MIN) });
    await hw.attemptDelivery('d1');
    expect(hook().status).toBe('active');
    expect(rows()[0].status).toBe('pending');
    expect(NotificationEngine.send).not.toHaveBeenCalled();
    expect(inAppNotify).not.toHaveBeenCalled();
  });

  test('the first failure starts the clock and does not pause', async () => {
    seed();
    await hw.attemptDelivery('d1');
    expect(hook()).toMatchObject({ status: 'active', failing_since: NOW.toISOString() });
  });

  test('a success never pauses, even with an old failing_since', async () => {
    seed({ failingSince: ago(5 * DAY) });
    postJson.mockResolvedValue({ ok: true, statusCode: 200, error: null });
    await hw.attemptDelivery('d1');
    expect(hook()).toMatchObject({ status: 'active', failing_since: null });
  });

  test('a notification that throws does not undo the pause or reject', async () => {
    seed({ failingSince: ago(3 * DAY + MIN) });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    NotificationEngine.send.mockRejectedValue(new Error('smtp down'));
    inAppNotify.mockImplementation(() => { throw new Error('bell down'); });
    await expect(hw.attemptDelivery('d1')).resolves.toBe('retry');
    expect(hook().status).toBe('paused');
  });

  test('a host with no email still gets the bell', async () => {
    seed({ failingSince: ago(3 * DAY + MIN) });
    db._rows('profiles')[0].email = null;
    await hw.attemptDelivery('d1');
    expect(NotificationEngine.send).not.toHaveBeenCalled();
    expect(inAppNotify).toHaveBeenCalledTimes(1);
  });
});

describe('pruneDeliveries', () => {
  test('deletes rows older than 30 days, keeps newer ones, returns the count', async () => {
    seed({ pendingRows: 0 });
    const row = (id, age) => ({ id, webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: id, status: 'delivered', payload: {}, created_at: ago(age) });
    rows().push(row('old', 31 * DAY), row('recent', 29 * DAY));
    expect(await hw.pruneDeliveries()).toBe(1);
    expect(rows().map((r) => r.id)).toEqual(['recent']);
  });

  test('runs with the flag off: the rows hold guest details', async () => {
    seed({ pendingRows: 0 });
    isFeatureEnabled.mockResolvedValue(false);
    rows().push({ id: 'old', webhook_id: 'wh-1', host_id: HOST, event: 'x', event_key: 'old', status: 'failed', payload: {}, created_at: ago(40 * DAY) });
    expect(await hw.pruneDeliveries()).toBe(1);
  });

  test('throws when the delete fails, so the job is recorded as failed', async () => {
    const real = db.from.bind(db);
    jest.spyOn(db, 'from').mockImplementation((t) => {
      const b = real(t);
      if (t === 'host_webhook_deliveries') b.delete = () => ({ lt: () => ({ select: async () => ({ data: null, error: { code: 'XX000' } }) }) });
      return b;
    });
    await expect(hw.pruneDeliveries()).rejects.toBeTruthy();
  });
});

describe('processDue with the flag off', () => {
  test('makes no delivery query', async () => {
    seed();
    isFeatureEnabled.mockResolvedValue(false);
    const spy = jest.spyOn(db, 'from');
    expect(await hw.processDue()).toEqual({ sent: 0, failed: 0 });
    expect(spy.mock.calls.map(([t]) => t)).not.toContain('host_webhook_deliveries');
    expect(isFeatureEnabled).toHaveBeenCalledWith('host_webhooks');
    expect(postJson).not.toHaveBeenCalled();
  });
});

describe('HOST_WEBHOOK_PAUSED email', () => {
  const { renderEmail } = require('../../services/email/communicationEngine');
  const { settings, user, data: fixtures } = require('../../services/email/emailFixtures');
  const tpl = require('../../config/emailTemplates').find((t) => t.event_key === 'HOST_WEBHOOK_PAUSED');
  const render = (data) => renderEmail(tpl, { data: { ...fixtures, ...data }, user, settings });

  test('says what happened, that bookings are safe, and links to the integrations settings', () => {
    const out = render({ first_name: 'Asha', webhook_host: 'hooks.example.com' });
    const html = out.html;
    expect(html).toContain('hooks.example.com');
    expect(html).toMatch(/3 days/);
    expect(html).toMatch(/bookings are not affected/i);
    expect(html).toContain('Open settings');
    expect(html).toContain('/dashboard/settings/integrations');
    expect(html).not.toMatch(/\{\{|\}\}/);
  });

  test('without a host name it still reads properly', () => {
    expect(render({ first_name: 'Asha', webhook_host: '' }).html).toContain('Your webhook address');
  });
});
