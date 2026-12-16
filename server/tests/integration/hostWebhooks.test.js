'use strict';
// The host webhook API. No network, no database: supabaseAdmin is the in-memory fake, postJson a jest.fn.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('./fakeSupabase').makeFakeSupabase() }));
jest.mock('../../lib/webhookHttp', () => ({ ...jest.requireActual('../../lib/webhookHttp'), postJson: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/planService', () => {
  const limits = {}; // plan slug -> limits, set per test
  return {
    _limits: limits,
    resolveVendorPlan: (p) => (p && p.plan) || 'free',
    getPlan: async (slug) => ({ name: slug, limits: limits[slug] || {} }),
    getLimit: async (slug, key) => { const v = (limits[slug] || {})[key]; return typeof v === 'number' ? v : 0; },
  };
});
jest.mock('../../middleware/authMiddleware', () => ({
  ...jest.requireActual('../../middleware/authMiddleware'),
  // The test's stand-in for login: x-user names the caller, no header = signed out.
  protect: (req, res, next) => {
    const id = req.get('x-user');
    if (!id) return res.status(401).json({ message: 'Not authorized, no token' });
    req.user = { id, is_host: true };
    next();
  },
}));

const crypto = require('crypto');
process.env.GOOGLE_TOKEN_KEY = crypto.randomBytes(32).toString('base64');
delete process.env.OPEN_ACCESS_UNTIL; // limiters are skipped during an open-access window: the 429 test must not depend on it
delete process.env.LOAD_TEST_MODE;
const request = require('supertest');
const express = require('express');
const { supabaseAdmin: db } = require('../../config/supabase');
const { postJson } = require('../../lib/webhookHttp');
const { isFeatureEnabled } = require('../../services/featureFlags');
const planService = require('../../services/planService');
const { encrypt, decrypt } = require('../../utils/cryptoTokens');
const { sign } = require('../../services/hostWebhooks');

const app = express();
app.use(express.json());
app.use('/api/host-webhooks', require('../../routes/hostWebhookRoutes'));

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const W1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'; // A's
const WB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; // B's
const url = (n) => `https://hooks.example.com/h${n}`;
const hooks = () => db._rows('host_webhooks');
const as = (id) => ({ 'x-user': id });
const api = (method, path, host = A) => request(app)[method](`/api/host-webhooks${path}`).set(as(host));

function seed(extra = {}) {
  db._reset({
    profiles: [{ id: A, plan: 'pro' }, { id: B, plan: 'pro' }],
    availability: [{ host_id: A, timezone: 'Asia/Kolkata' }],
    bookings: [{ id: 'bk1', host_id: A, guest_name: 'Real Guest', guest_email: 'real@guest.com', guest_phone: '+919999999999' }],
    host_webhooks: [
      { id: W1, host_id: A, url: url(1), secret_enc: encrypt('whsec_a'), events: ['booking.confirmed'], status: 'paused', failing_since: '2026-12-01T00:00:00.000Z', created_at: '2026-12-01T00:00:00.000Z' },
      { id: WB, host_id: B, url: 'https://other.example.com/b', secret_enc: encrypt('whsec_b'), events: ['booking.cancelled'], status: 'active', failing_since: null, created_at: '2026-12-01T00:00:00.000Z' },
    ],
    host_webhook_deliveries: [],
    ...extra,
  });
}
const delivery = (i, over = {}) => ({
  id: `d${i}`, webhook_id: W1, host_id: A, event: 'booking.confirmed', event_key: `k${i}`, status: 'delivered', attempts: 1,
  last_error: null, payload: { data: { guest: { name: `Guest ${i}`, email: 'g@x.com', phone: '+910000000001' } } },
  created_at: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(), ...over,
});

beforeEach(() => {
  postJson.mockReset().mockResolvedValue({ ok: true, statusCode: 200, error: null });
  isFeatureEnabled.mockReset().mockResolvedValue(true);
  Object.keys(planService._limits).forEach((k) => delete planService._limits[k]);
  planService._limits.pro = { webhooks: 3 };
  jest.spyOn(console, 'error').mockImplementation(() => {});
  seed();
});
afterEach(() => jest.restoreAllMocks());

describe('gates', () => {
  test('signed out is 401 on every route', async () => {
    for (const [m, p] of [['get', ''], ['post', ''], ['patch', `/${W1}`], ['delete', `/${W1}`], ['post', `/${W1}/secret`], ['post', `/${W1}/test`]]) {
      expect((await request(app)[m](`/api/host-webhooks${p}`)).status).toBe(401);
    }
  });

  test('flag off is 503', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    const res = await api('get', '');
    expect(res.status).toBe(503);
    expect(res.body.feature_disabled).toBe('host_webhooks');
  });

  test('a plan without webhooks: 403 upgrade_required on POST, PATCH and test; GET and DELETE still work', async () => {
    planService._limits.pro = { webhooks: 0 };
    const body = { url: url(9), events: ['booking.confirmed'] };
    for (const r of [api('post', '').send(body), api('patch', `/${W1}`).send({ status: 'active' }), api('post', `/${W1}/secret`), api('post', `/${W1}/test`)]) {
      const res = await r;
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ upgrade_required: true, current_plan: 'pro', limit: 0 });
      expect(res.body.message).toBeTruthy();
    }
    expect(postJson).not.toHaveBeenCalled();
    expect(decrypt(hooks()[0].secret_enc)).toBe('whsec_a'); // the secret was not rotated
    const list = await api('get', '');
    expect(list.status).toBe(200);
    expect(list.body.limit).toBe(0);
    expect((await api('delete', `/${W1}`)).status).toBe(204);
  });

  test('a database error is a plain 500 with no raw text', async () => {
    const real = db.from.bind(db);
    jest.spyOn(db, 'from').mockImplementation((t) => (t === 'host_webhooks'
      ? { select: () => ({ eq: () => ({ order: async () => ({ data: null, error: { code: 'XX', message: 'relation "host_webhooks" boom' } }) }) }) }
      : real(t)));
    const res = await api('get', '');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/relation|boom|host_webhooks/);
  });
});

describe('GET /', () => {
  test('lists only my webhooks and my newest 20 deliveries, with the guest name only, and no secret', async () => {
    for (let i = 1; i <= 25; i++) db._rows('host_webhook_deliveries').push(delivery(i));
    db._rows('host_webhook_deliveries').push(delivery(99, { id: 'foreign', host_id: B }));
    const res = await api('get', '');
    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(3);
    expect(res.body.webhooks).toEqual([{ id: W1, url: url(1), events: ['booking.confirmed'], status: 'paused' }]);
    expect(res.body.deliveries).toHaveLength(20);
    expect(res.body.deliveries[0]).toEqual({ id: 'd25', event: 'booking.confirmed', guest_name: 'Guest 25', status: 'delivered', attempts: 1, created_at: new Date(Date.UTC(2026, 11, 1, 0, 25)).toISOString() });
    expect(res.body.deliveries.map((d) => d.id)).not.toContain('foreign');
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/secret|enc:v1|g@x\.com|\+9100000000/);
  });

  test('a host over the new limit after a downgrade can still list', async () => {
    planService._limits.pro = { webhooks: 1 };
    for (let i = 2; i <= 3; i++) hooks().push({ id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${i}`, host_id: A, url: url(i), secret_enc: 'x', events: ['booking.confirmed'], status: 'active', created_at: `2026-12-0${i}T00:00:00.000Z` });
    const res = await api('get', '');
    expect(res.body.webhooks).toHaveLength(3);
    expect(res.body.limit).toBe(1);
  });
});

describe('POST /', () => {
  test('creates, normalises the URL, dedupes events, returns the secret once and stores it encrypted', async () => {
    const res = await api('post', '').send({ url: '  https://Hooks.Example.com/new  ', events: ['booking.cancelled', 'booking.cancelled', 'booking.confirmed'] });
    expect(res.status).toBe(201);
    expect(res.body.webhook).toMatchObject({ url: 'https://hooks.example.com/new', events: ['booking.cancelled', 'booking.confirmed'], status: 'active' });
    expect(res.body.secret).toMatch(/^whsec_/);
    expect(Object.keys(res.body.webhook).sort()).toEqual(['events', 'id', 'status', 'url']);
    const row = hooks().find((r) => r.id === res.body.webhook.id);
    expect(row.host_id).toBe(A);
    expect(row.secret_enc).not.toContain(res.body.secret);
    expect(decrypt(row.secret_enc)).toBe(res.body.secret);
  });

  test.each([
    ['http', { url: 'http://hooks.example.com/x', events: ['booking.confirmed'] }],
    ['private address', { url: 'https://10.0.0.5/x', events: ['booking.confirmed'] }],
    ['localhost', { url: 'https://localhost/x', events: ['booking.confirmed'] }],
    ['no url', { events: ['booking.confirmed'] }],
    ['empty events', { url: url(5), events: [] }],
    ['no events', { url: url(5) }],
    ['events not an array', { url: url(5), events: 'booking.confirmed' }],
    ['unknown event', { url: url(5), events: ['booking.confirmed', 'booking.exploded'] }],
  ])('400 for %s', async (_n, body) => {
    const res = await api('post', '').send(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
    expect(hooks()).toHaveLength(2);
  });

  test('the URL message is the one parseWebhookUrl gives', async () => {
    const res = await api('post', '').send({ url: 'http://x.example.com', events: ['booking.confirmed'] });
    expect(res.body.message).toBe('Use a link that starts with https://');
  });

  test('a fourth webhook at limit 3: 403 with the real number and no upgrade_required', async () => {
    for (let i = 2; i <= 3; i++) hooks().push({ id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${i}`, host_id: A, url: url(i), secret_enc: 'x', events: ['booking.confirmed'], status: 'active' });
    const res = await api('post', '').send({ url: url(4), events: ['booking.confirmed'] });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('You can have up to 3 webhooks on your plan.');
    expect(res.body.upgrade_required).toBeUndefined();
    expect(hooks().filter((r) => r.host_id === A)).toHaveLength(3);
  });

  test('another host\'s webhooks do not count against me', async () => {
    planService._limits.pro = { webhooks: 2 };
    expect((await api('post', '').send({ url: url(4), events: ['booking.confirmed'] })).status).toBe(201);
  });

  test('a limit that drops to 0 inside the create lock is a refusal, not unlimited', async () => {
    let reads = 0; // 1st read: the plan gate; later reads: inside the lock
    Object.defineProperty(planService._limits, 'pro', { configurable: true, get: () => ({ webhooks: ++reads <= 2 ? 3 : 0 }) });
    const res = await api('post', '').send({ url: url(6), events: ['booking.confirmed'] });
    expect(res.status).toBe(403);
    expect(hooks().filter((r) => r.host_id === A)).toHaveLength(1);
    delete planService._limits.pro;
  });

  test('unlimited (-1) never stops at a count', async () => {
    planService._limits.pro = { webhooks: -1 };
    for (let i = 0; i < 5; i++) expect((await api('post', '').send({ url: url(10 + i), events: ['booking.confirmed'] })).status).toBe(201);
  });

  test('two concurrent POSTs at 2 of 3 leave exactly 3', async () => {
    hooks().push({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', host_id: A, url: url(2), secret_enc: 'x', events: ['booking.confirmed'], status: 'active' });
    const body = { url: url(7), events: ['booking.confirmed'] };
    const [r1, r2] = await Promise.all([api('post', '').send(body), api('post', '').send(body)]);
    expect([r1.status, r2.status].sort()).toEqual([201, 403]);
    expect(hooks().filter((r) => r.host_id === A)).toHaveLength(3);
  });
});

describe('PATCH /:id', () => {
  test('status active resumes and clears failing_since; sets updated_at', async () => {
    const res = await api('patch', `/${W1}`).send({ status: 'active' });
    expect(res.status).toBe(200);
    expect(res.body.webhook).toEqual({ id: W1, url: url(1), events: ['booking.confirmed'], status: 'active' });
    expect(hooks()[0].failing_since).toBeNull();
    expect(hooks()[0].updated_at).toBeTruthy();
  });

  test('only active is accepted as a status', async () => {
    for (const status of ['paused', 'banana', null]) expect((await api('patch', `/${W1}`).send({ status })).status).toBe(400);
    expect(hooks()[0].status).toBe('paused');
  });

  test('a new URL is normalised and clears failing_since but does not resume a paused webhook', async () => {
    const res = await api('patch', `/${W1}`).send({ url: 'https://New.Example.com/p' });
    expect(res.status).toBe(200);
    expect(res.body.webhook).toMatchObject({ url: 'https://new.example.com/p', status: 'paused' });
    expect(hooks()[0]).toMatchObject({ url: 'https://new.example.com/p', status: 'paused', failing_since: null });
  });

  test('saving the same URL again keeps failing_since', async () => {
    await api('patch', `/${W1}`).send({ url: url(1), events: ['booking.cancelled'] });
    expect(hooks()[0].failing_since).toBe('2026-12-01T00:00:00.000Z');
    expect(hooks()[0].events).toEqual(['booking.cancelled']);
  });

  test('events only: validated and deduped', async () => {
    const res = await api('patch', `/${W1}`).send({ events: ['booking.rescheduled', 'booking.rescheduled'] });
    expect(res.body.webhook.events).toEqual(['booking.rescheduled']);
    expect((await api('patch', `/${W1}`).send({ events: [] })).status).toBe(400);
    expect((await api('patch', `/${W1}`).send({ url: 'http://x.example.com' })).status).toBe(400);
    expect((await api('patch', `/${W1}`).send({})).status).toBe(400);
  });

  test('over the limit after a downgrade, editing is still allowed', async () => {
    planService._limits.pro = { webhooks: 1 };
    hooks().push({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', host_id: A, url: url(2), secret_enc: 'x', events: ['booking.confirmed'], status: 'active' });
    expect((await api('patch', `/${W1}`).send({ events: ['booking.cancelled'] })).status).toBe(200);
  });
});

describe('DELETE and secret', () => {
  test('delete removes my webhook with 204', async () => {
    expect((await api('delete', `/${W1}`)).status).toBe(204);
    expect(hooks().map((r) => r.id)).toEqual([WB]);
  });

  test('rotate returns a new secret, stored encrypted, old one gone', async () => {
    const res = await api('post', `/${W1}/secret`);
    expect(res.status).toBe(200);
    expect(res.body.secret).toMatch(/^whsec_/);
    expect(res.body.secret).not.toBe('whsec_a');
    expect(decrypt(hooks()[0].secret_enc)).toBe(res.body.secret);
    expect(Object.keys(res.body)).toEqual(['secret']);
  });
});

describe("another host's webhook is a 404 on every /:id route and is never touched", () => {
  test.each([
    ['patch', ''], ['delete', ''], ['post', '/secret'], ['post', '/test'],
  ])('%s %s', async (method, suffix) => {
    const before = JSON.stringify(hooks());
    const res = await api(method, `/${WB}${suffix}`).send({ status: 'active', url: url(8) });
    expect(res.status).toBe(404);
    expect(JSON.stringify(hooks())).toBe(before);
    expect(postJson).not.toHaveBeenCalled();
  });

  test('a malformed id is 404, not 500', async () => {
    for (const [m, s] of [['patch', ''], ['delete', ''], ['post', '/secret'], ['post', '/test']]) {
      expect((await api(m, `/not-a-uuid${s}`).send({ status: 'active' })).status).toBe(404);
    }
  });
});

describe('POST /:id/test', () => {
  test('sends a signed booking.test with sample data, never a real guest, and stores nothing', async () => {
    const res = await api('post', `/${W1}/test`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, status_code: 200, error: null });
    expect(postJson).toHaveBeenCalledTimes(1);
    const [sentUrl, body, headers] = postJson.mock.calls[0];
    expect(sentUrl).toBe(url(1));
    const p = JSON.parse(body);
    expect(p.type).toBe('booking.test');
    expect(p.id).toMatch(/^evt_/);
    expect(p.data.guest).toEqual({ name: 'Test Guest', email: 'test@example.com', phone: '+910000000000' });
    expect(Object.keys(p.data)).toEqual(expect.arrayContaining(['booking_id', 'status', 'service', 'start', 'end', 'timezone', 'guest', 'amount_paid', 'currency']));
    expect(body).not.toMatch(/Real Guest|real@guest/);
    expect(headers['Meeticulous-Event']).toBe('booking.test');
    expect(headers['Meeticulous-Delivery']).toBe(p.id);
    const t = /t=(\d+)/.exec(headers['Meeticulous-Signature'])[1];
    expect(headers['Meeticulous-Signature']).toBe(sign('whsec_a', t, body)); // a paused webhook can be tested
    expect(db._rows('host_webhook_deliveries')).toHaveLength(0);
  });

  test('a good test clears the failing clock but does not resume a paused webhook', async () => {
    hooks()[1].failing_since = '2026-12-02T00:00:00.000Z';
    expect((await api('post', `/${W1}/test`)).body.ok).toBe(true);
    expect(hooks()[0]).toMatchObject({ status: 'paused', failing_since: null });
    expect(hooks()[0].updated_at).toBeTruthy();
    expect(hooks()[1].failing_since).toBe('2026-12-02T00:00:00.000Z'); // another host's webhook
  });

  test('a good test of an address replaced mid-send leaves the clock alone', async () => {
    postJson.mockImplementation(async () => { hooks()[0].url = url(7); return { ok: true, statusCode: 200, error: null }; });
    await api('post', `/${W1}/test`);
    expect(hooks()[0].failing_since).toBe('2026-12-01T00:00:00.000Z');
  });

  test('a receiver failure is still 200, with ok false and the code', async () => {
    postJson.mockResolvedValue({ ok: false, statusCode: 500, error: 'http_error' });
    const res = await api('post', `/${W1}/test`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: false, status_code: 500, error: 'http_error' });
    expect(hooks()[0]).toMatchObject({ status: 'paused', failing_since: '2026-12-01T00:00:00.000Z' });
    expect(hooks()[0].updated_at).toBeUndefined(); // a failed test changes nothing
    postJson.mockResolvedValue({ ok: false, statusCode: null, error: 'blocked_address' });
    expect((await api('post', `/${W1}/test`)).body).toEqual({ ok: false, status_code: null, error: 'blocked_address' });
  });

  test('the cap also applies while an open-access window is on', async () => {
    const C = '44444444-4444-4444-8444-444444444444';
    const WC = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    db._rows('profiles').push({ id: C, plan: 'pro' });
    hooks().push({ id: WC, host_id: C, url: url(3), secret_enc: encrypt('whsec_c'), events: ['booking.confirmed'], status: 'active' });
    process.env.OPEN_ACCESS_UNTIL = String(Date.now() + 60 * 60 * 1000);
    try {
      for (let i = 0; i < 10; i++) expect((await api('post', `/${WC}/test`, C)).status).toBe(200);
      expect((await api('post', `/${WC}/test`, C)).status).toBe(429);
    } finally { delete process.env.OPEN_ACCESS_UNTIL; }
  });

  test('an unreadable secret sends nothing', async () => {
    hooks()[0].secret_enc = 'enc:v1:AAAA:AAAA:AAAA';
    const res = await api('post', `/${W1}/test`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: false, status_code: null, error: 'secret_unavailable' });
    expect(postJson).not.toHaveBeenCalled();
  });

  test('the 11th test in an hour is 429; another host is unaffected', async () => {
    // A host of its own: the limiter's counter lives for the whole file.
    const C = '33333333-3333-4333-8333-333333333333';
    const WC = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    db._rows('profiles').push({ id: C, plan: 'pro' });
    hooks().push({ id: WC, host_id: C, url: url(3), secret_enc: encrypt('whsec_c'), events: ['booking.confirmed'], status: 'active' });
    for (let i = 0; i < 10; i++) expect((await api('post', `/${WC}/test`, C)).status).toBe(200);
    expect((await api('post', `/${WC}/test`, C)).status).toBe(429);
    expect((await api('post', `/${WB}/test`, B)).status).toBe(200);
  });
});
