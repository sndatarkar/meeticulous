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
jest.mock('../../utils/otpStore', () => ({ verify: jest.fn() }));
jest.mock('../../utils/productEmail', () => ({ sendProductDownloadEmail: jest.fn() }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn() }));
jest.mock('../../services/invoiceService', () => ({ generateInvoice: jest.fn() }));
jest.mock('../../lib/subscriptionPricing', () => ({
  cadencePrice: jest.fn(), cadenceGross: jest.fn(), cadencePeriodDays: jest.fn(),
  computeSwitch: jest.fn(), normCadence: jest.fn(),
}));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/membershipCharges', () => ({ loadHostTaxContext: jest.fn() }));
jest.mock('../../services/routeAutoPayoutService', () => ({
  createHeldTransferForSale: jest.fn(() => Promise.resolve({ ok: true })),
  reverseHeld: jest.fn(() => Promise.resolve({ ok: true, reversed: true })),
  reverseByPaymentId: jest.fn(() => Promise.resolve({ ok: true, reversed: true })),
}));

/**
 * Route payouts for digital product sales — the product surface:
 *   1. capture withholds TDS/TCS with the booking/membership engine, stores it,
 *      and vendor_amount is net of it (ledger carries the legs);
 *   2. a NEW purchase hands its held transfer to the Route rail (never a reused one);
 *   3. a full refund reverses the held transfer; a partial one leaves it for an admin.
 *
 * Fixture rates are deliberately NON-statutory (see CLAUDE.md "Withholding"): the
 * statutory rates are asserted only in pricingEngineWithholding.test.js.
 */
const { supabaseAdmin } = require('../../config/supabase');
const platformConfig = require('../../services/platformConfig');
const razorpayConfig = require('../../services/razorpayConfig');
const { verifySignature } = require('../../utils/razorpaySignature');
const { postSafe } = require('../../services/ledger/postingService');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { loadHostTaxContext } = require('../../services/membershipCharges');
const route = require('../../services/routeAutoPayoutService');
const { resolveWithholding } = require('../../lib/pricingEngine');
const { verifyProductPayment, markPurchaseRefunded } = require('../../controllers/paymentController');

const CFG = { platformFee: 10, gstRate: 0.18, tdsRate: 0.02, tdsRateNoPan: 0.1, tcsRate: 0.03, tdsThresholdIndividual: 1 };
const res = () => { const r = {}; r.status = jest.fn().mockReturnValue(r); r.json = jest.fn().mockReturnValue(r); return r; };
const flush = () => new Promise((r) => setImmediate(r));

const product = { id: 'prod_1', price: 1000, host_id: 'h1', title: 'Guide', profiles: { username: 'john', name: 'John' } };
const notes = { product_id: 'prod_1', product_price: 1000, platform_fee: 0, platform_fee_gst: 0, commission_pct: 0,
  buyer_email: 'b@x.com', buyer_name: 'Bee', buyer_phone: '+91' };
const body = { product_id: 'prod_1', razorpay_order_id: 'order_1', razorpay_payment_id: 'pay_1', razorpay_signature: 'sig' };

let inserts;
const wire = ({ existing = null, missing = [] } = {}) => {
  inserts = [];
  supabaseAdmin.from.mockImplementation((table) => {
    if (table === 'products') return { select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: product }) }) }) };
    if (table === 'product_purchases') {
      return {
        select: () => ({ eq: () => ({ limit: () => ({ maybeSingle: () => Promise.resolve({ data: existing }) }) }) }),
        insert: (p) => {
          inserts.push(p);
          const bad = missing.find((c) => c in p);
          return { select: () => ({ single: () => Promise.resolve(bad
            ? { data: null, error: { message: `Could not find the '${bad}' column of 'product_purchases' in the schema cache` } }
            : { data: { id: 'pp1', created_at: '2026-12-11T00:00:00Z', ...p }, error: null }) }) };
        },
      };
    }
    throw new Error(`unexpected table ${table}`);
  });
  razorpayConfig.getClient.mockResolvedValue({
    orders: { fetch: jest.fn().mockResolvedValue({ id: 'order_1', amount: 100000, notes }) },
    payments: { fetch: jest.fn().mockResolvedValue({ fee: 2000, tax: 300 }) }, // ₹20 gateway incl ₹3 tax
  });
  verifySignature.mockReturnValue(true);
};
const lastInsert = () => inserts[inserts.length - 1];

beforeEach(() => {
  jest.clearAllMocks();
  razorpayConfig.getKeySecret.mockResolvedValue('secret');
  platformConfig.getConfig.mockResolvedValue(CFG);
  supabaseAdmin.rpc.mockResolvedValue({});
  isFeatureEnabled.mockImplementation((k) => Promise.resolve(k === 'tds_tcs_v2'));
  loadHostTaxContext.mockResolvedValue({ host: { host_entity_type: 'company', billing_details: {} }, hasPan: true });
});

describe('product capture withholding (same engine as bookings / memberships)', () => {
  test('host with PAN, no GSTIN: TDS at the configured rate, no TCS; vendor_amount net', async () => {
    wire();
    await verifyProductPayment({ body }, res());
    const row = lastInsert();
    expect(row.tds_amount).toBe(20);            // 1000 × 0.02 (fixture rate)
    expect(row.tcs_amount).toBe(0);             // not GST-registered
    expect(row.vendor_amount).toBe(960);        // 1000 − 20 gateway − 20 TDS
    expect(loadHostTaxContext).toHaveBeenCalledWith('h1');
  });

  test('GST-registered host: TCS too', async () => {
    loadHostTaxContext.mockResolvedValue({ host: { host_entity_type: 'company', billing_details: { gstin: '27AAAAA0000A1Z5' } }, hasPan: true });
    wire();
    await verifyProductPayment({ body }, res());
    expect(lastInsert()).toMatchObject({ tds_amount: 20, tcs_amount: 30, vendor_amount: 930 });
  });

  test('no PAN: the no-PAN TDS rate', async () => {
    loadHostTaxContext.mockResolvedValue({ host: { billing_details: {} }, hasPan: false });
    wire();
    await verifyProductPayment({ body }, res());
    expect(lastInsert()).toMatchObject({ tds_amount: 100, vendor_amount: 880 });
  });

  test('tds_tcs_v2 OFF: the engine\'s legacy rates, exactly as bookings', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    wire();
    await verifyProductPayment({ body }, res());
    const legacy = resolveWithholding({ enabled: false });
    const row = lastInsert();
    expect(row.tds_amount).toBe(Math.round(1000 * legacy.tdsRate * 100) / 100);
    expect(row.vendor_amount).toBe(Math.round((1000 - 20 - row.tds_amount - row.tcs_amount) * 100) / 100);
  });

  test('ledger entry carries the TDS/TCS legs and balances', async () => {
    loadHostTaxContext.mockResolvedValue({ host: { billing_details: { gstin: 'X' } }, hasPan: true });
    wire();
    await verifyProductPayment({ body }, res());
    const { template } = postSafe.mock.calls[0][0];
    const total = (side) => Math.round(template.lines.reduce((t, l) => t + l[side], 0) * 100);
    expect(total('debit')).toBe(total('credit'));
    expect(template.lines.filter((l) => l.credit === 20 || l.credit === 30).length).toBeGreaterThanOrEqual(2);
  });

  test('v3.249 not applied: retries without tds/tcs but KEEPS the money snapshot', async () => {
    wire({ missing: ['tds_amount'] });
    await verifyProductPayment({ body }, res());
    const row = lastInsert();
    expect(row.tds_amount).toBeUndefined();
    expect(row.vendor_amount).toBe(960);        // still net of the withholding the ledger books
    expect(row.commission_percentage).toBe(0);  // v3.231 snapshot not dropped
  });

  test('tax-context lookup blowing up never blocks delivery: withholds at the no-PAN rate', async () => {
    loadHostTaxContext.mockRejectedValue(new Error('db down'));
    wire();
    const r = res();
    await verifyProductPayment({ body }, r);
    expect(lastInsert()).toMatchObject({ tds_amount: 100 });
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Payment verified' }));
  });
});

describe('capture hook → Route rail', () => {
  test('a NEW purchase hands its row + net vendor_amount to createHeldTransferForSale', async () => {
    wire();
    await verifyProductPayment({ body }, res());
    await flush();
    expect(route.createHeldTransferForSale).toHaveBeenCalledWith(
      'product', expect.objectContaining({ id: 'pp1', host_id: 'h1', payment_status: 'paid' }),
      { paymentId: 'pay_1', vendorAmount: 960 });
  });

  test('a reused purchase (verify vs webhook race) never creates a second transfer', async () => {
    wire({ existing: { id: 'pp0', download_token: 't' } });
    await verifyProductPayment({ body }, res());
    await flush();
    expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  });

  test('a rail failure never breaks the purchase', async () => {
    route.createHeldTransferForSale.mockRejectedValueOnce(new Error('boom'));
    wire();
    const r = res();
    await verifyProductPayment({ body }, r);
    await flush();
    expect(r.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Payment verified' }));
  });
});

describe('refund on a product payment', () => {
  const wireRow = (row) => {
    const updates = [];
    supabaseAdmin.from.mockImplementation((table) => {
      const c = {};
      for (const m of ['select', 'eq']) c[m] = jest.fn(() => c);
      c.maybeSingle = () => Promise.resolve({ data: table === 'product_purchases' ? row : null });
      c.update = jest.fn((p) => { updates.push({ table, p }); return c; });
      c.then = (resolve) => resolve({ error: null });
      return c;
    });
    return updates;
  };
  const row = { id: 'pp1', host_id: 'h1', payment_status: 'paid', customer_total: 1000, amount_paid: 1000,
    razorpay_payment_id: 'pay_1', razorpay_transfer_id: 'trf_1', transfer_status: 'pending' };

  test('full refund: marked refunded AND the held transfer reversed', async () => {
    const updates = wireRow(row);
    const line = await markPurchaseRefunded('pay_1', 100000);
    expect(updates[0]).toMatchObject({ table: 'product_purchases', p: { payment_status: 'refunded' } });
    expect(route.reverseHeld).toHaveBeenCalledWith('product', row, { reason: expect.stringMatching(/refund/) });
    expect(line).toMatch(/held Route transfer reversed/);
  });

  test('full refund on a transfer that could not be reversed (released/settled): manual clawback', async () => {
    route.reverseHeld.mockResolvedValueOnce({ ok: false, error: 'insufficient balance' });
    wireRow({ ...row, transfer_status: 'processed' });
    const line = await markPurchaseRefunded('pay_1', 100000);
    expect(line).toMatch(/clawback/i);
  });

  test('partial refund: transfer left alone for an admin', async () => {
    wireRow(row);
    const line = await markPurchaseRefunded('pay_1', 50000);
    expect(route.reverseHeld).not.toHaveBeenCalled();
    expect(line).toMatch(/partial refund/);
  });

  test('no transfer on the row: nothing to reverse', async () => {
    wireRow({ ...row, razorpay_transfer_id: null, transfer_status: null });
    await markPurchaseRefunded('pay_1', 100000);
    expect(route.reverseHeld).not.toHaveBeenCalled();
  });
});

describe('dispute on a product payment (reversal itself runs in the webhook via reverseByPaymentId)', () => {
  const { holdDisputedSale } = require('../../controllers/paymentController');
  const { adminAlert } = require('../../utils/adminAlert');
  const wireRow = (row) => supabaseAdmin.from.mockImplementation((table) => {
    const c = {};
    for (const m of ['select', 'eq']) c[m] = jest.fn(() => c);
    c.maybeSingle = () => Promise.resolve({ data: table === 'product_purchases' ? row : null });
    return c;
  });
  const dispute = { id: 'disp_1', reason_code: 'fraud' };
  const row = { id: 'pp1', razorpay_transfer_id: 'trf_1' };

  test('alert says the held transfer was reversed', async () => {
    wireRow(row);
    await holdDisputedSale('pay_1', dispute, 'payment.dispute.created', { ok: true, reversed: true });
    expect(adminAlert.mock.calls[0][0].lines.join(' ')).toMatch(/held Route transfer reversed/);
  });

  test('alert asks for a manual clawback when the reversal failed', async () => {
    wireRow(row);
    await holdDisputedSale('pay_1', dispute, 'payment.dispute.created', { ok: false, error: 'already settled' });
    expect(adminAlert.mock.calls[0][0].lines.join(' ')).toMatch(/clawback/i);
  });
});
