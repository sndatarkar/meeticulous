jest.mock('../../config/google', () => ({ updateCalendarEvent: jest.fn().mockResolvedValue({}), createCalendarEvent: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../utils/cryptoTokens', () => ({ decryptToken: (v) => v, decrypt: (v) => v }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
const mockPost = jest.fn().mockResolvedValue('je1');
jest.mock('../../services/ledger/postingService', () => ({ post: (...a) => mockPost(...a), postSafe: jest.fn() }));
const mockVerifySignature = jest.fn().mockReturnValue(true);
jest.mock('../../utils/razorpaySignature', () => ({ verifySignature: (...a) => mockVerifySignature(...a) }));
jest.mock('../../services/razorpayConfig', () => ({
  getKeySecret: jest.fn().mockResolvedValue('test-secret'),
  getClient: jest.fn(),
}));

const featureFlags = require('../../services/featureFlags');
const razorpayConfig = require('../../services/razorpayConfig');
const mockFrom = jest.fn();
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: (...a) => mockFrom(...a) } }));
const { rescheduleBooking } = require('../../controllers/bookingController');

const res = () => { const r = {}; r.status = jest.fn(() => r); r.json = jest.fn(() => r); return r; };
const future = '2099-01-01T05:00:00.000Z';
const req = (body) => ({ params: { id: 'b1' }, user: { id: 'g1' }, body, protocol: 'http', get: () => 'localhost' });
const mk = (count, fee) => ({
  id: 'b1', host_id: 'h1', guest_id: 'g1', status: 'confirmed', reschedule_count: count,
  scheduled_at: '2098-12-01T05:00:00.000Z', services: { duration: 30, grace_period_minutes: 10 },
  google_event_id: null,
  // plan: premium — guest self-reschedule is a Pro perk of the host (pricing v2 §4 item 7).
  'profiles!bookings_host_id_fkey': { id: 'h1', reschedule_fee: fee, plan: 'premium' },
});
const wire = (b) => mockFrom.mockImplementation((table) => {
  const c = {};
  c.select = jest.fn(() => c);
  c.eq = jest.fn(() => c);
  c.neq = jest.fn(() => c);
  c.gte = jest.fn(() => c);
  c.lte = jest.fn(() => c);
  c.limit = jest.fn(() => c);
  c.order = jest.fn(() => c);
  c.update = jest.fn(() => c);
  // For reschedule_payments: insert returns a row (so rfRow.id works); select returns null (idempotency pre-check: no prior payment)
  c.insert = jest.fn(() => {
    const ins = {};
    ins.select = jest.fn(() => ins);
    ins.single = jest.fn().mockResolvedValue({ data: { id: 'rf-row-1' }, error: null });
    return ins;
  });
  if (table === 'reschedule_payments') {
    // idempotency pre-check: no prior payment → let the reschedule proceed
    c.single = jest.fn().mockResolvedValue({ data: null, error: null });
    c.maybeSingle = jest.fn().mockResolvedValue({ data: null });
  } else {
    c.single = jest.fn().mockResolvedValue({ data: b, error: null });
    c.maybeSingle = jest.fn().mockResolvedValue({ data: { timezone: 'Asia/Kolkata', buffer_minutes: 0 } });
  }
  c.then = (resolve) => resolve({ data: [], error: null });
  return c;
});

// Default rzpClient: orders.fetch returns an order that matches booking 'b1' with fee=10
const mockRzpOrderFetch = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  mockRzpOrderFetch.mockResolvedValue({ id: 'o', amount: 1000, notes: { booking_id: 'b1', kind: 'reschedule_fee' } });
  razorpayConfig.getClient.mockResolvedValue({ orders: { fetch: mockRzpOrderFetch } });
});

test('1st guest reschedule is free even if vendor fee=10', async () => {
  wire(mk(0, 10));
  const r = res();
  await rescheduleBooking(req({ scheduled_at: future }), r);
  expect(r.status).not.toHaveBeenCalledWith(402);
  expect(mockPost).not.toHaveBeenCalled();
});

test('2nd reschedule with fee=10 and no payment → 402', async () => {
  wire(mk(1, 10));
  const r = res();
  await rescheduleBooking(req({ scheduled_at: future }), r);
  expect(r.status).toHaveBeenCalledWith(402);
});

test('2nd reschedule with fee=10 + valid payment → posts ledger', async () => {
  wire(mk(1, 10));
  const r = res();
  await rescheduleBooking(req({ scheduled_at: future, fee_payment_id: 'p', fee_order_id: 'o', fee_signature: 's' }), r);
  expect(mockVerifySignature).toHaveBeenCalled();
  expect(mockPost).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'RESCHEDULE_FEE' }));
});

test('2nd reschedule but reschedule_fee flag off → free', async () => {
  featureFlags.isFeatureEnabled.mockImplementation((k) => Promise.resolve(k !== 'reschedule_fee'));
  wire(mk(1, 10));
  const r = res();
  await rescheduleBooking(req({ scheduled_at: future }), r);
  expect(r.status).not.toHaveBeenCalledWith(402);
  expect(mockPost).not.toHaveBeenCalled();
});

// Audit F20: a Starter host's guest cannot reschedule (GUEST_RESCHEDULE_PRO_ONLY), so the
// fee order must refuse too, or the guest pays and is then refused.
describe('createRescheduleFeeOrder follows the host plan', () => {
  const { createRescheduleFeeOrder } = require('../../controllers/paymentController');
  const feeBooking = (host) => ({ id: 'b1', guest_id: 'g1', reschedule_count: 1, 'profiles!bookings_host_id_fkey': { reschedule_fee: 10, ...host } });

  test('Starter host → 403 GUEST_RESCHEDULE_PRO_ONLY, no order', async () => {
    const create = jest.fn();
    razorpayConfig.getClient.mockResolvedValue({ orders: { create } });
    wire(feeBooking({ plan: 'free', plan_expires_at: null }));
    const r = res();
    await createRescheduleFeeOrder({ body: { booking_id: 'b1' }, user: { id: 'g1' } }, r);
    expect(r.status).toHaveBeenCalledWith(403);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'GUEST_RESCHEDULE_PRO_ONLY' }));
    expect(create).not.toHaveBeenCalled();
  });

  test('expired Pro host → refused the same way', async () => {
    const create = jest.fn();
    razorpayConfig.getClient.mockResolvedValue({ orders: { create } });
    wire(feeBooking({ plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z' }));
    const r = res();
    await createRescheduleFeeOrder({ body: { booking_id: 'b1' }, user: { id: 'g1' } }, r);
    expect(r.status).toHaveBeenCalledWith(403);
    expect(create).not.toHaveBeenCalled();
  });

  test('live Pro host → the order is created', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'order_1', amount: 1000, currency: 'INR' });
    razorpayConfig.getClient.mockResolvedValue({ orders: { create, all: jest.fn().mockResolvedValue({ items: [] }) } });
    razorpayConfig.getKeyId = jest.fn().mockResolvedValue('k');
    wire(feeBooking({ plan: 'premium', plan_expires_at: '2099-01-01T00:00:00Z' }));
    const r = res();
    await createRescheduleFeeOrder({ body: { booking_id: 'b1' }, user: { id: 'g1' } }, r);
    expect(create).toHaveBeenCalled();
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ razorpay_order_id: 'order_1' }));
  });
});
