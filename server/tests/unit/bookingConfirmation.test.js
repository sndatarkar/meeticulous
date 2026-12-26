/**
 * tests/unit/bookingConfirmation.test.js
 * The shared post-payment confirmation used by verify + webhook + reconciler:
 * it must always send BOOKING_CONFIRMED to guest AND host and fire reminders, and
 * only attempt a calendar event for an online service whose host has a Google token.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn(() => Promise.resolve()) }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn(() => Promise.resolve({ meetLink: 'https://meet/x', eventId: 'e1' })) }));
jest.mock('../../utils/profileSecrets', () => ({ attachGoogleTokens: jest.fn() }));
jest.mock('../../utils/cryptoTokens', () => ({ decrypt: (x) => x }));
jest.mock('../../utils/manageBookingToken', () => ({ sign: () => 'tok' }));
jest.mock('../../services/hostWebhooks', () => ({ enqueueBookingEvent: jest.fn(() => Promise.resolve()) }));
jest.mock('../../controllers/bookingController', () => ({ fireDueReminders: jest.fn(() => Promise.resolve()) }));
jest.mock('../../services/googleCalendarHealth', () => ({
  ...jest.requireActual('../../services/googleCalendarHealth'),
  reportMissingMeetLink: jest.fn(() => Promise.resolve()),
}));
const { reportMissingMeetLink } = require('../../services/googleCalendarHealth');

const { supabaseAdmin } = require('../../config/supabase');
const NotificationEngine = require('../../services/notificationEngine');
const { createCalendarEvent } = require('../../config/google');
const { fireDueReminders } = require('../../controllers/bookingController');
const { enqueueBookingEvent } = require('../../services/hostWebhooks');
const { sendBookingConfirmation } = require('../../services/bookingConfirmation');

const mockDb = (booking) => supabaseAdmin.from.mockImplementation((table) => {
  const chain = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.update = () => chain;
  chain.single = () => Promise.resolve({ data: table === 'bookings' ? booking : null });
  chain.maybeSingle = () => Promise.resolve({ data: table === 'availability' ? { timezone: 'Asia/Kolkata' } : null });
  return chain;
});

const baseBooking = (over = {}) => ({
  id: 'b1', host_id: 'h1', guest_id: null, payment_status: 'paid', status: 'confirmed',
  guest_name: 'Guest', guest_email: 'g@example.com', guest_phone: '+910000000000',
  scheduled_at: '2026-08-20T07:50:00Z', meeting_link: '', notes: '',
  services: { title: 'Demo', duration: 30, meeting_mode: 'online' },
  profiles: { id: 'h1', name: 'Host', email: 'h@example.com', phone: '+911111111111', google_calendar_connected: true },
  ...over,
});

beforeEach(() => jest.clearAllMocks());

test('offline service: no calendar attempt, still confirms guest + host + reminder', async () => {
  mockDb(baseBooking({ services: { title: 'Meet', duration: 30, meeting_mode: 'offline' } }));
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(createCalendarEvent).not.toHaveBeenCalled();
  const events = NotificationEngine.send.mock.calls.map((c) => c[0].event);
  expect(events).toEqual(['BOOKING_CONFIRMED_CUSTOMER', 'BOOKING_CONFIRMED_VENDOR']);
  expect(fireDueReminders).toHaveBeenCalledTimes(1);
});

test('online but host has no refresh token: skips calendar, still confirms both', async () => {
  mockDb(baseBooking()); // attachGoogleTokens mock leaves google_refresh_token undefined
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(createCalendarEvent).not.toHaveBeenCalled();
  expect(NotificationEngine.send).toHaveBeenCalledTimes(2);
  // 2026-12-10: this skip used to be silent — now it must be reported.
  expect(reportMissingMeetLink).toHaveBeenCalledWith(expect.objectContaining({ bookingId: 'b1', reason: 'no_refresh_token' }));
});

test('online, Google rejects the grant: reports google_auth_error, still confirms both', async () => {
  const { attachGoogleTokens } = require('../../utils/profileSecrets');
  attachGoogleTokens.mockImplementation((host) => { host.google_refresh_token = 'r'; host.google_access_token = 'a'; });
  createCalendarEvent.mockRejectedValueOnce(Object.assign(new Error('invalid_grant'), { code: 400 }));
  mockDb(baseBooking());
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(reportMissingMeetLink).toHaveBeenCalledWith(expect.objectContaining({ reason: 'google_auth_error' }));
  expect(NotificationEngine.send).toHaveBeenCalledTimes(2);
});

test('online with host token: creates the calendar event, then confirms both', async () => {
  const { attachGoogleTokens } = require('../../utils/profileSecrets');
  attachGoogleTokens.mockImplementation((host) => { host.google_refresh_token = 'r'; host.google_access_token = 'a'; });
  mockDb(baseBooking());
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(createCalendarEvent).toHaveBeenCalledTimes(1);
  expect(NotificationEngine.send).toHaveBeenCalledTimes(2);
  expect(reportMissingMeetLink).not.toHaveBeenCalled();
  // The Meet link must reach guest AND host in OUR email, not only Google's invite.
  for (const [call] of NotificationEngine.send.mock.calls) {
    expect(call.data.emailData.location).toBe('Google Meet: https://meet/x');
  }
});

test('missing booking: no-op, no sends', async () => {
  mockDb(null);
  await sendBookingConfirmation({ bookingId: 'nope' });
  expect(NotificationEngine.send).not.toHaveBeenCalled();
});

test('WhatsApp templateParams match the AiSensy 4-variable Booking Confirmed templates', async () => {
  const { attachGoogleTokens } = require('../../utils/profileSecrets');
  attachGoogleTokens.mockImplementation((host) => { host.google_refresh_token = 'r'; host.google_access_token = 'a'; });
  mockDb(baseBooking());
  await sendBookingConfirmation({ bookingId: 'b1' });
  const [customerCall, vendorCall] = NotificationEngine.send.mock.calls.map((c) => c[0]);
  // Exactly 4 body vars, no 5th link param — a 5th makes AiSensy reject with
  // "Template params does not match the campaign".
  expect(customerCall.data.templateParams).toHaveLength(4);
  expect(vendorCall.data.templateParams).toHaveLength(4);
  // Order must match the AiSensy templates.
  expect(customerCall.data.templateParams.slice(0, 3)).toEqual(['Guest', 'Demo', 'Host']); // {{1}} guest, {{2}} service, {{3}} host
  expect(vendorCall.data.templateParams.slice(0, 3)).toEqual(['Host', 'Guest', 'Demo']);   // {{1}} host, {{2}} guest, {{3}} service
});

// Host webhooks: one booking.confirmed per confirmation, whatever the calendar did.
describe('host webhook event', () => {
  const flush = () => new Promise((r) => setImmediate(r));
  // Earlier tests leave their background webhook call queued; let it land, then clear.
  beforeEach(async () => { await flush(); jest.clearAllMocks(); });

  test('fires once after the calendar step saved the meeting link', async () => {
    mockDb(baseBooking());
    const { attachGoogleTokens } = require('../../utils/profileSecrets');
    attachGoogleTokens.mockImplementationOnce(async (h) => { h.google_refresh_token = 'r'; h.google_access_token = 'a'; });
    await sendBookingConfirmation({ bookingId: 'b1' });
    await flush();
    expect(createCalendarEvent).toHaveBeenCalledTimes(1);
    expect(enqueueBookingEvent).toHaveBeenCalledTimes(1);
    expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.confirmed', 'b1');
  });

  test('fires when the calendar step failed', async () => {
    mockDb(baseBooking());
    const { attachGoogleTokens } = require('../../utils/profileSecrets');
    attachGoogleTokens.mockImplementationOnce(async (h) => { h.google_refresh_token = 'r'; h.google_access_token = 'a'; });
    createCalendarEvent.mockRejectedValueOnce(new Error('google down'));
    jest.spyOn(console, 'error').mockImplementationOnce(() => {});
    await sendBookingConfirmation({ bookingId: 'b1' });
    await flush();
    expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.confirmed', 'b1');
  });

  test('fires for an offline service (calendar skipped)', async () => {
    mockDb(baseBooking({ services: { title: 'Meet', duration: 30, meeting_mode: 'offline' } }));
    await sendBookingConfirmation({ bookingId: 'b1' });
    await flush();
    expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.confirmed', 'b1');
  });

  test.each([
    ['an unpaid hold', { payment_status: 'unpaid' }],
    ['a cancelled booking', { status: 'cancelled' }],
  ])('does not fire for %s (e.g. resend_confirmation)', async (_n, over) => {
    mockDb(baseBooking(over));
    await sendBookingConfirmation({ bookingId: 'b1' });
    await flush();
    expect(enqueueBookingEvent).not.toHaveBeenCalled();
    expect(NotificationEngine.send).toHaveBeenCalled(); // emails unchanged
  });

  test('does not fire again for an already-confirmed booking', async () => {
    mockDb(baseBooking({ confirmation_sent_at: '2026-12-16T00:00:00Z' }));
    await sendBookingConfirmation({ bookingId: 'b1' });
    await flush();
    expect(enqueueBookingEvent).not.toHaveBeenCalled();
  });
});

// Free bookings report host_first_booking_any in createBooking, so a resent one must not repeat it.
test.each([['paid', 500, 1], ['free', 0, 0]])('first booking of any kind, %s booking', async (_n, customer_total, times) => {
  const spy = jest.spyOn(require('../../services/hostActivation'), 'trackFirstBookingOfAnyKind').mockResolvedValue();
  mockDb(baseBooking({ customer_total }));
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(spy).toHaveBeenCalledTimes(times);
});

// Same rule for the congratulation email: a free booking sent its own in createBooking.
test.each([['paid', 500, 1], ['free', 0, 0]])('first booking email, %s booking', async (_n, customer_total, times) => {
  const spy = jest.spyOn(require('../../services/firstBookingEmail'), 'sendFirstBookingEmail').mockResolvedValue({});
  mockDb(baseBooking({ customer_total }));
  await sendBookingConfirmation({ bookingId: 'b1' });
  expect(spy).toHaveBeenCalledTimes(times);
});
