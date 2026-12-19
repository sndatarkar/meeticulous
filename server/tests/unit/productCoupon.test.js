'use strict';
/**
 * Product coupons + signed-in checkout (v3.256 product system).
 * The server prices the order: a valid host coupon lowers what Razorpay charges
 * and the product_price commission/withholding read back; the list price and
 * coupon ride in the notes. A full-discount code is refused (Razorpay can't
 * charge ₹0), and a signed-in buyer skips the WhatsApp code.
 */
const mockSeller = { ready: true, missing: [] };
jest.mock('../../services/payoutEligibility', () => ({ ...jest.requireActual('../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../utils/httpError', () => ({ safeError: (res, e) => res.status(500).json({ message: String((e && e.message) || e) }) }));
jest.mock('../../utils/hostOf', () => ({ hostOf: jest.fn() }));
jest.mock('../../utils/razorpaySignature', () => ({ verifySignature: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({ getKeySecret: jest.fn(), getKeyId: jest.fn(), getClient: jest.fn(), getWebhookSecret: jest.fn() }));
jest.mock('../../services/planService', () => ({ normalizeSlug: (s) => (s || '').toLowerCase(), isFreeSlug: () => false, getPlan: jest.fn(), hostRate: jest.fn().mockResolvedValue(12) }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/razorpaySubscriptions', () => ({ getClient: jest.fn() }));
jest.mock('../../services/subscriptionService', () => ({ activateFromSubscription: jest.fn() }));
jest.mock('../../services/bookingCapture', () => ({ finalizeBookingCapture: jest.fn() }));
jest.mock('../../utils/sendEmail', () => jest.fn());
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn() }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn() }));
jest.mock('../../utils/cryptoTokens', () => ({ decrypt: jest.fn((v) => v) }));
jest.mock('../../utils/profileSecrets', () => ({}));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn(), resolveGuestId: jest.fn(() => 'guest') }));
jest.mock('../../utils/trackServer', () => ({ trackServer: jest.fn() }));
jest.mock('../../utils/background', () => ({ runInBackground: (label, fn) => { fn(); } }));
jest.mock('../../utils/otpStore', () => ({ verifyContact: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../../services/couponService', () => ({ validate: jest.fn(), redeem: jest.fn(), computeDiscount: jest.fn() }));
jest.mock('../../lib/subscriptionPricing', () => ({ cadencePrice: jest.fn(), cadenceGross: jest.fn(), cadencePeriodDays: jest.fn(), computeSwitch: jest.fn(), normCadence: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const platformConfig = require('../../services/platformConfig');
const otpStore = require('../../utils/otpStore');
const razorpayConfig = require('../../services/razorpayConfig');
const featureFlags = require('../../services/featureFlags');
const couponService = require('../../services/couponService');
const { createProductOrder } = require('../../controllers/paymentController');

const res = () => { const r = {}; r.status = jest.fn().mockReturnValue(r); r.json = jest.fn().mockReturnValue(r); return r; };
const product = { id: 'prod_1', title: 'Guide', price: 400, host_id: 'h1', is_active: true, file_url: 'h1/guide.pdf' };
const ordersCreate = jest.fn().mockResolvedValue({ id: 'order_1', amount: 30000, currency: 'INR' });
const body = (extra = {}) => ({ product_id: 'prod_1', buyer_email: 'b@x.com', buyer_name: 'Bee', buyer_phone: '+91 98765 43210', otp: '123456', ...extra });

beforeEach(() => {
  jest.clearAllMocks();
  razorpayConfig.getKeyId.mockResolvedValue('key_x');
  razorpayConfig.getClient.mockResolvedValue({ orders: { create: ordersCreate } });
  platformConfig.getConfig.mockResolvedValue({ platformFee: 10, gstRate: 0.18, tdsRate: 0, tdsRateNoPan: 0, tcsRate: 0 });
  otpStore.verifyContact.mockResolvedValue({ valid: true });
  featureFlags.isFeatureEnabled.mockResolvedValue(true);
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'products') return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: product }) }) }) };
    throw new Error(`unexpected table ${table}`);
  });
});

test('a valid coupon lowers the Razorpay amount and the product_price in the notes', async () => {
  couponService.validate.mockResolvedValue({ ok: true, discount: 100, coupon: { id: 'cpn_1' } });
  const r = res();
  await createProductOrder({ body: body({ coupon_code: 'SAVE100' }) }, r);
  expect(couponService.validate).toHaveBeenCalledWith('SAVE100', { hostId: 'h1', servicePrice: 400 });
  const call = ordersCreate.mock.calls[0][0];
  expect(call.amount).toBe(30000);
  expect(call.notes).toMatchObject({ product_price: 300, list_price: 400, coupon_id: 'cpn_1', discount_amount: 100, commission_pct: 12 });
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ product_price: 300, list_price: 400, discount_amount: 100, total: 300 }));
});

test('an invalid coupon is refused before any order is created', async () => {
  couponService.validate.mockResolvedValue({ ok: false, reason: 'Code expired' });
  const r = res();
  await createProductOrder({ body: body({ coupon_code: 'OLD' }) }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Code expired', field: 'coupon_code' }));
  expect(ordersCreate).not.toHaveBeenCalled();
});

test('a code that would make the product free is refused (Razorpay cannot charge ₹0)', async () => {
  couponService.validate.mockResolvedValue({ ok: true, discount: 400, coupon: { id: 'cpn_2' } });
  const r = res();
  await createProductOrder({ body: body({ coupon_code: 'FREE' }) }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(ordersCreate).not.toHaveBeenCalled();
});

test('coupons flag off → a code is refused, no order', async () => {
  featureFlags.isFeatureEnabled.mockImplementation(async (k) => k !== 'coupons');
  const r = res();
  await createProductOrder({ body: body({ coupon_code: 'SAVE100' }) }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(couponService.validate).not.toHaveBeenCalled();
  expect(ordersCreate).not.toHaveBeenCalled();
});

test('no coupon → full list price, no coupon fields in the notes', async () => {
  const r = res();
  await createProductOrder({ body: body() }, r);
  const call = ordersCreate.mock.calls[0][0];
  expect(call.amount).toBe(40000);
  expect(call.notes.product_price).toBe(400);
  expect(call.notes.coupon_id).toBeUndefined();
});

test('a signed-in buyer skips the WhatsApp code and is carried in the notes', async () => {
  const r = res();
  await createProductOrder({ user: { id: 'u_9' }, body: body({ otp: undefined }) }, r);
  expect(otpStore.verifyContact).not.toHaveBeenCalled();
  expect(ordersCreate.mock.calls[0][0].notes.buyer_id).toBe('u_9');
});

test('a guest still needs a valid code', async () => {
  otpStore.verifyContact.mockResolvedValue({ valid: false, reason: 'Invalid or expired code' });
  const r = res();
  await createProductOrder({ body: body() }, r);
  expect(r.status).toHaveBeenCalledWith(400);
  expect(ordersCreate).not.toHaveBeenCalled();
});
