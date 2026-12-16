'use strict';
// The secret_unavailable alert goes through the REAL adminAlert; only its email sender is mocked.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('../integration/fakeSupabase').makeFakeSupabase() }));
jest.mock('../../lib/webhookHttp', () => ({ postJson: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/planService', () => ({ resolveVendorPlan: jest.fn(), getPlan: jest.fn(), getLimit: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/sendEmail', () => jest.fn().mockResolvedValue(undefined));
jest.mock('../../utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), warn: jest.fn() } }));

const crypto = require('crypto');
process.env.GOOGLE_TOKEN_KEY = crypto.randomBytes(32).toString('base64');
process.env.ADMIN_ALERT_EMAIL = 'ops@example.com';
const { supabaseAdmin: db } = require('../../config/supabase');
const sendEmail = require('../../utils/sendEmail');
const { adminAlert } = require('../../utils/adminAlert');
const hw = require('../../services/hostWebhooks');

const NOW = new Date('2026-12-16T10:00:00.000Z');
const MIN = 60000;
const HOUR = 60 * MIN;
const BAD = 'enc:v1:AAAA:AAAA:AAAA';

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  adminAlert._resetThrottle();
  sendEmail.mockClear();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const wh = (id, host) => ({ id, host_id: host, url: `https://${id}.example.com/SECRET-PATH`, secret_enc: BAD, events: ['booking.confirmed'], status: 'active', failing_since: null });
  const d = (id, hook) => ({ id, webhook_id: hook, host_id: hook === 'wh-1' ? 'host-1' : 'host-2', event: 'booking.confirmed', event_key: id, status: 'pending', attempts: 0, next_attempt_at: NOW.toISOString(), payload: { id: `evt_${id}` }, created_at: NOW.toISOString() });
  db._reset({ host_webhooks: [wh('wh-1', 'host-1'), wh('wh-2', 'host-2')], host_webhook_deliveries: [d('d1', 'wh-1'), d('d2', 'wh-2'), d('d3', 'wh-1')] });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test('one email a day in total, across webhooks and across the 15-minute throttle', async () => {
  await hw.attemptDelivery('d1');
  jest.setSystemTime(new Date(NOW.getTime() + 20 * MIN));
  await hw.attemptDelivery('d2'); // a different webhook, 20 minutes later
  jest.setSystemTime(new Date(NOW.getTime() + 2 * HOUR));
  db._rows('host_webhook_deliveries').find((r) => r.id === 'd3').next_attempt_at = new Date(0).toISOString();
  await hw.attemptDelivery('d3'); // the first webhook again, hours later
  expect(sendEmail).toHaveBeenCalledTimes(1);
  const mail = sendEmail.mock.calls[0][0];
  expect(mail.text).toMatch(/wh-1/);
  expect(mail.text).toMatch(/host-1/);
  expect(mail.text).toMatch(/other webhooks may be affected/i);
  expect(JSON.stringify(mail)).not.toMatch(/SECRET-PATH|example\.com\/|whsec_|enc:v1/);
});

test('a further attempt after 24 hours sends a second email', async () => {
  await hw.attemptDelivery('d1');
  jest.setSystemTime(new Date(NOW.getTime() + 24 * HOUR + MIN));
  db._rows('host_webhook_deliveries').find((r) => r.id === 'd2').next_attempt_at = new Date(0).toISOString();
  await hw.attemptDelivery('d2');
  expect(sendEmail).toHaveBeenCalledTimes(2);
});
