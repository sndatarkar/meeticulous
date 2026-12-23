// Stalled-host reminders: they reach hosts by email (most have no phone), stay true
// for the host they go to, and never repeat every 30 minutes.
let mockDb;
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (table) => {
      const filters = [];
      let limit = null;
      const q = {
        select: () => q,
        eq: (k, v) => { filters.push((r) => r[k] === v); return q; },
        in: (k, vs) => { filters.push((r) => vs.includes(r[k])); return q; },
        not: (k) => { filters.push((r) => r[k] != null); return q; },
        gte: (k, v) => { filters.push((r) => r[k] >= v); return q; },
        order: () => q,
        limit: (n) => { limit = n; return q; },
        rows: () => (mockDb[table] || []).filter((r) => filters.every((f) => f(r))).slice(0, limit ?? undefined),
        result: (data) => (mockDb.fail === table ? { data: null, error: { message: 'down' } } : { data, error: null }),
        single: async () => q.result(q.rows()[0] || null),
        maybeSingle: async () => q.result(q.rows()[0] || null),
        then: (ok, bad) => Promise.resolve(q.result(q.rows())).then(ok, bad),
      };
      return q;
    },
  },
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));
// Like the real engine: with no WhatsApp provider the log row carries the EMAIL address.
jest.mock('../../services/notificationEngine', () => ({
  send: jest.fn(async ({ event, data }) => {
    mockDb.notification_logs.push({ event_key: event, destination: data.email || data.phone, status: 'sent', created_at: new Date().toISOString() });
    return {};
  }),
}));

const engine = require('../../services/notificationEngine');
const { runActivationNudges } = require('../../services/activationNudges');

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const host = (over = {}) => ({
  host_id: 'h1', name: 'Asha Rao', email: 'asha@example.com', phone: '', first_shared_at: null,
  signed_up_at: ago(10), stage: '2_onboarded', gmv: 0, is_internal: false, ...over,
});
const sent = () => engine.send.mock.calls.map(([a]) => a.event);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-23T06:30:00Z'), doNotFake: ['nextTick', 'setImmediate'] }); // 12:00 IST
  engine.send.mockClear();
  mockDb = {
    host_activation: [host()], profiles: [{ id: 'h1', username: 'asha' }],
    services: [], kyc_submissions: [], notification_logs: [],
  };
});
afterEach(() => jest.useRealTimers());

test('a host without a phone gets the reminder by email', async () => {
  await runActivationNudges();
  expect(sent()).toEqual(['HOST_ADD_SERVICE_NUDGE']);
  expect(engine.send.mock.calls[0][0].data.email).toBe('asha@example.com');
});

test('the next run does not send it again, with or without a phone', async () => {
  await runActivationNudges();
  await runActivationNudges();
  mockDb.host_activation = [host({ phone: '+919876543210' })];
  await runActivationNudges();
  expect(engine.send).toHaveBeenCalledTimes(1);
});

test('at most two of the same reminder, 14 days apart', async () => {
  mockDb.notification_logs = [{ event_key: 'HOST_ADD_SERVICE_NUDGE', destination: 'asha@example.com', status: 'sent', created_at: ago(15) }];
  await runActivationNudges();
  expect(engine.send).toHaveBeenCalledTimes(1);
  mockDb.notification_logs.forEach((l, i) => { l.created_at = ago(40 - 15 * i); }); // two sends, both long ago
  await runActivationNudges();
  expect(engine.send).toHaveBeenCalledTimes(1);
});

test('"your page is empty" never goes to a host with a live service', async () => {
  mockDb.services = [{ host_id: 'h1', is_active: true }];
  await runActivationNudges();
  expect(engine.send).not.toHaveBeenCalled();
});

test('"your payout is waiting" needs real earnings and unfinished KYC', async () => {
  mockDb.host_activation = [host({ stage: '5_paid', gmv: 0 })];
  await runActivationNudges();
  mockDb.host_activation = [host({ stage: '5_paid', gmv: '900.00' })];
  mockDb.kyc_submissions = [{ user_id: 'h1', status: 'approved' }];
  await runActivationNudges();
  expect(engine.send).not.toHaveBeenCalled();
  mockDb.kyc_submissions = [{ user_id: 'h1', status: 'pending' }];
  await runActivationNudges();
  expect(sent()).toEqual(['HOST_PAYOUT_WAITING_NUDGE']);
  expect(engine.send.mock.calls[0][0].data.emailData.link).toMatch(/\/dashboard\/kyc$/);
});

test('nobody is reminded within a day of signing up, and never without an address', async () => {
  mockDb.host_activation = [host({ signed_up_at: ago(0.5) }), host({ host_id: 'h2', email: null })];
  await runActivationNudges();
  expect(engine.send).not.toHaveBeenCalled();
});

test.each(['notification_logs', 'services'])('when %s cannot be read, nothing is sent', async (table) => {
  mockDb.fail = table;
  await runActivationNudges();
  expect(engine.send).not.toHaveBeenCalled();
});
