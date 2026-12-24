/**
 * A guest must never pay the reschedule fee and lose the slot, or pay it twice.
 *  - the fee order is refused when the chosen time is already gone (nothing is charged)
 *  - a fee that was paid but never used covers the next try
 */
jest.mock('../../config/google', () => ({ updateCalendarEvent: jest.fn().mockResolvedValue({}), createCalendarEvent: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../../utils/cryptoTokens', () => ({ decryptToken: (v) => v, decrypt: (v) => v }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../services/ledger/postingService', () => ({ post: jest.fn().mockResolvedValue('je1'), postSafe: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({ getKeySecret: jest.fn().mockResolvedValue('secret'), getKeyId: jest.fn().mockResolvedValue('key'), getClient: jest.fn() }));
jest.mock('../../services/availabilityService', () => ({ ...jest.requireActual('../../services/availabilityService'), validateSlot: jest.fn() }));
const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));

const razorpayConfig = require('../../services/razorpayConfig');
const availabilityService = require('../../services/availabilityService');
const { createRescheduleFeeOrder } = require('../../controllers/paymentController');
const { rescheduleBooking } = require('../../controllers/bookingController');

const NEW_TIME = '2099-01-01T05:00:00.000Z';
const BOOKING_ID = '11111111-2222-3333-4444-555555555555';
const paidOrder = { id: 'order_paid', status: 'paid', amount: 1000, notes: { booking_id: BOOKING_ID, kind: 'reschedule_fee' } };
const captured = { id: 'pay_1', status: 'captured', amount: 1000, amount_refunded: 0 };

let booking, usedPayments, writes, orders;
const mkRes = () => { const r = { code: 200 }; r.status = jest.fn((c) => { r.code = c; return r; }); r.json = jest.fn((b) => { r.body = b; return r; }); return r; };

beforeEach(() => {
  usedPayments = []; writes = [];
  booking = {
    id: BOOKING_ID, host_id: 'h1', guest_id: 'g1', status: 'confirmed', reschedule_count: 1,
    scheduled_at: '2098-12-01T05:00:00.000Z', services: { duration: 30, grace_period_minutes: 10 }, google_event_id: null,
    'profiles!bookings_host_id_fkey': { id: 'h1', reschedule_fee: 10, plan: 'premium' },
  };
  mockFrom.mockImplementation((table) => {
    const c = {}; let wantedPayment = null;
    ['select', 'neq', 'gte', 'lte', 'lt', 'limit', 'order'].forEach((m) => { c[m] = () => c; });
    c.eq = (col, v) => { if (col === 'razorpay_payment_id') wantedPayment = v; return c; };
    c.update = (v) => { writes.push({ table, v }); return c; };
    c.insert = (v) => { writes.push({ table, v }); return { select: () => ({ single: async () => ({ data: { id: 'row' }, error: null }) }), then: (ok) => ok({ data: null, error: null }) }; };
    c.single = async () => ({ data: table === 'bookings' ? booking : null, error: null });
    c.maybeSingle = async () => ({ data: table === 'reschedule_payments' ? (usedPayments.includes(wantedPayment) ? { id: 'rp1' } : null) : { timezone: 'Asia/Kolkata' } });
    c.then = (ok) => ok({ data: [], error: null });
    return c;
  });
  orders = {
    all: jest.fn().mockResolvedValue({ items: [] }),
    create: jest.fn().mockResolvedValue({ id: 'order_new', amount: 1000, currency: 'INR' }),
    fetchPayments: jest.fn().mockResolvedValue({ items: [captured] }),
    fetch: jest.fn(),
  };
  razorpayConfig.getClient.mockResolvedValue({ orders });
  availabilityService.validateSlot.mockResolvedValue({ ok: true });
});

const askForOrder = async (body = {}) => {
  const r = mkRes();
  await createRescheduleFeeOrder({ body: { booking_id: BOOKING_ID, scheduled_at: NEW_TIME, ...body }, user: { id: 'g1' } }, r);
  return r;
};
const move = async (body = {}) => {
  const r = mkRes();
  await rescheduleBooking({ params: { id: BOOKING_ID }, user: { id: 'g1' }, body: { scheduled_at: NEW_TIME, ...body }, protocol: 'http', get: () => 'localhost' }, r);
  return r;
};
const moved = () => writes.some((w) => w.table === 'bookings' && w.v.scheduled_at === NEW_TIME);

describe('fee order', () => {
  test('is refused with 409 when the chosen time is gone, so nothing is charged', async () => {
    availabilityService.validateSlot.mockResolvedValue({ ok: false, reason: 'This time slot is no longer available. Please choose another.' });
    const r = await askForOrder();
    expect(r.code).toBe(409);
    expect(orders.create).not.toHaveBeenCalled();
  });

  test('is refused when the session has already started', async () => {
    booking.scheduled_at = '2020-01-01T05:00:00.000Z';
    const r = await askForOrder();
    expect(r.code).toBe(409);
    expect(orders.create).not.toHaveBeenCalled();
  });

  test('is refused when the booking is cancelled', async () => {
    booking.status = 'cancelled';
    const r = await askForOrder();
    expect(r.code).toBe(409);
    expect(orders.create).not.toHaveBeenCalled();
  });

  // supabase-js returns the host under `profiles`, not the hinted key (see utils/hostOf.js).
  // Reading only the hinted key made every host look like Starter, so every guest got a 403.
  test('is created when the host comes back under the key the database really uses', async () => {
    booking.profiles = booking['profiles!bookings_host_id_fkey'];
    delete booking['profiles!bookings_host_id_fkey'];
    const r = await askForOrder();
    expect(r.code).toBe(200);
    expect(r.body).toMatchObject({ razorpay_order_id: 'order_new', fee: 10 });
  });

  test('is created when the time is free and nothing was paid before', async () => {
    const r = await askForOrder();
    expect(r.body).toMatchObject({ razorpay_order_id: 'order_new', fee: 10 });
  });

  test('still works for an older client that does not send the time', async () => {
    const r = await askForOrder({ scheduled_at: undefined });
    expect(r.body).toMatchObject({ razorpay_order_id: 'order_new' });
  });

  test('is not created when an earlier fee was paid but never used', async () => {
    orders.all.mockResolvedValue({ items: [paidOrder] });
    const r = await askForOrder();
    expect(r.body).toEqual({ already_paid: true, fee: 10 });
    expect(orders.create).not.toHaveBeenCalled();
  });

  test('is created again when the earlier fee was already used for a move', async () => {
    orders.all.mockResolvedValue({ items: [paidOrder] });
    usedPayments = ['pay_1'];
    const r = await askForOrder();
    expect(r.body).toMatchObject({ razorpay_order_id: 'order_new' });
  });

  test('does not risk a second charge when earlier payments cannot be checked', async () => {
    orders.all.mockRejectedValue(new Error('razorpay down'));
    const r = await askForOrder();
    expect(r.code).toBe(500);
    expect(orders.create).not.toHaveBeenCalled();
  });
});

describe('moving with a fee that was already paid', () => {
  test('an unused payment covers the move, even without the checkout details', async () => {
    orders.all.mockResolvedValue({ items: [paidOrder] });
    const r = await move();
    expect(r.code).toBe(200);
    expect(moved()).toBe(true);
    expect(writes).toContainEqual({ table: 'reschedule_payments', v: expect.objectContaining({ razorpay_payment_id: 'pay_1', razorpay_order_id: 'order_paid', amount: 10 }) });
  });

  test.each([
    ['belongs to another booking', { ...paidOrder, notes: { booking_id: 'other', kind: 'reschedule_fee' } }, captured],
    ['is for a different amount', { ...paidOrder, amount: 500 }, captured],
    ['is not a reschedule fee', { ...paidOrder, notes: { booking_id: BOOKING_ID } }, captured],
    ['was never completed', { ...paidOrder, status: 'attempted' }, { ...captured, status: 'failed' }],
    ['was refunded', paidOrder, { ...captured, status: 'refunded', amount_refunded: 1000 }],
    ['was partly refunded', paidOrder, { ...captured, amount_refunded: 500 }],
  ])('asks for the fee when the earlier payment %s', async (_n, order, payment) => {
    orders.all.mockResolvedValue({ items: [order] });
    orders.fetchPayments.mockResolvedValue({ items: [payment] });
    const r = await move();
    expect(r.code).toBe(402);
    expect(moved()).toBe(false);
  });

  test('one payment never covers two moves', async () => {
    orders.all.mockResolvedValue({ items: [paidOrder] });
    usedPayments = ['pay_1'];
    const r = await move();
    expect(r.code).toBe(402);
    expect(moved()).toBe(false);
  });

  test('a clash after paying leaves the payment unused, ready for the next try', async () => {
    orders.all.mockResolvedValue({ items: [paidOrder] });
    availabilityService.validateSlot.mockResolvedValueOnce({ ok: false, reason: 'This time slot is no longer available. Please choose another.' });
    expect((await move()).code).toBe(409);
    expect(writes.some((w) => w.table === 'reschedule_payments')).toBe(false);
    expect((await move()).code).toBe(200);
  });
});
