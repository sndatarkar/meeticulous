/**
 * Host webhooks: booking code must call enqueueBookingEvent (in the background) at
 * exactly the five places in the plan, and nowhere else. The confirmation call
 * (sendBookingConfirmation) is covered in bookingConfirmation.test.js.
 */
jest.mock('../../config/google', () => ({
  createCalendarEvent: jest.fn().mockResolvedValue({ meetLink: 'https://meet.google.com/x' }),
  updateCalendarEvent: jest.fn().mockResolvedValue({}),
  deleteCalendarEvent: jest.fn().mockResolvedValue({}),
}));
jest.mock('../../utils/cryptoTokens', () => ({ decrypt: (v) => v }));
jest.mock('../../services/availabilityService', () => ({ validateSlot: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../middleware/planMiddleware', () => ({ checkBookingReceiveLimit: jest.fn().mockResolvedValue({ allowed: true }) }));
jest.mock('../../services/planService', () => ({
  resolveVendorPlan: () => 'explorer',
  getPlan: jest.fn().mockResolvedValue({ commission_percentage: 0 }),
  getRate: jest.fn().mockResolvedValue(0),
  reminderWindowsForPlan: jest.fn().mockResolvedValue([]),
  rescheduleNotifyForPlan: jest.fn().mockResolvedValue(false),
  isFreeSlug: jest.fn(() => false),
}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn().mockResolvedValue({ platformFee: 10, gstRate: 0.18 }) }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../utils/sendEmail', () => jest.fn().mockResolvedValue());
jest.mock('../../lib/pricingEngine', () => ({
  ...jest.requireActual('../../lib/pricingEngine'),
  resolveWithholding: () => ({ tdsRate: 0.01, tcsRate: 0.01 }),
  computeBreakdown: ({ servicePrice = 0, chargeFeeOnFree = false }) => {
    const fee = servicePrice === 0 && !chargeFeeOnFree ? 0 : 10;
    const gst = Math.round(fee * 0.18 * 100) / 100;
    return { platformFee: fee, commission: 0, vendorPayout: servicePrice, commissionGst: 0, commissionTaxable: 0, tds: 0, tcs: 0, gst, customerTotal: servicePrice + fee + gst };
  },
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/hostWebhooks', () => ({ enqueueBookingEvent: jest.fn().mockResolvedValue() }));
jest.mock('../../utils/logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } }));
jest.mock('../../services/auditService', () => ({ audit: jest.fn().mockResolvedValue() }));
// Refund + Route paths are not under test; keep them inert.
jest.mock('../../services/refundService', () => ({ issueBookingRefund: jest.fn().mockResolvedValue({ ok: true, amount: 1 }) }));

const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));

const { enqueueBookingEvent } = require('../../services/hostWebhooks');
const featureFlags = require('../../services/featureFlags');
const guestGrant = require('../../utils/bookingGrant');
const {
  createBooking, rescheduleBooking, cancelBookingRecord, expireStalePendingBookings,
} = require('../../controllers/bookingController');
const { updateBooking } = require('../../controllers/adminController');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const flush = () => new Promise((r) => setImmediate(r));
const flushAll = async () => { await flush(); await flush(); };

beforeEach(() => {
  jest.clearAllMocks();
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
});

// ── createBooking ──
const wireCreate = ({ price }) => mockFrom.mockImplementation((table) => {
  let lastId; let sawInsert = false;
  const host = { id: 'h1', email: 'h@x.com' };
  const service = { id: 's1', title: 'Intro', duration: 30, price, meeting_mode: 'offline' };
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn((_c, v) => { lastId = v; return chain; }), neq: jest.fn(() => chain),
    not: jest.fn(() => chain), insert: jest.fn(() => { sawInsert = true; return chain; }),
    order: jest.fn(() => chain), limit: jest.fn(() => Promise.resolve({ data: [], error: null })),
    single: jest.fn(() => Promise.resolve(
      table === 'services' ? { data: { host_id: 'h1', ...service } } :
      table === 'profiles' ? { data: lastId === 'h1' ? host : { id: 'u1', name: 'G', email: 'g@x.com', phone: '9990001111' } } :
      sawInsert ? { data: { ...service, id: 'bkg-1' }, error: null } : { data: { ...service, id: 'bkg-1' }, error: null })),
    maybeSingle: jest.fn(() => Promise.resolve(table === 'kyc_submissions' ? { data: { user_id: 'h1' } } : { data: { timezone: 'Asia/Kolkata' } })),
  };
  return chain;
});
const createReq = () => ({ body: { service_id: 's1', host_id: 'h1', guest_name: 'G', guest_email: 'g@x.com', scheduled_at: '2099-01-01T05:00:00.000Z', booking_grant: guestGrant.issue({ email: 'g@x.com' }) } });

test('free booking sends booking.confirmed, even with confirmation_emails OFF', async () => {
  featureFlags.isFeatureEnabled.mockImplementation((k) => Promise.resolve(k !== 'confirmation_emails'));
  wireCreate({ price: 0 });
  const r = res();
  await createBooking(createReq(), r);
  expect(r.status).toHaveBeenCalledWith(201);
  await flushAll();
  expect(enqueueBookingEvent).toHaveBeenCalledTimes(1);
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.confirmed', 'bkg-1');
});

test('paid booking sends nothing at creation (it fires after payment)', async () => {
  wireCreate({ price: 500 });
  const r = res();
  await createBooking(createReq(), r);
  expect(r.status).toHaveBeenCalledWith(201);
  await flushAll();
  expect(enqueueBookingEvent).not.toHaveBeenCalled();
});

// ── rescheduleBooking ──
const wireReschedule = (before, after) => {
  let n = 0;
  mockFrom.mockImplementation(() => {
    const chain = {
      select: jest.fn(() => chain), eq: jest.fn(() => chain), neq: jest.fn(() => chain),
      gte: jest.fn(() => chain), lte: jest.fn(() => chain), order: jest.fn(() => chain),
      update: jest.fn(() => chain),
      single: jest.fn(() => Promise.resolve({ data: n++ === 0 ? before : after, error: null })),
      maybeSingle: jest.fn().mockResolvedValue({ data: { timezone: 'Asia/Kolkata', buffer_minutes: 0 } }),
      then: (resolve) => resolve({ data: [], error: null }),
    };
    return chain;
  });
};
const before = {
  id: 'b1', host_id: 'h1', guest_id: 'g1', status: 'confirmed', payment_status: 'paid', reschedule_count: 0,
  scheduled_at: '2098-12-01T05:00:00.000Z', services: { duration: 30, grace_period_minutes: 10 },
  'profiles!bookings_host_id_fkey': { id: 'h1', reschedule_fee: 0 },
};
const after = { ...before, scheduled_at: '2099-01-01T05:00:00.000Z', updated_at: '2026-12-16T10:00:00.000Z' };

test('reschedule sends booking.rescheduled with the old start and the new updated_at', async () => {
  wireReschedule(before, after);
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: after.scheduled_at }, protocol: 'https', get: () => 'api.test' }, r);
  await flushAll();
  expect(r.status).not.toHaveBeenCalled();
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.rescheduled', 'b1', {
    previousStart: '2098-12-01T05:00:00.000Z', changeKey: '2026-12-16T10:00:00.000Z',
  });
});

test('a host moving the booking also sends booking.rescheduled', async () => {
  wireReschedule(before, after);
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'h1' }, body: { scheduled_at: after.scheduled_at }, protocol: 'https', get: () => 'api.test' }, res());
  await flushAll();
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.rescheduled', 'b1', expect.objectContaining({ previousStart: before.scheduled_at }));
});

test('rescheduling an unpaid hold sends nothing', async () => {
  const unpaid = { ...before, payment_status: 'unpaid' };
  wireReschedule(unpaid, { ...unpaid, updated_at: after.updated_at });
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: after.scheduled_at }, protocol: 'https', get: () => 'api.test' }, r);
  expect(r.json).toHaveBeenCalledTimes(1);
  await flushAll();
  expect(enqueueBookingEvent).not.toHaveBeenCalled();
});

test('reschedule still answers 200 when enqueueBookingEvent rejects', async () => {
  enqueueBookingEvent.mockRejectedValueOnce(new Error('boom'));
  wireReschedule(before, after);
  const r = res();
  await rescheduleBooking({ params: { id: 'b1' }, user: { id: 'g1' }, body: { scheduled_at: after.scheduled_at }, protocol: 'https', get: () => 'api.test' }, r);
  await flushAll();
  expect(r.json).toHaveBeenCalledTimes(1);
  expect(r.status).not.toHaveBeenCalled();
});

// ── cancelBookingRecord ──
const wireCancel = () => mockFrom.mockImplementation(() => {
  const chain = {
    update: jest.fn(() => chain), eq: jest.fn(() => chain), select: jest.fn(() => chain),
    single: jest.fn(() => Promise.resolve({ data: { id: 'b1', status: 'cancelled' }, error: null })),
    maybeSingle: jest.fn(() => Promise.resolve({ data: { timezone: 'Asia/Kolkata' } })),
  };
  return chain;
});
const cancelRow = (payment_status) => ({
  id: 'b1', host_id: 'h1', guest_id: 'g1', payment_status, scheduled_at: '2099-01-01T05:00:00.000Z',
  services: { title: 'Intro', duration: 30 }, 'profiles!bookings_host_id_fkey': { id: 'h1' },
});

test.each(['paid', 'refunded'])('cancelling a %s booking sends booking.cancelled', async (ps) => {
  wireCancel();
  await cancelBookingRecord(cancelRow(ps), { cancelledBy: 'guest', actorUserId: 'g1' });
  await flushAll();
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.cancelled', 'b1', { cancelledBy: 'guest' });
});

test('cancelling an unpaid hold sends nothing', async () => {
  wireCancel();
  await cancelBookingRecord(cancelRow('unpaid'), { cancelledBy: 'guest', actorUserId: 'g1' });
  await flushAll();
  expect(enqueueBookingEvent).not.toHaveBeenCalled();
});

test('cancel still resolves when enqueueBookingEvent rejects', async () => {
  enqueueBookingEvent.mockRejectedValue(new Error('boom'));
  wireCancel();
  await expect(cancelBookingRecord(cancelRow('paid'), { cancelledBy: 'host', actorUserId: 'h1' })).resolves.toMatchObject({ id: 'b1' });
  await flushAll();
});

// ── expireStalePendingBookings: unpaid holds, never an event ──
test('the stale-hold reaper sends nothing', async () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  mockFrom.mockImplementation(() => {
    const chain = {
      update: jest.fn(() => chain), eq: jest.fn(() => chain), lt: jest.fn(() => chain), select: jest.fn(() => chain),
      limit: jest.fn(() => Promise.resolve({ data: [{ id: 'x' }], error: null })),
    };
    return chain;
  });
  await expect(expireStalePendingBookings()).resolves.toEqual({ expired: 1 });
  log.mockRestore();
  await flushAll();
  expect(enqueueBookingEvent).not.toHaveBeenCalled();
});

// ── admin updateBooking ──
const wireAdmin = (current, updated) => mockFrom.mockImplementation(() => {
  let wrote = false;
  const chain = {
    select: jest.fn(() => chain), eq: jest.fn(() => chain), update: jest.fn(() => { wrote = true; return chain; }),
    single: jest.fn(() => Promise.resolve(wrote ? { data: updated, error: null } : { data: current })),
  };
  return chain;
});
const adminCall = async (body) => {
  const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {}); const r = res(); await updateBooking({ params: { id: 'b1' }, body, user: { id: 'a1' } }, r); await flushAll(); errSpy.mockRestore(); return r; };

test('admin moving a paid booking into cancelled sends booking.cancelled by admin', async () => {
  wireAdmin({ status: 'confirmed', payment_status: 'paid' }, { id: 'b1', status: 'cancelled', payment_status: 'paid' });
  await adminCall({ status: 'cancelled' });
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.cancelled', 'b1', { cancelledBy: 'admin' });
});

test('admin cancelling a paid booking and setting its payment to unpaid in the same edit still sends booking.cancelled', async () => {
  wireAdmin({ status: 'confirmed', payment_status: 'paid' }, { id: 'b1', status: 'cancelled', payment_status: 'unpaid' });
  await adminCall({ status: 'cancelled', payment_status: 'unpaid' });
  expect(enqueueBookingEvent).toHaveBeenCalledWith('booking.cancelled', 'b1', { cancelledBy: 'admin' });
});

test('admin: unpaid, already-cancelled, other status and failed update send nothing', async () => {
  wireAdmin({ status: 'confirmed', payment_status: 'unpaid' }, { id: 'b1', status: 'cancelled', payment_status: 'unpaid' });
  await adminCall({ status: 'cancelled' });
  wireAdmin({ status: 'cancelled', payment_status: 'paid' }, { id: 'b1', status: 'cancelled', payment_status: 'paid' });
  await adminCall({ status: 'cancelled' });
  wireAdmin({ status: 'confirmed', payment_status: 'paid' }, { id: 'b1', status: 'completed', payment_status: 'paid' });
  await adminCall({ status: 'completed' });
  mockFrom.mockImplementation(() => {
    let wrote = false;
    const chain = { select: () => chain, eq: () => chain, update: () => { wrote = true; return chain; },
      single: () => Promise.resolve(wrote ? { data: null, error: { message: 'x' } } : { data: { status: 'confirmed', payment_status: 'paid' } }) };
    return chain;
  });
  await adminCall({ status: 'cancelled' });
  expect(enqueueBookingEvent).not.toHaveBeenCalled();
});
