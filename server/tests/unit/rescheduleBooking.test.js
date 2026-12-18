jest.mock('../../config/google', () => ({
  updateCalendarEvent: jest.fn().mockResolvedValue({}),
  createCalendarEvent: jest.fn(),
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../services/planService', () => ({
  rescheduleNotifyForPlan: jest.fn().mockResolvedValue(true),
  resolveVendorPlan: jest.fn(() => 'studio'),
  // Pricing v2 §4 item 7: guest self-reschedule is gated on the HOST's plan.
  isFreeSlug: jest.fn(() => false),
}));
// The handler fires an un-awaited runInBackground(catchup-reminder). Left live, it
// runs AFTER the test ends — logging post-teardown and, on Node 22 (CI), rejecting
// into a fatal unhandled rejection that exits the worker 1 even though every test
// passes. No-op it: these tests assert the synchronous send/calendar path only.
jest.mock('../../utils/background', () => ({ runInBackground: jest.fn() }));
jest.mock('../../utils/cryptoTokens', () => ({ decryptToken: (v) => v, decrypt: (v) => v }));

const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));

const featureFlags = require('../../services/featureFlags');
const { updateCalendarEvent } = require('../../config/google');
const NotificationEngine = require('../../services/notificationEngine');
const { rescheduleBooking } = require('../../controllers/bookingController');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const futureISO = '2099-01-01T05:00:00.000Z';
const baseBooking = {
  id: 'b1', host_id: 'h1', guest_id: 'g1', status: 'confirmed', reschedule_count: 0,
  scheduled_at: '2098-12-01T05:00:00.000Z', services: { duration: 30, grace_period_minutes: 10 },
  google_event_id: 'evt1',
  'profiles!bookings_host_id_fkey': { id: 'h1', google_calendar_connected: true, google_refresh_token: 'r', google_access_token: 'a', reschedule_fee: 0 },
};

// Supabase mock: the FIRST .single() returns the booking; conflict query (await on
// the chain after .lte) resolves to { data: [], error: null }; the update().select().single()
// returns the updated row. Make the chain awaitable (thenable) resolving to empty conflicts.
const wire = (booking) => mockFrom.mockImplementation(() => {
  const chain = {
    select: jest.fn(() => chain), eq: jest.fn(() => chain), neq: jest.fn(() => chain),
    gte: jest.fn(() => chain), lte: jest.fn(() => chain), order: jest.fn(() => chain),
    update: jest.fn(() => chain),
    single: jest.fn().mockResolvedValue({ data: booking, error: null }),
    maybeSingle: jest.fn().mockResolvedValue({ data: { timezone: 'Asia/Kolkata', buffer_minutes: 0 } }),
    then: (resolve) => resolve({ data: [], error: null }), // conflict query awaits to empty
  };
  return chain;
});

beforeEach(() => jest.clearAllMocks());

test('403 when reschedule flag is off', async () => {
  featureFlags.isFeatureEnabled.mockResolvedValue(false);
  wire(baseBooking);
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO } }, r);
  expect(r.status).toHaveBeenCalledWith(403);
});

test('guest reschedule patches the calendar event when flag on', async () => {
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  wire(baseBooking);
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO } }, r);
  expect(updateCalendarEvent).toHaveBeenCalledWith('a', 'r', 'evt1', expect.objectContaining({ timezone: 'Asia/Kolkata' }));
});

// Regression guard: reschedule WhatsApp was silently unwired — the sends passed no
// phone and no templateParams, so the engine skipped WhatsApp entirely. It must now
// carry phone + EXACTLY 4 templateParams (matching the 4-var AiSensy template; a 5th
// is what broke "Booking Confirmed" for weeks).
test('reschedule sends carry phone + 4 whatsapp params to guest and host', async () => {
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  wire({
    ...baseBooking,
    guest_name: 'Asha', guest_email: 'asha@x.com', guest_phone: '9990001111',
    'profiles!bookings_host_id_fkey': {
      ...baseBooking['profiles!bookings_host_id_fkey'],
      name: 'Nidhi', email: 'nidhi@x.com', phone: '8880002222', username: 'nidhi',
    },
  });
  const r = res();
  await rescheduleBooking({
    params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO },
    protocol: 'https', get: () => 'api.test',
  }, r);

  const byEvent = (ev) => NotificationEngine.send.mock.calls.map((c) => c[0]).find((a) => a.event === ev);
  const cust = byEvent('BOOKING_RESCHEDULED_CUSTOMER');
  const vend = byEvent('BOOKING_RESCHEDULED_VENDOR');

  expect(cust.data.phone).toBe('9990001111');
  expect(cust.data.templateParams).toHaveLength(4);
  expect(cust.data.templateParams[0]).toBe('Asha');   // [guest, service, host, newTime]

  expect(vend.data.phone).toBe('8880002222');
  expect(vend.data.templateParams).toHaveLength(4);
  expect(vend.data.templateParams[0]).toBe('Nidhi');  // [host, guest, service, newTime]
});

// Pricing v2 §4 item 7 / acceptance test 12: guest self-reschedule is a Pro perk
// of the HOST's plan. A Starter host's guest is refused; the host can still move
// the booking from the dashboard, and the guest is emailed the new time.
describe('guest self-reschedule is Pro-only (host plan)', () => {
  const planService = require('../../services/planService');
  beforeEach(() => planService.isFreeSlug.mockReturnValue(true));
  afterEach(() => planService.isFreeSlug.mockReturnValue(false));

  test('Starter host → the guest gets 403 and nothing moves', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(true);
    wire(baseBooking);
    const r = res();
    await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO } }, r);
    expect(r.status).toHaveBeenCalledWith(403);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'GUEST_RESCHEDULE_PRO_ONLY' }));
    expect(updateCalendarEvent).not.toHaveBeenCalled();
  });

  test('Starter host can still reschedule; the guest is emailed the new time', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(true);
    planService.rescheduleNotifyForPlan.mockResolvedValueOnce(false); // Starter: no paid alerts
    wire({ ...baseBooking, guest_email: 'asha@x.com' });
    const r = res();
    await rescheduleBooking({
      params: { id: 'b1' }, user: { id: 'h1' }, body: { scheduled_at: futureISO },
      protocol: 'https', get: () => 'api.test',
    }, r);
    expect(r.status).not.toHaveBeenCalledWith(403);
    const sent = NotificationEngine.send.mock.calls.map((c) => c[0]);
    expect(sent.find((a) => a.event === 'BOOKING_RESCHEDULED_CUSTOMER')).toMatchObject({ data: { email: 'asha@x.com', phone: null } });
    expect(sent.find((a) => a.event === 'BOOKING_RESCHEDULED_VENDOR')).toBeUndefined();
  });
  // Audit F19: WhatsApp is a Pro perk only when email can carry the notice. A guest
  // with only a phone must still hear that the host moved their booking.
  test('Starter host moves a phone-only guest\'s booking → the notice goes to the phone', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(true);
    planService.rescheduleNotifyForPlan.mockResolvedValueOnce(false);
    wire({ ...baseBooking, guest_email: null, guest_phone: '9990001111' });
    const r = res();
    await rescheduleBooking({
      params: { id: 'b1' }, user: { id: 'h1' }, body: { scheduled_at: futureISO },
      protocol: 'https', get: () => 'api.test',
    }, r);
    const sent = NotificationEngine.send.mock.calls.map((c) => c[0]);
    expect(sent.find((a) => a.event === 'BOOKING_RESCHEDULED_CUSTOMER')).toMatchObject({ data: { phone: '9990001111' } });
  });
});

test('F-10: rejects reschedule with 409 once original session start time has passed', async () => {
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  wire({ ...baseBooking, scheduled_at: '2020-01-01T05:00:00.000Z' });
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO } }, r);
  expect(r.status).toHaveBeenCalledWith(409);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/started or ended/i) }));
  expect(updateCalendarEvent).not.toHaveBeenCalled();
});

// Audit B / F10: booking caps bind guests on a reschedule too. The host moving
// their own booking is not capped (caps protect the host from guests).
describe('booking caps on reschedule (Pro host)', () => {
  // Same mock as wire(), but availability carries cap_per_day: 1 and every count
  // query sees one booking already on the target day.
  const wireCapped = (booking) => mockFrom.mockImplementation(() => {
    const chain = {
      select: jest.fn(() => chain), eq: jest.fn(() => chain), neq: jest.fn(() => chain),
      gte: jest.fn(() => chain), lte: jest.fn(() => chain), lt: jest.fn(() => chain), order: jest.fn(() => chain),
      ilike: jest.fn(() => chain), update: jest.fn(() => chain),
      single: jest.fn().mockResolvedValue({ data: booking, error: null }),
      maybeSingle: jest.fn().mockResolvedValue({ data: { timezone: 'Asia/Kolkata', buffer_minutes: 0, cap_per_day: 1 } }),
      then: (resolve) => resolve({ data: [], error: null, count: 1 }),
    };
    return chain;
  });

  test('guest moving onto a full day → 409, nothing moves', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(true);
    wireCapped(baseBooking);
    const r = res();
    await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: futureISO } }, r);
    expect(r.status).toHaveBeenCalledWith(409);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/day/i) }));
    expect(updateCalendarEvent).not.toHaveBeenCalled();
  });

  test('host moving the same booking onto a full day → not capped', async () => {
    featureFlags.isFeatureEnabled.mockResolvedValue(true);
    wireCapped(baseBooking);
    const r = res();
    await rescheduleBooking({
      params: { id: 'b1' }, user: { id: 'h1' }, body: { scheduled_at: futureISO },
      protocol: 'https', get: () => 'api.test',
    }, r);
    expect(r.status).not.toHaveBeenCalledWith(409);
    expect(updateCalendarEvent).toHaveBeenCalled();
  });
});
