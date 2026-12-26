/**
 * Free booking, cancellation and first service: what GA4, Meta and PostHog really receive.
 * The controllers are real; only the network and the database are fake. trackServer and
 * posthog are silent under NODE_ENV=test, so just those two load as production.
 */
const mockCapture = jest.fn();
jest.mock('posthog-node', () => ({ PostHog: jest.fn(() => ({ capture: mockCapture, on: jest.fn(), shutdown: jest.fn() })) }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn(), updateCalendarEvent: jest.fn(), deleteCalendarEvent: jest.fn() }));
jest.mock('../../services/availabilityService', () => ({ validateSlot: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../middleware/planMiddleware', () => ({
  checkBookingReceiveLimit: jest.fn().mockResolvedValue({ allowed: true }),
  canAddFreeService: jest.fn().mockResolvedValue({ ok: true }), canActivateMore: jest.fn(),
}));
jest.mock('../../services/planService', () => ({
  resolveVendorPlan: () => 'explorer', getPlan: jest.fn().mockResolvedValue({}), getRate: jest.fn().mockResolvedValue(0),
  isFreeSlug: () => false, reminderWindowsForPlan: jest.fn().mockResolvedValue([]),
}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18 }) }));
jest.mock('../../services/paidMode', () => ({ feeOnlyForHost: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(false) }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../services/hostWebhooks', () => ({ enqueueBookingEvent: jest.fn().mockResolvedValue() }));
jest.mock('../../services/refundService', () => ({ issueBookingRefund: jest.fn().mockResolvedValue({ ok: true, amount: 1 }) }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
jest.mock('../../lib/serviceCategory', () => ({
  ...jest.requireActual('../../lib/serviceCategory'),
  resolveAndValidateCategory: jest.fn().mockResolvedValue({ ok: true, value: 'c', primary: 'p' }),
}));
const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));

Object.assign(process.env, {
  NODE_ENV: 'production', GA4_MEASUREMENT_ID: 'G-FAKE', GA4_API_SECRET: 's', FB_PIXEL_ID: '1',
  FB_CAPI_ACCESS_TOKEN: 't', POSTHOG_PROJECT_TOKEN: 'phc_x', SUPER_ADMIN_JWT_SECRET: 'unit-test-secret',
});
const posthog = require('../../utils/posthog');
require('../../utils/trackServer');
process.env.NODE_ENV = 'test';

const context = require('../../lib/requestContext');
const guestGrant = require('../../utils/bookingGrant');
const manageBookingToken = require('../../utils/manageBookingToken');
const { feeOnlyForHost } = require('../../services/paidMode');
const { createBooking, cancelBooking } = require('../../controllers/bookingController');
const { cancelByToken } = require('../../controllers/manageBookingController');
const { createService } = require('../../controllers/serviceController');

let count; // what a head:true count query answers
let rows;  // table → the row single()/maybeSingle() returns
const inserts = [];
beforeEach(() => {
  jest.clearAllMocks();
  inserts.length = 0;
  count = 1;
  rows = {};
  feeOnlyForHost.mockResolvedValue(false);
  global.fetch = jest.fn(async () => ({ ok: true }));
  mockFrom.mockImplementation((table) => {
    let inserted;
    const one = async () => ({ data: inserted ? { id: `${table}-1`, ...inserted } : rows[table] || null, error: null });
    const q = { single: one, maybeSingle: one, then: (ok, no) => Promise.resolve({ data: [], error: null, count }).then(ok, no) };
    for (const m of ['select', 'eq', 'neq', 'not', 'in', 'is', 'or', 'gt', 'gte', 'lt', 'lte', 'order', 'limit', 'range', 'update']) q[m] = () => q;
    q.insert = (row) => { inserted = row; inserts.push([table, row]); return q; };
    return q;
  });
});

const request = (consent, over = {}) => ({
  headers: { cookie: `_ga=GA1.1.123.456${consent ? `; mt_consent=${consent}` : ''}`, 'user-agent': 'UA' },
  query: {}, params: {}, body: {}, ip: '203.0.113.5', ...over,
});
const call = async (handler, req) => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  await context.middleware(req, res, () => handler(req, res));
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
  return res;
};
const hits = (host) => global.fetch.mock.calls.filter(([u]) => u.includes(host)).map(([, o]) => JSON.parse(o.body));
const ga4 = () => hits('google-analytics').map((b) => ({ name: b.events[0].name, value: b.events[0].params.value, user: b.user_id, browser: b.client_id }));
const meta = () => hits('graph.facebook').map((b) => [b.data[0].event_name, b.data[0].custom_data.value]);
const ph = (event) => mockCapture.mock.calls.map(([e]) => e).filter((e) => e.event === event);

describe('createBooking', () => {
  const book = (service, consent = 'a1m1') => {
    rows = {
      services: { id: 's1', host_id: 'h1', title: 'Intro', duration: 30, meeting_mode: 'offline', is_active: true, ...service },
      profiles: { id: 'h1', name: 'H', email: 'h@x.com' },
      kyc_submissions: { user_id: 'h1' },
      availability: { timezone: 'Asia/Kolkata' },
    };
    return call(createBooking, request(consent, { body: {
      service_id: 's1', host_id: 'h1', guest_name: 'G', guest_email: 'g@x.com', scheduled_at: '2099-01-01T05:00:00.000Z',
      booking_grant: guestGrant.issue({ email: 'g@x.com' }),
    } }));
  };
  const guest = () => posthog.resolveGuestId({ guestEmail: 'g@x.com' });

  test('free: GA4 gets booking_completed_free, Meta and PostHog are unchanged', async () => {
    const res = await book({ price: 0 });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(ga4()).toEqual([{ name: 'booking_completed_free', value: 0, user: guest(), browser: '123.456' }]);
    expect(meta()).toEqual([['InitiateCheckout', 0]]);
    expect(ph('booking_created')).toHaveLength(1);
    expect(ph('booking_completed_free')).toHaveLength(0);
  });

  test('price on request: free to book, and GA4 is not told the listed price', async () => {
    await book({ price: 500, price_on_request: true });
    expect(ga4()).toMatchObject([{ name: 'booking_completed_free', value: 0 }]);
    expect(meta()).toEqual([['InitiateCheckout', 500]]);
  });

  test('zero price but a booking fee is owed: still a checkout, and not booked yet', async () => {
    feeOnlyForHost.mockResolvedValue(true);
    await book({ price: 0 });
    expect(inserts.find(([t]) => t === 'bookings')[1]).toMatchObject({ status: 'pending', payment_status: 'unpaid' });
    expect(ga4()).toMatchObject([{ name: 'begin_checkout', value: 0 }]);
    expect(ph('host_first_booking_any')).toHaveLength(0);
  });

  test.each([['free', 0, 1], ['paid, not paid yet', 500, 0]])('first booking email, %s', async (_n, price, times) => {
    require('../../services/featureFlags').isFeatureEnabled.mockResolvedValue(true);
    const spy = jest.spyOn(require('../../services/firstBookingEmail'), 'sendFirstBookingEmail').mockResolvedValue({});
    const res = await book({ price });
    require('../../services/featureFlags').isFeatureEnabled.mockResolvedValue(false);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(spy).toHaveBeenCalledTimes(times);
    if (times) expect(spy.mock.calls[0][0]).toMatchObject({ host: { id: 'h1', email: 'h@x.com' }, booking: { payment_status: 'paid' }, emailData: { service_name: 'Intro' } });
  });

  test('paid: begin_checkout as before', async () => {
    await book({ price: 500 });
    expect(ga4()).toMatchObject([{ name: 'begin_checkout', value: 500 }]);
    expect(meta()).toEqual([['InitiateCheckout', 500]]);
    expect(ph('host_first_booking_any')).toHaveLength(0);
  });

  test('no Analytics consent: nothing to GA4', async () => {
    await book({ price: 0 }, 'a0m1');
    expect(ga4()).toEqual([]);
    expect(meta()).toHaveLength(1);
  });

  test("the host's first booking reaches PostHog only, without the guest's consent", async () => {
    await book({ price: 0 });
    expect(ph('host_first_booking_any')).toEqual([expect.objectContaining({
      distinctId: expect.stringMatching(/^anon_/),
      properties: { is_paid: false, anonymous: true, $process_person_profile: false },
    })]);
    expect(JSON.stringify([...hits('google-analytics'), ...hits('graph.facebook')])).not.toMatch(/"h1"|first_booking/);
  });

  test("not the host's first booking: nothing", async () => {
    count = 2;
    await book({ price: 0 });
    expect(ph('host_first_booking_any')).toHaveLength(0);
  });

  test('a tracking failure changes nothing for the guest', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch = jest.fn(() => { throw new Error('x'); });
    mockCapture.mockImplementation(() => { throw new Error('x'); });
    const res = await book({ price: 0 });
    expect(res.status.mock.calls).toEqual([[201]]);
    expect(res.json).toHaveBeenCalledTimes(1);
    mockCapture.mockReset();
    log.mockRestore();
  });
});

describe('cancelling a booking', () => {
  const booking = (over) => ({
    id: 'b1', host_id: 'h1', guest_id: 'g1', status: 'confirmed', payment_status: 'unpaid',
    scheduled_at: '2099-01-01T05:00:00.000Z', services: { title: 'Intro', duration: 30 }, profiles: { name: 'H' }, ...over,
  });
  const cancel = (consent, userId) => call(cancelBooking, request(consent, { params: { id: 'b1' }, user: { id: userId } }));
  const cancelLink = (consent) => call(cancelByToken, request(consent, { params: { token: manageBookingToken.sign('b1') } }));
  const props = (by) => ({ booking_id: 'b1', host_id: 'h1', cancelled_by: by });
  beforeEach(() => { rows = { bookings: booking() }; });

  test.each([['host', 'h1'], ['guest', 'g1']])('%s, logged in: GA4 and PostHog under their own id, no Meta', async (by, id) => {
    await cancel('a1m1', id);
    expect(ga4()).toEqual([{ name: 'booking_cancelled', value: 0, user: id, browser: '123.456' }]);
    expect(meta()).toEqual([]);
    expect(mockCapture.mock.calls).toEqual([[{ distinctId: id, event: 'booking_cancelled', properties: props(by) }]]);
  });

  test('guest by link', async () => {
    await cancelLink('a1m1');
    expect(ga4()).toEqual([{ name: 'booking_cancelled', value: 0, user: 'g1', browser: '123.456' }]);
    expect(mockCapture.mock.calls).toEqual([[{ distinctId: 'g1', event: 'booking_cancelled', properties: props('guest') }]]);
  });

  test('guest by link, no account: an opaque id, never the host or the email', async () => {
    rows.bookings = booking({ guest_id: null, guest_email: 'g@x.com' });
    await cancelLink('a1m1');
    expect(ga4()).toMatchObject([{ user: posthog.resolveGuestId({ guestEmail: 'g@x.com' }) }]);
  });

  test('guest by link, nobody to name: counted, never as the host', async () => {
    rows.bookings = booking({ guest_id: null });
    await cancelLink('a1m1');
    expect(ga4()).toEqual([]);
    expect(ph('booking_cancelled')).toHaveLength(1);
    expect(ph('booking_cancelled')[0].distinctId).toMatch(/^anon_/);
  });

  test.each([
    ['host', () => cancel('a0m1', 'h1')], ['guest', () => cancel(undefined, 'g1')], ['link', () => cancelLink('a0m1')],
  ])('%s without Analytics consent: counted once in PostHog without an id, nothing to GA4', async (_n, run) => {
    await run();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCapture.mock.calls[0][0].distinctId).toMatch(/^anon_/);
  });

  test('a tracking failure does not fail the cancellation', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const req = request('a1m1', { params: { id: 'b1' }, user: { id: 'g1' } });
    Object.defineProperty(req, 'query', { get() { throw new Error('x'); } }); // read only by tracking
    const res = await call(cancelBooking, req);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe('createService', () => {
  const publish = (consent = 'a1m1') => call(createService, request(consent, { body: { title: 'Intro', price: 500 }, user: { id: 'h1' } }));

  test('first service: GA4 only, beside the usual PostHog event', async () => {
    const res = await publish();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(ga4()).toEqual([{ name: 'first_service_published', value: 0, user: 'h1', browser: '123.456' }]);
    expect(meta()).toEqual([]);
    expect(mockCapture.mock.calls).toEqual([[{
      distinctId: 'h1', event: 'service_published', properties: { service_id: 'services-1', price: 500, category: 'c' },
    }]]);
  });

  test('second service: PostHog only', async () => {
    count = 2;
    await publish();
    expect(ga4()).toEqual([]);
    expect(ph('service_published')).toHaveLength(1);
  });

  test('no Analytics consent: nothing to GA4', async () => {
    await publish('a0m1');
    expect(global.fetch).not.toHaveBeenCalled();
    expect(ph('service_published')).toHaveLength(1);
  });

  test('a failed count costs only the GA4 event', async () => {
    const real = mockFrom.getMockImplementation();
    mockFrom.mockImplementation((table) => {
      const q = real(table);
      q.then = (_ok, no) => no(new Error('down'));
      return q;
    });
    const res = await publish();
    expect(res.status.mock.calls).toEqual([[201]]);
    expect(ga4()).toEqual([]);
    expect(ph('service_published')).toHaveLength(1);
  });
});
