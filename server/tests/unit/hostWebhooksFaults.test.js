'use strict';
// Our own faults must not count against a host's webhook. No network, no database.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('../integration/fakeSupabase').makeFakeSupabase() }));
jest.mock('../../lib/webhookHttp', () => ({ postJson: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/planService', () => ({ resolveVendorPlan: jest.fn(), getPlan: jest.fn(), getLimit: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const crypto = require('crypto');
process.env.GOOGLE_TOKEN_KEY = crypto.randomBytes(32).toString('base64');
const { supabaseAdmin: db } = require('../../config/supabase');
const { postJson } = require('../../lib/webhookHttp');
const { isFeatureEnabled } = require('../../services/featureFlags');
const NotificationEngine = require('../../services/notificationEngine');
const { inAppNotify } = require('../../utils/inAppNotify');
const { adminAlert } = require('../../utils/adminAlert');
const { encrypt } = require('../../utils/cryptoTokens');
const hw = require('../../services/hostWebhooks');

const NOW = new Date('2026-12-16T10:00:00.000Z');
const HOST = 'host-1';
const HOUR = 3600000;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();
const hook = () => db._rows('host_webhooks')[0];
const rows = () => db._rows('host_webhook_deliveries');

function seed({ secret = encrypt('whsec_one'), failingSince = null, delivery = {} } = {}) {
  db._reset({
    profiles: [{ id: HOST, name: 'Asha Rao', email: 'asha@example.com', username: 'asha' }],
    host_webhooks: [{ id: 'wh-1', host_id: HOST, url: 'https://hooks.example.com/SECRET-PATH', secret_enc: secret, events: ['booking.confirmed'], status: 'active', failing_since: failingSince }],
    host_webhook_deliveries: [{
      id: 'd1', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k1', status: 'pending',
      attempts: 0, next_attempt_at: NOW.toISOString(), payload: { id: 'evt_d1' }, created_at: NOW.toISOString(), ...delivery,
    }],
  });
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  postJson.mockReset().mockResolvedValue({ ok: false, statusCode: 500, error: 'http_error' });
  isFeatureEnabled.mockReset().mockResolvedValue(true);
  NotificationEngine.send.mockReset().mockResolvedValue({});
  inAppNotify.mockReset();
  adminAlert.mockReset().mockResolvedValue({ sent: true });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

describe('1. an unreadable secret is our fault', () => {
  const BAD = 'enc:v1:AAAA:AAAA:AAAA';
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));

  test('counts as an attempt and retries, but starts no clock and never pauses', async () => {
    seed({ secret: BAD, failingSince: ago(5 * DAY) });
    expect(await hw.attemptDelivery('d1')).toBe('retry');
    expect(postJson).not.toHaveBeenCalled();
    expect(rows()[0]).toMatchObject({ status: 'pending', attempts: 1, last_error: 'secret_unavailable' });
    expect(hook()).toMatchObject({ status: 'active', failing_since: ago(5 * DAY) });
    expect(NotificationEngine.send).not.toHaveBeenCalled();
  });

  test('its last attempt does not pause either', async () => {
    seed({ secret: BAD, failingSince: ago(5 * DAY), delivery: { attempts: 5 } });
    expect(await hw.attemptDelivery('d1')).toBe('failed');
    expect(hook()).toMatchObject({ status: 'active', failing_since: ago(5 * DAY) });
  });

  test('a fresh webhook gets no failing_since either', async () => {
    seed({ secret: BAD });
    await hw.attemptDelivery('d1');
    expect(hook().failing_since).toBeNull();
  });

  test('alerts an admin once a day in total, with no URL or secret', async () => {
    seed({ secret: BAD });
    await hw.attemptDelivery('d1');
    expect(adminAlert).toHaveBeenCalledTimes(1);
    const arg = adminAlert.mock.calls[0][0];
    expect(arg).toMatchObject({ key: 'webhook_secret_unavailable', cooldownMs: 24 * 60 * 60 * 1000 });
    expect(JSON.stringify(arg)).not.toMatch(/SECRET-PATH|hooks\.example\.com|whsec_|enc:v1/);
  });

  test('an alert that rejects does not break the attempt', async () => {
    seed({ secret: BAD });
    adminAlert.mockRejectedValue(new Error('smtp down'));
    await expect(hw.attemptDelivery('d1')).resolves.toBe('retry');
  });

  test('a normal failure raises no alert', async () => {
    seed();
    await hw.attemptDelivery('d1');
    expect(adminAlert).not.toHaveBeenCalled();
    expect(hook().failing_since).toBe(NOW.toISOString());
  });
});

describe('3. a late failure from the old URL', () => {
  test('does not start the failing clock of the new URL', async () => {
    seed();
    postJson.mockImplementation(async () => {
      hook().url = 'https://new.example.com/x'; // the host saved a new address while this send was in flight
      return { ok: false, statusCode: 500, error: 'http_error' };
    });
    await hw.attemptDelivery('d1');
    expect(hook().failing_since).toBeNull();
  });
});

describe('2. pausing keeps the reason a row failed', () => {
  test('a pending row with a last_error keeps it; a clean one gets webhook_paused', async () => {
    seed({ failingSince: ago(3 * DAY + 60000), delivery: { attempts: 5 } });
    rows().push({ id: 'd2', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k2', status: 'pending', attempts: 2, last_error: 'timeout', next_attempt_at: ago(-HOUR), payload: {}, created_at: NOW.toISOString() });
    await hw.attemptDelivery('d1');
    expect(hook().status).toBe('paused');
    const byId = Object.fromEntries(rows().map((r) => [r.id, r]));
    expect(byId.d2).toMatchObject({ status: 'failed', last_error: 'timeout' });
    expect(byId.d1).toMatchObject({ status: 'failed', last_error: 'http_error' }); // its own failure was recorded first
  });

  test('a clean pending row is marked webhook_paused', async () => {
    seed({ failingSince: ago(3 * DAY + 60000), delivery: { attempts: 5 } });
    rows().push({ id: 'd2', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k2', status: 'pending', attempts: 0, last_error: null, next_attempt_at: ago(-HOUR), payload: {}, created_at: NOW.toISOString() });
    await hw.attemptDelivery('d1');
    expect(rows().find((r) => r.id === 'd2')).toMatchObject({ status: 'failed', last_error: 'webhook_paused' });
  });

  test('a row reaching a paused webhook keeps an existing last_error', async () => {
    seed({ delivery: { attempts: 1, last_error: 'timeout', next_attempt_at: ago(1000) } });
    hook().status = 'paused';
    await hw.attemptDelivery('d1');
    expect(rows()[0]).toMatchObject({ status: 'failed', last_error: 'timeout' });
  });
});

describe('3. paused notice copy', () => {
  test('email and bell say what happened and that missed bookings are not sent later', async () => {
    seed({ failingSince: ago(3 * DAY + 60000), delivery: { attempts: 5 } });
    await hw.attemptDelivery('d1');
    const bell = inAppNotify.mock.calls[0][0].body;
    expect(bell).toMatch(/has not accepted our booking updates for 3 days/);
    expect(bell).toMatch(/will not be sent later/);
    expect(bell).not.toMatch(/accepting bookings/);
    const src = require('fs').readFileSync(require.resolve('../../config/emailTemplates'), 'utf8');
    const block = src.slice(src.indexOf("event_key: 'HOST_WEBHOOK_PAUSED'"), src.indexOf("event_key: 'BADGE_UNLOCKED'"));
    expect(block).toMatch(/has not accepted our booking updates for 3 days/);
    expect(block).toMatch(/will not be sent later/);
    expect(block).not.toMatch(/accepting bookings/);
  });
});

describe('4. old pending rows expire instead of going out late', () => {
  test('a row older than 48 hours is failed as expired, not sent, and costs the webhook nothing', async () => {
    seed({ delivery: { created_at: ago(49 * HOUR) } });
    expect(await hw.attemptDelivery('d1')).toBe('skipped');
    expect(postJson).not.toHaveBeenCalled();
    expect(rows()[0]).toMatchObject({ status: 'failed', last_error: 'expired', attempts: 0 });
    expect(hook()).toMatchObject({ status: 'active', failing_since: null });
  });

  test('a row 47 hours old still goes out', async () => {
    seed({ delivery: { created_at: ago(47 * HOUR) } });
    postJson.mockResolvedValue({ ok: true, statusCode: 200, error: null });
    expect(await hw.attemptDelivery('d1')).toBe('delivered');
  });
});
