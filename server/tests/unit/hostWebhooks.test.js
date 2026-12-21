'use strict';
// No network, no database: supabaseAdmin is the in-memory fake, postJson is a jest.fn.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('../integration/fakeSupabase').makeFakeSupabase() }));
jest.mock('../../lib/webhookHttp', () => ({ postJson: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
// getLimit mirrors the real one (number or 0) on top of the mocked getPlan.
jest.mock('../../services/planService', () => {
  const getPlan = jest.fn();
  return { resolveVendorPlan: jest.fn(), getPlan, getLimit: async (slug, key) => { const v = (await getPlan(slug)).limits?.[key]; return typeof v === 'number' ? v : 0; } };
});

const crypto = require('crypto');
process.env.GOOGLE_TOKEN_KEY = crypto.randomBytes(32).toString('base64'); // a throwaway key for encrypt/decrypt
const { supabaseAdmin: db } = require('../../config/supabase');
const { postJson } = require('../../lib/webhookHttp');
const { isFeatureEnabled } = require('../../services/featureFlags');
const planService = require('../../services/planService');
const { encrypt } = require('../../utils/cryptoTokens');
const hw = require('../../services/hostWebhooks');

const NOW = new Date('2026-12-16T10:00:00.000Z');
const HOST = 'host-1';
const BOOKING = '1a2b3c4d-0000-4000-8000-000000000001';

// Commission, TDS, Razorpay and notes are set on purpose: the leak check must mean something.
const bookingRow = {
  id: BOOKING, host_id: HOST, service_id: 'svc-1', status: 'confirmed',
  guest_name: 'Asha K', guest_email: 'asha@example.com', guest_phone: '+919876543210',
  scheduled_at: '2026-12-20T05:30:00.000Z', end_at: '2026-12-20T06:00:00.000Z',
  customer_total: 510, meeting_link: 'https://meet.google.com/abc',
  commission_applied: 51, tds_amount: 5, tcs_amount: 2, platform_fee_gst: 9, vendor_amount: 400,
  razorpay_order_id: 'order_X', razorpay_payment_id: 'pay_X', notes: 'please call me',
  services: { id: 'svc-1', title: 'Career call', duration: 30, meeting_mode: 'online' },
};

function seed(over = {}) {
  db._reset({
    bookings: [{ ...bookingRow, ...(over.booking || {}) }],
    availability: [{ host_id: HOST, timezone: 'Asia/Kolkata' }],
    profiles: [{ id: HOST, plan: 'pro' }],
    host_webhooks: [{
      id: 'wh-1', host_id: HOST, url: 'https://hook.example.com/a', secret_enc: encrypt('whsec_one'),
      events: ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled'], status: 'active', failing_since: null,
      ...(over.webhook || {}),
    }],
  });
}
const deliveries = () => db._rows('host_webhook_deliveries');

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  postJson.mockReset().mockResolvedValue({ ok: true, statusCode: 200, error: null });
  isFeatureEnabled.mockReset().mockResolvedValue(true);
  planService.resolveVendorPlan.mockReset().mockReturnValue('pro');
  planService.getPlan.mockReset().mockResolvedValue({ limits: { webhooks: 3 } });
  seed();
});
afterEach(() => jest.useRealTimers());

describe('buildPayload and sign', () => {
  test('payload matches the spec and leaks no money internals', () => {
    const p = hw.buildPayload({ id: 'd1', type: 'booking.confirmed', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata' });
    expect(p).toEqual({
      id: 'evt_d1', type: 'booking.confirmed', created_at: 'T',
      data: {
        booking_id: BOOKING, booking_ref: '1A2B3C4D', status: 'confirmed',
        service: { id: 'svc-1', title: 'Career call', duration_minutes: 30, mode: 'online' },
        start: '2026-12-20T05:30:00.000Z', end: '2026-12-20T06:00:00.000Z', timezone: 'Asia/Kolkata',
        previous_start: null,
        guest: { name: 'Asha K', email: 'asha@example.com', phone: '+919876543210' },
        amount_paid: 510, currency: 'INR', meeting_link: 'https://meet.google.com/abc', cancelled_by: null,
      },
    });
    expect(JSON.stringify(p)).not.toMatch(/commission|tds|tcs|gst|vendor_amount|razorpay|notes/i);
  });

  test('defaults: end from duration, mode online, empty link null, no payment 0', () => {
    const p = hw.buildPayload({
      id: 'd', type: 'booking.cancelled', createdAt: 'T', timezone: 'Asia/Kolkata', cancelledBy: 'host',
      booking: { ...bookingRow, end_at: null, meeting_link: '', customer_total: null, services: { id: 's', title: 't', duration: 45 } },
    });
    expect(p.data.end).toBe('2026-12-20T06:15:00.000Z');
    expect(p.data.service.mode).toBe('online');
    expect(p.data.meeting_link).toBeNull();
    expect(p.data.amount_paid).toBe(0);
    expect(p.data.cancelled_by).toBe('host');
  });

  test('previous_start only on a reschedule', () => {
    const base = { id: 'd', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata', previousStart: '2026-12-19T05:30:00.000Z' };
    expect(hw.buildPayload({ ...base, type: 'booking.rescheduled' }).data.previous_start).toBe('2026-12-19T05:30:00.000Z');
    expect(hw.buildPayload({ ...base, type: 'booking.confirmed' }).data.previous_start).toBeNull();
  });

  test('signature', () => {
    const v1 = crypto.createHmac('sha256', 'whsec_x').update('1700000000.{}').digest('hex');
    expect(hw.sign('whsec_x', 1700000000, '{}')).toBe(`t=1700000000,v1=${v1}`);
  });

  test.each([
    ['9876543210', '+919876543210'], ['+919876543210', '+919876543210'], ['919876543210', '+919876543210'],
    ['09876543210', '+919876543210'], ['+91 98765 43210', '+919876543210'], [' 98765-43210 ', '+919876543210'],
    ['+1 415 555 0100', '+1 415 555 0100'], ['  ', null], [null, null],
    ['+65 9123 4567', '+65 9123 4567'], ['+64 21 123 456', '+64 21 123 456'], ['006591234567', '006591234567'],
    ['0091 98765 43210', '+919876543210'],
  ])('guest phone %p is sent as %p', (stored, sent) => {
    const p = hw.buildPayload({ id: 'd', type: 'booking.confirmed', createdAt: 'T', timezone: 'Asia/Kolkata', booking: { ...bookingRow, guest_phone: stored } });
    expect(p.data.guest.phone).toBe(sent);
  });

  test('previous_start is normalised to the same format as start', () => {
    const p = hw.buildPayload({ id: 'd', type: 'booking.rescheduled', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata', previousStart: '2026-12-19T05:30:00+00:00' });
    expect(p.data.previous_start).toBe('2026-12-19T05:30:00.000Z');
  });

  test('newSecret', () => {
    const a = hw.newSecret();
    expect(a).toMatch(/^whsec_[A-Za-z0-9_-]{43}$/);
    expect(hw.newSecret()).not.toBe(a);
  });
});

describe('enqueueBookingEvent', () => {
  test('sends at once, signed, with the delivery id as header', async () => {
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 1 });
    expect(postJson).toHaveBeenCalledTimes(1);
    const [url, body, headers] = postJson.mock.calls[0];
    const row = deliveries()[0];
    expect(url).toBe('https://hook.example.com/a');
    expect(JSON.parse(body).id).toBe(`evt_${row.id}`);
    expect(headers['Meeticulous-Event']).toBe('booking.confirmed');
    expect(headers['Meeticulous-Delivery']).toBe(`evt_${row.id}`);
    const t = Math.floor(NOW.getTime() / 1000);
    expect(headers['Meeticulous-Signature']).toBe(hw.sign('whsec_one', t, body));
    expect(row).toMatchObject({ status: 'delivered', attempts: 1, last_status_code: 200, event_key: `booking.confirmed:${BOOKING}` });
  });

  test.each([
    ['flag off', () => isFeatureEnabled.mockResolvedValue(false)],
    ['limit 0', () => planService.getPlan.mockResolvedValue({ limits: { webhooks: 0 } })],
    ['limit absent', () => planService.getPlan.mockResolvedValue({ limits: {} })],
    ['paused webhook', () => seed({ webhook: { status: 'paused' } })],
    ['event not selected', () => seed({ webhook: { events: ['booking.cancelled'] } })],
  ])('%s: nothing stored, nothing sent', async (_n, arrange) => {
    arrange();
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 0 });
    expect(postJson).not.toHaveBeenCalled();
    expect(deliveries()).toHaveLength(0);
  });

  test('limit -1 is unlimited, a limit of 1 keeps the oldest webhook only', async () => {
    const extra = (id, at) => ({ id, host_id: HOST, url: `https://h.example.com/${id}`, secret_enc: encrypt('s'), events: ['booking.confirmed'], status: 'active', created_at: at });
    db._rows('host_webhooks')[0].created_at = '2026-01-01T00:00:00Z';
    db._rows('host_webhooks').unshift(extra('wh-3', '2026-03-01T00:00:00Z'), extra('wh-2', '2026-02-01T00:00:00Z')); // newest first
    planService.getPlan.mockResolvedValue({ limits: { webhooks: 1 } });
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 1 });
    expect(deliveries().map((d) => d.webhook_id)).toEqual(['wh-1']);
    planService.getPlan.mockResolvedValue({ limits: { webhooks: -1 } });
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING, { changeKey: 'k' })).toEqual({ queued: 3 });
  });

  test('the same confirmed event twice: one row, one request', async () => {
    await hw.enqueueBookingEvent('booking.confirmed', BOOKING);
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 0 });
    expect(deliveries()).toHaveLength(1);
    expect(postJson).toHaveBeenCalledTimes(1);
  });

  test('reschedules A to B to A with different changeKeys are two events', async () => {
    await hw.enqueueBookingEvent('booking.rescheduled', BOOKING, { previousStart: '2026-12-19T05:30:00+00:00', changeKey: 'v1' });
    await hw.enqueueBookingEvent('booking.rescheduled', BOOKING, { previousStart: '2026-12-21T05:30:00+00:00', changeKey: 'v2' });
    expect(deliveries().map((d) => d.event_key)).toEqual([`booking.rescheduled:${BOOKING}:v1`, `booking.rescheduled:${BOOKING}:v2`]);
    expect(postJson).toHaveBeenCalledTimes(2);
  });

  test('one failing webhook does not stop the others', async () => {
    db._rows('host_webhooks').push({ id: 'wh-2', host_id: HOST, url: 'https://h.example.com/2', secret_enc: encrypt('s'), events: ['booking.confirmed'], status: 'active' });
    postJson.mockImplementation(async (url) => (url.endsWith('/a')
      ? { ok: false, statusCode: 500, error: 'http_error' } : { ok: true, statusCode: 200, error: null }));
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 2 });
    expect(deliveries().map((d) => d.status).sort()).toEqual(['delivered', 'pending']);
  });

  test('a database error resolves to queued 0', async () => {
    const spy = jest.spyOn(db, 'from').mockImplementation(() => { throw new Error('db down'); });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 0 });
    spy.mockRestore();
    console.error.mockRestore();
  });

  test('an unknown event type or booking is ignored', async () => {
    expect(await hw.enqueueBookingEvent('booking.nope', BOOKING)).toEqual({ queued: 0 });
    expect(await hw.enqueueBookingEvent('booking.confirmed', 'missing')).toEqual({ queued: 0 });
  });
});

describe('attemptDelivery', () => {
  const fail = { ok: false, statusCode: 500, error: 'http_error' };
  async function queueFailing() {
    postJson.mockResolvedValue(fail);
    await hw.enqueueBookingEvent('booking.confirmed', BOOKING);
    return deliveries()[0];
  }
  const advance = (ms) => jest.setSystemTime(new Date(Date.now() + ms));

  test('two concurrent attempts send once; the loser is skipped', async () => {
    const id = 'dlv-1';
    db._rows('host_webhook_deliveries').push({
      id, webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k', status: 'pending', attempts: 0,
      next_attempt_at: new Date(NOW.getTime() + 120000).toISOString(),
      payload: hw.buildPayload({ id, type: 'booking.confirmed', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata' }),
    });
    const out = await Promise.all([hw.attemptDelivery(id), hw.attemptDelivery(id)]);
    expect(out.sort()).toEqual(['delivered', 'skipped']);
    expect(postJson).toHaveBeenCalledTimes(1);
  });

  test('a sender that arrives after the claim is skipped until the lease runs out', async () => {
    const row = await queueFailing();
    expect(await hw.attemptDelivery(row.id)).toBe('skipped'); // attempts 1, next in 5 min
    expect(postJson).toHaveBeenCalledTimes(1);
  });

  test('retry delays 5, 15, 60, 240, 1120 minutes, then failed', async () => {
    const row = await queueFailing();
    const mins = [5, 15, 60, 240, 1120];
    for (let i = 0; i < 5; i += 1) {
      expect(row.attempts).toBe(i + 1);
      expect(row.status).toBe('pending');
      expect(new Date(row.next_attempt_at).getTime() - Date.now()).toBe(mins[i] * 60000);
      advance(mins[i] * 60000);
      expect(await hw.attemptDelivery(row.id)).toBe(i === 4 ? 'failed' : 'retry');
    }
    expect(row).toMatchObject({ status: 'failed', attempts: 6, last_error: 'http_error', last_status_code: 500 });
    expect(postJson).toHaveBeenCalledTimes(6);
    expect(await hw.attemptDelivery(row.id)).toBe('skipped');
  });

  test('a retry sends a byte-identical body and the same id, with a fresh signature time', async () => {
    const row = await queueFailing();
    advance(5 * 60000);
    postJson.mockResolvedValue({ ok: true, statusCode: 204, error: null });
    expect(await hw.attemptDelivery(row.id)).toBe('delivered');
    const [first, second] = postJson.mock.calls;
    expect(second[1]).toBe(first[1]);
    expect(second[2]['Meeticulous-Delivery']).toBe(first[2]['Meeticulous-Delivery']);
    expect(second[2]['Meeticulous-Signature']).not.toBe(first[2]['Meeticulous-Signature']);
    expect(row).toMatchObject({ status: 'delivered', attempts: 2, last_error: null, last_status_code: 204 });
    expect(row.delivered_at).toBeTruthy();
  });

  test('failing_since: set by the first failure, kept by later ones, cleared by success', async () => {
    const wh = db._rows('host_webhooks')[0];
    const row = await queueFailing();
    const first = wh.failing_since;
    expect(first).toBe(NOW.toISOString());
    advance(5 * 60000);
    await hw.attemptDelivery(row.id);
    expect(wh.failing_since).toBe(first);
    advance(15 * 60000);
    postJson.mockResolvedValue({ ok: true, statusCode: 200, error: null });
    await hw.attemptDelivery(row.id);
    expect(wh.failing_since).toBeNull();
    expect(new Date(wh.updated_at).getTime()).toBeGreaterThan(0);
  });

  // Audit F23: a retry queued while the host was on Pro must not go out once their
  // plan no longer allows webhooks; the row is dropped, not held against the webhook.
  test('a queued retry for a host now on Starter is not sent', async () => {
    const row = await queueFailing();
    planService.getPlan.mockResolvedValue({ limits: { webhooks: 0 } });
    advance(5 * 60000);
    expect(await hw.attemptDelivery(row.id)).toBe('skipped');
    expect(postJson).toHaveBeenCalledTimes(1); // only the first send, made while on Pro
    expect(row).toMatchObject({ status: 'failed', last_error: 'plan_limit' });
  });

  test('a paused webhook is not sent to', async () => {
    seed({ webhook: { status: 'paused' } });
    db._rows('host_webhook_deliveries').push({ id: 'd', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k', status: 'pending', attempts: 0, next_attempt_at: NOW.toISOString(), payload: {} });
    expect(await hw.attemptDelivery('d')).toBe('skipped');
    expect(postJson).not.toHaveBeenCalled();
    expect(deliveries()[0].status).toBe('failed'); // not left pending to fill the next batch
  });

  test('the error column holds the code only', async () => {
    postJson.mockResolvedValue({ ok: false, statusCode: null, error: 'timeout' });
    await hw.enqueueBookingEvent('booking.confirmed', BOOKING);
    const row = deliveries()[0];
    expect(row.last_error).toBe('timeout');
    expect(JSON.stringify(row.last_error)).not.toMatch(/hook\.example|whsec/);
  });
});

// A table whose every call comes back as a Supabase error (not a throw).
const errorFrom = (table, error = { code: 'XX000', message: 'boom' }) => {
  const real = db.from.bind(db);
  const stub = {}; ['select', 'eq', 'is', 'lte', 'not', 'order', 'limit', 'update', 'insert'].forEach((m) => { stub[m] = () => stub; });
  stub.maybeSingle = async () => ({ data: null, error });
  stub.then = (ok, no) => Promise.resolve({ data: null, error }).then(ok, no);
  return jest.spyOn(db, 'from').mockImplementation((t) => (t === table ? stub : real(t)));
};

describe('round 1 fixes', () => {
  let errSpy;
  beforeEach(() => { errSpy = jest.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { jest.restoreAllMocks(); });
  const pendingRow = (over = {}) => db._rows('host_webhook_deliveries').push({
    id: 'd1', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k', status: 'pending', attempts: 0,
    next_attempt_at: NOW.toISOString(),
    payload: hw.buildPayload({ id: 'd1', type: 'booking.confirmed', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata' }), ...over,
  });

  test('1. an undecryptable secret sends nothing and records secret_unavailable', async () => {
    db._rows('host_webhooks')[0].secret_enc = 'enc:v1:AAAA:AAAA:AAAA'; // fails to decrypt
    pendingRow();
    expect(await hw.attemptDelivery('d1')).toBe('retry');
    expect(postJson).not.toHaveBeenCalled();
    expect(deliveries()[0]).toMatchObject({ status: 'pending', attempts: 1, last_error: 'secret_unavailable' });
  });

  test('2. a pending row already at six attempts is failed, not sent a seventh time', async () => {
    pendingRow({ attempts: 6 });
    expect(await hw.attemptDelivery('d1')).toBe('failed');
    expect(postJson).not.toHaveBeenCalled();
    expect(deliveries()[0].status).toBe('failed');
  });

  test('2. a failed result update is logged with its code', async () => {
    pendingRow();
    const real = db.from.bind(db);
    jest.spyOn(db, 'from').mockImplementation((t) => {
      const b = real(t);
      if (t !== 'host_webhook_deliveries') return b;
      const upd = b.update.bind(b);
      b.update = (patch) => (patch.status === 'delivered'
        ? { eq: () => Promise.resolve({ error: { code: 'XX001' } }) } : upd(patch));
      return b;
    });
    await hw.attemptDelivery('d1');
    expect(errSpy.mock.calls.flat().join(' ')).toContain('XX001');
  });

  test.each([['profiles'], ['bookings'], ['host_webhooks'], ['availability']])('3. a %s read error drops the event and is logged', async (table) => {
    errorFrom(table);
    expect(await hw.enqueueBookingEvent('booking.confirmed', BOOKING)).toEqual({ queued: 0 });
    expect(postJson).not.toHaveBeenCalled();
    expect(errSpy.mock.calls.flat().join(' ')).toContain('XX000');
  });

  test('3. webhookLimit rejects on a profile read error instead of reading the free plan', async () => {
    errorFrom('profiles');
    await expect(hw.webhookLimit(HOST)).rejects.toBeTruthy();
    expect(planService.getPlan).not.toHaveBeenCalled();
  });

  test('3. attemptDelivery logs a read error', async () => {
    errorFrom('host_webhook_deliveries');
    expect(await hw.attemptDelivery('d1')).toBe('skipped');
    expect(errSpy.mock.calls.flat().join(' ')).toContain('XX000');
  });

  test('3. processDue throws when its query fails', async () => {
    errorFrom('host_webhook_deliveries');
    await expect(hw.processDue()).rejects.toBeTruthy();
  });

  test('5. a success that overlaps the first failure still clears failing_since', async () => {
    pendingRow(); pendingRow({ id: 'd2', event_key: 'k2' });
    let release; const gate = new Promise((r) => { release = r; });
    postJson.mockReset()
      .mockImplementationOnce(async () => ({ ok: false, statusCode: 500, error: 'http_error' }))
      .mockImplementationOnce(async () => { await gate; return { ok: true, statusCode: 200, error: null }; });
    const a = hw.attemptDelivery('d1'); const b = hw.attemptDelivery('d2');
    await a; release(); await b;
    expect(db._rows('host_webhooks')[0].failing_since).toBeNull();
  });

  test('5. a failure that overlaps a success still leaves failing_since set', async () => {
    db._rows('host_webhooks')[0].failing_since = '2026-12-10T00:00:00.000Z';
    pendingRow(); pendingRow({ id: 'd2', event_key: 'k2' });
    let release; const gate = new Promise((r) => { release = r; });
    postJson.mockReset()
      .mockImplementationOnce(async () => { await gate; return { ok: false, statusCode: 500, error: 'http_error' }; })
      .mockImplementationOnce(async () => ({ ok: true, statusCode: 200, error: null }));
    const a = hw.attemptDelivery('d1'); const b = hw.attemptDelivery('d2');
    await b; release(); await a;
    expect(db._rows('host_webhooks')[0].failing_since).toBeTruthy();
  });
});

describe('delivery bookkeeping', () => {
  const pending = (over = {}) => db._rows('host_webhook_deliveries').push({
    id: 'd1', webhook_id: 'wh-1', host_id: HOST, event: 'booking.confirmed', event_key: 'k', status: 'pending', attempts: 0,
    next_attempt_at: NOW.toISOString(),
    payload: hw.buildPayload({ id: 'd1', type: 'booking.confirmed', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata' }), ...over,
  });
  const phone = (guest_phone) => hw.buildPayload({ id: 'd', type: 'booking.confirmed', createdAt: 'T', timezone: 'Asia/Kolkata', booking: { ...bookingRow, guest_phone } }).data.guest.phone;

  test('1. a failure that lands after the row was failed does not put it back to pending', async () => {
    pending();
    postJson.mockImplementation(async () => { deliveries()[0].status = 'failed'; return { ok: false, statusCode: 500, error: 'http_error' }; });
    await hw.attemptDelivery('d1');
    expect(deliveries()[0].status).toBe('failed');
  });

  test('1. a success that lands after the row was failed is still recorded as delivered', async () => {
    pending();
    postJson.mockImplementation(async () => { deliveries()[0].status = 'failed'; return { ok: true, statusCode: 200, error: null }; });
    await hw.attemptDelivery('d1');
    expect(deliveries()[0].status).toBe('delivered');
  });

  test('2. a row at six attempts whose sixth is still in flight is left alone', async () => {
    pending({ attempts: 6, next_attempt_at: new Date(NOW.getTime() + 120000).toISOString() });
    expect(await hw.attemptDelivery('d1')).toBe('skipped');
    expect(deliveries()[0].status).toBe('pending');
  });

  test('4. +91 / 0091 need exactly ten digits after the prefix, else the stored value is sent', () => {
    expect(phone('+91 98765432')).toBe('+91 98765432');
    expect(phone('0091 98765432')).toBe('0091 98765432');
    expect(phone('+91 98765432100')).toBe('+91 98765432100');
    expect(phone('+91 98765 43210')).toBe('+919876543210');
  });
});

describe('processDue', () => {
  test('sends what is due, leaves the rest', async () => {
    postJson.mockResolvedValue({ ok: false, statusCode: 500, error: 'http_error' });
    await hw.enqueueBookingEvent('booking.confirmed', BOOKING);
    postJson.mockClear();
    expect(await hw.processDue()).toEqual({ sent: 0, failed: 0 }); // next try is in 5 min
    jest.setSystemTime(new Date(NOW.getTime() + 5 * 60000));
    postJson.mockResolvedValue({ ok: true, statusCode: 200, error: null });
    expect(await hw.processDue()).toEqual({ sent: 1, failed: 0 });
    expect(postJson).toHaveBeenCalledTimes(1);
  });

  test('counts failures', async () => {
    postJson.mockResolvedValue({ ok: false, statusCode: 500, error: 'http_error' });
    await hw.enqueueBookingEvent('booking.confirmed', BOOKING);
    jest.setSystemTime(new Date(NOW.getTime() + 5 * 60000));
    expect(await hw.processDue()).toEqual({ sent: 0, failed: 1 });
  });
});
