'use strict';
/**
 * Product purchase security trio:
 *   - createProductOrder verifies the OTP before any money moves and bakes the
 *     verified buyer + the price-at-order into the Razorpay order notes.
 *   - verifyProductPayment trusts those notes (not the request body) for the
 *     buyer + amount, so the email is authoritative and a mid-checkout price
 *     edit can't change what's recorded. Idempotent on razorpay_order_id.
 *
 * Mock preamble mirrors verifyPaymentLoadStub.test.js so paymentController imports.
 */
// Seller gate (KYC PAN / GSTIN) is covered by sellerReadiness.test.js; ready here unless a test flips it.
const mockSeller = { ready: true, missing: [] };
jest.mock('../../services/payoutEligibility', () => ({ ...jest.requireActual('../../services/payoutEligibility'), sellerReadiness: jest.fn(async () => mockSeller) }));
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
jest.mock('../../utils/httpError', () => ({ safeError: (res, e) => res.status(500).json({ message: String((e && e.message) || e) }) }));
jest.mock('../../utils/hostOf', () => ({ hostOf: jest.fn() }));
jest.mock('../../utils/razorpaySignature', () => ({ verifySignature: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({ getKeySecret: jest.fn(), getKeyId: jest.fn(), getClient: jest.fn(), getWebhookSecret: jest.fn() }));
jest.mock('../../services/planService', () => ({ normalizeSlug: (s) => (s || '').toLowerCase(), isFreeSlug: (s) => ['starter','explorer','free','starter_legacy'].includes((s || '').toLowerCase().trim()), getPlan: jest.fn(), hostRate: jest.fn().mockResolvedValue(7) }));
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
// Run the deferred task inline so the email path is exercised in-test.
jest.mock('../../utils/background', () => ({ runInBackground: (label, fn) => { fn(); } }));
jest.mock('../../utils/otpStore', () => ({ verifyContact: jest.fn() }));
jest.mock('../../utils/productEmail', () => ({ sendProductDownloadEmail: jest.fn(), notifyProductWhatsApp: jest.fn() }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn() }));
jest.mock('../../services/invoiceService', () => ({ generateInvoice: jest.fn() }));
// Withholding is covered in productRoutePayouts.test.js; here it is zeroed (rates 0
// below) so these tests keep asserting the pre-withholding money shape.
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../../services/membershipCharges', () => ({ loadHostTaxContext: jest.fn(() => Promise.resolve({ host: {}, hasPan: true })) }));
jest.mock('../../services/routeAutoPayoutService', () => ({ createHeldTransferForSale: jest.fn(() => Promise.resolve({})) }));
jest.mock('../../lib/subscriptionPricing', () => ({
  cadencePrice: jest.fn(), cadenceGross: jest.fn(), cadencePeriodDays: jest.fn(),
  computeSwitch: jest.fn(), normCadence: jest.fn(),
}));

const { supabaseAdmin } = require('../../config/supabase');
const platformConfig = require('../../services/platformConfig');
const otpStore = require('../../utils/otpStore');
const razorpayConfig = require('../../services/razorpayConfig');
const { verifySignature } = require('../../utils/razorpaySignature');
const { sendProductDownloadEmail } = require('../../utils/productEmail');
const { postSafe } = require('../../services/ledger/postingService');
const { generateInvoice } = require('../../services/invoiceService');
const { createProductOrder, verifyProductPayment } = require('../../controllers/paymentController');

const res = () => {
  const r = {};
  r.status = jest.fn().mockReturnValue(r);
  r.json = jest.fn().mockReturnValue(r);
  return r;
};

beforeEach(() => {
  jest.clearAllMocks();
  razorpayConfig.getKeyId.mockResolvedValue('key_x');
  razorpayConfig.getKeySecret.mockResolvedValue('secret');
  platformConfig.getConfig.mockResolvedValue({ platformFee: 10, gstRate: 0.18, tdsRate: 0, tdsRateNoPan: 0, tcsRate: 0 });
  supabaseAdmin.rpc.mockResolvedValue({});
});

// ── createProductOrder ────────────────────────────────────────
describe('createProductOrder — OTP gate + order notes', () => {
  const product = { id: 'prod_1', title: 'Guide', price: 199, host_id: 'h1', is_active: true, file_url: 'h1/guide.pdf' };
  const ordersCreate = jest.fn().mockResolvedValue({ id: 'order_1', amount: 20900, currency: 'INR' });

  const wireProduct = () => {
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'products') {
        return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: product }) }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    });
    razorpayConfig.getClient.mockResolvedValue({ orders: { create: ordersCreate } });
  };

  test('rejects when the OTP is invalid — no order, no charge', async () => {
    otpStore.verifyContact.mockResolvedValue({ valid: false, reason: 'Invalid or expired code' });
    wireProduct();
    const r = res();
    await createProductOrder({ body: { product_id: 'prod_1', buyer_email: 'b@x.com', otp: '000000' }, ip: '1.1.1.1' }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    // Checkout shakes the code boxes on this tag alone: other refusals are not the code's fault.
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ field: 'otp' }));
    expect(ordersCreate).not.toHaveBeenCalled();
  });

  test('rejects a malformed email before touching the OTP store', async () => {
    wireProduct();
    const r = res();
    await createProductOrder({ body: { product_id: 'prod_1', buyer_email: 'not-an-email', otp: '123456' } }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(otpStore.verifyContact).not.toHaveBeenCalled();
  });

  test('valid OTP bakes the verified buyer + price snapshot into the order notes', async () => {
    otpStore.verifyContact.mockResolvedValue({ valid: true });
    wireProduct();
    const r = res();
    await createProductOrder({
      body: {
        product_id: 'prod_1', buyer_email: 'B@X.com', buyer_name: 'Bee', buyer_phone: '+91',
        buyer_address: '  12 Example Road  ', otp: '123456',
      },
    }, r);

    expect(otpStore.verifyContact).toHaveBeenCalledWith({ email: 'b@x.com', phone: '+91', otp: '123456' });
    expect(ordersCreate).toHaveBeenCalledTimes(1);
    const notes = ordersCreate.mock.calls[0][0].notes;
    expect(notes).toMatchObject({
      product_id: 'prod_1', product_price: 199, platform_fee: 0, platform_fee_gst: 0,
      buyer_email: 'b@x.com', buyer_name: 'Bee', buyer_phone: '+91', buyer_address: '12 Example Road',
    });
    // No platform fee on digital goods (pricing v2): the order is the listed price.
    expect(ordersCreate.mock.calls[0][0].amount).toBe(19900);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ razorpay_order_id: 'order_1' }));
  });

  test('host without approved KYC/PAN → 403, guest-safe message, no order', async () => {
    otpStore.verifyContact.mockResolvedValue({ valid: true });
    wireProduct();
    mockSeller.ready = false;
    const r = res();
    try {
      await createProductOrder({ body: { product_id: 'prod_1', buyer_email: 'b@x.com', otp: '123456' } }, r);
    } finally { mockSeller.ready = true; }
    expect(r.status).toHaveBeenCalledWith(403);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: "This creator isn't accepting payments yet.", code: 'seller_not_ready' }));
    expect(ordersCreate).not.toHaveBeenCalled();
  });

  test('free products are rejected (paid path only)', async () => {
    otpStore.verifyContact.mockResolvedValue({ valid: true });
    supabaseAdmin.from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { ...product, price: 0 } }) }) }),
    }));
    razorpayConfig.getClient.mockResolvedValue({ orders: { create: ordersCreate } });
    const r = res();
    await createProductOrder({ body: { product_id: 'prod_1', buyer_email: 'b@x.com', otp: '123456' } }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(ordersCreate).not.toHaveBeenCalled();
  });

  test('a product with no file is not sold (buyer would pay for a dead link)', async () => {
    otpStore.verifyContact.mockResolvedValue({ valid: true });
    supabaseAdmin.from.mockImplementation(() => ({
      select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: { ...product, file_url: null } }) }) }),
    }));
    razorpayConfig.getClient.mockResolvedValue({ orders: { create: ordersCreate } });
    const r = res();
    await createProductOrder({ body: { product_id: 'prod_1', buyer_email: 'b@x.com', otp: '123456' } }, r);
    expect(r.status).toHaveBeenCalledWith(400);
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ code: 'product_no_file' }));
    expect(ordersCreate).not.toHaveBeenCalled();
  });
});

// ── verifyProductPayment ──────────────────────────────────────
describe('verifyProductPayment — trusts order notes', () => {
  // Live price is 50, but the order was created at 199. The recorded amount must
  // follow the order (what was charged), not the current price.
  const liveProduct = {
    id: 'prod_1', price: 50, host_id: 'h1', title: 'Guide',
    profiles: { username: 'john', name: 'John' },
  };
  const goodNotes = {
    product_id: 'prod_1', product_price: 199, platform_fee: 10,
    buyer_email: 'buyer@x.com', buyer_name: 'Bee', buyer_phone: '+91',
  };

  const wire = ({ notes = goodNotes, amount = 20900, existing = null, fee = null, tax = 0 } = {}) => {
    let inserted;
    supabaseAdmin.from.mockImplementation((table) => {
      if (table === 'products') {
        return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: liveProduct }) }) }) };
      }
      if (table === 'product_purchases') {
        return {
          select: () => ({ eq: () => ({ limit: () => ({ maybeSingle: () => Promise.resolve({ data: existing }) }) }) }),
          insert: (p) => { inserted = p; return { select: () => ({ single: () => Promise.resolve({ data: { id: 'pp1', ...p } }) }) }; },
        };
      }
      throw new Error(`unexpected table ${table}`);
    });
    const client = { orders: { fetch: jest.fn().mockResolvedValue({ id: 'order_1', amount, notes }) } };
    // Add payments.fetch only when a fee is supplied — otherwise materialize's
    // best-effort fetch fails and records a 0 gateway fee (the default path).
    if (fee != null) client.payments = { fetch: jest.fn().mockResolvedValue({ fee, tax }) };
    razorpayConfig.getClient.mockResolvedValue(client);
    verifySignature.mockReturnValue(true);
    return () => inserted;
  };

  const reqBody = {
    product_id: 'prod_1',
    razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig',
  };

  test('records amount_paid from the order snapshot, not the live price', async () => {
    const getInserted = wire();
    const r = res();
    await verifyProductPayment({ body: reqBody, ip: '1.1.1.1' }, r);

    const inserted = getInserted();
    expect(inserted.amount_paid).toBe(199);   // snapshot, not the live 50
    expect(inserted.platform_fee).toBe(10);
    expect(inserted.buyer_email).toBe('buyer@x.com'); // from notes, not body
    expect(inserted.payment_status).toBe('paid');
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Payment verified' }));
  });

  test('uses the verified order billing address when generating the invoice', async () => {
    wire({ notes: { ...goodNotes, buyer_address: '12 Example Road' } });
    const r = res();
    await verifyProductPayment({ body: { ...reqBody, buyer_address: 'Untrusted replacement' } }, r);
    expect(generateInvoice).toHaveBeenCalledWith(expect.objectContaining({
      buyer: expect.objectContaining({ address: '12 Example Road' }),
    }));
  });

  test('emails the secure download link on a fresh purchase', async () => {
    wire();
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);
    expect(sendProductDownloadEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'buyer@x.com', productId: 'prod_1', username: 'john',
    }));
  });

  test('rejects when the order was created for a different product', async () => {
    wire({ notes: { ...goodNotes, product_id: 'OTHER' } });
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('rejects when the captured amount does not match the snapshot', async () => {
    wire({ amount: 9900 }); // expected 20900
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('idempotent: an existing purchase for the order returns its token, no re-insert', async () => {
    const getInserted = wire({ existing: { id: 'pp0', download_token: 'tok-existing' } });
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);
    expect(getInserted()).toBeUndefined();
    expect(sendProductDownloadEmail).not.toHaveBeenCalled();
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ download_token: 'tok-existing' }));
  });

  test('bad signature is rejected before any DB work', async () => {
    wire();
    verifySignature.mockReturnValue(false);
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);
    expect(r.status).toHaveBeenCalledWith(400);
  });

  test('snapshots the (platform-borne) gateway fee and posts PRODUCT_PAYMENT to the ledger', async () => {
    // Razorpay returns fee 1204 paise (incl 184 tax) = ₹12.04 gateway.
    const getInserted = wire({ fee: 1204, tax: 184 });
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);

    const inserted = getInserted();
    expect(inserted.razorpay_fee_actual).toBe(10.2);   // fee excl tax
    expect(inserted.razorpay_tax_actual).toBe(1.84);
    expect(inserted.customer_total).toBe(209);          // price 199 + fee 10
    expect(inserted.vendor_amount).toBe(199);           // all-in: gateway is platform-borne
    expect(postSafe).toHaveBeenCalledWith(expect.objectContaining({
      sourceType: 'PRODUCT_PAYMENT', sourceId: 'pp1',
    }));
  });
  // Pricing v2 §2 / acceptance test 5: no fee, commission at the rate fixed at
  // checkout (order notes). ₹499 at Starter's 12% → ₹59.88 (₹50.75 + ₹9.13 GST);
  // all-in, the host nets exactly ₹439.12 (gateway is platform-borne).
  test('pricing v2: commission from the order notes, snapshotted, ledger balanced', async () => {
    const notes = { product_id: 'prod_1', product_price: 499, platform_fee: 0, platform_fee_gst: 0,
      commission_pct: 12, buyer_email: 'buyer@x.com', buyer_name: 'Bee', buyer_phone: '+91' };
    const getInserted = wire({ notes, amount: 49900, fee: 1178, tax: 180 });
    const r = res();
    await verifyProductPayment({ body: reqBody }, r);

    const inserted = getInserted();
    expect(inserted.customer_total).toBe(499);           // the buyer pays the listed price
    expect(inserted.commission_percentage).toBe(12);
    expect(inserted.commission_applied).toBe(59.88);
    expect(inserted.commission_gst).toBe(9.13);
    expect(inserted.commission_taxable).toBe(50.75);
    expect(inserted.vendor_amount).toBe(439.12);         // 499 − 59.88
    const { template } = postSafe.mock.calls[0][0];
    const total = (side) => Math.round(template.lines.reduce((t, l) => t + l[side], 0) * 100);
    expect(total('debit')).toBe(total('credit'));
  });

  // Commission tax invoice (BAS → host): one per sale with commission, keyed on the
  // purchase id under its own source type. supabase 'profiles' is unwired here, so the
  // host name falls back to 'Host' — the invoice still mints (best-effort lookup).
  test('a sale with commission mints exactly one commission invoice to the host', async () => {
    const notes = { product_id: 'prod_1', product_price: 499, platform_fee: 0, platform_fee_gst: 0,
      commission_pct: 12, buyer_email: 'buyer@x.com', buyer_name: 'Bee', buyer_phone: '+91' };
    wire({ notes, amount: 49900, fee: 1178, tax: 180 });
    await verifyProductPayment({ body: reqBody }, res());
    const com = generateInvoice.mock.calls.map((c) => c[0]).filter((a) => a.sourceType === 'commission_product');
    expect(com).toHaveLength(1);
    expect(com[0]).toEqual(expect.objectContaining({ sourceId: 'pp1', paymentId: 'pay_1', taxableValue: 50.75, gstAmount: 9.13 }));
    expect(com[0].buyer.name).toBe('Host');                // the host, never the buyer
    // Fee-free sale: no 'product' platform-fee invoice alongside it.
    expect(generateInvoice.mock.calls.filter((c) => c[0].sourceType === 'product')).toHaveLength(0);
  });

  test('a sale without commission mints no commission invoice', async () => {
    wire();                                               // goodNotes: no commission_pct
    await verifyProductPayment({ body: reqBody }, res());
    expect(generateInvoice.mock.calls.filter((c) => c[0].sourceType === 'commission_product')).toHaveLength(0);
  });

  test('a replayed verify for an existing purchase mints nothing again', async () => {
    wire({ existing: { id: 'pp0', download_token: 'tok-existing' }, notes: { ...goodNotes, commission_pct: 12 } });
    await verifyProductPayment({ body: reqBody }, res());
    expect(generateInvoice).not.toHaveBeenCalled();
  });

  test('an order created before pricing v2 (no commission_pct in notes) takes no commission', async () => {
    const getInserted = wire({ fee: 1204, tax: 184 });   // goodNotes: no commission_pct
    await verifyProductPayment({ body: reqBody }, res());
    expect(getInserted().commission_applied).toBe(0);
    expect(getInserted().vendor_amount).toBe(199);
  });
});
