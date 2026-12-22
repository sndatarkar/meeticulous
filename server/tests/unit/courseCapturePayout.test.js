'use strict';
/**
 * Course capture → payout rail (materializeCoursePurchase):
 *   • withholding from the SAME engine bookings / memberships use (tds_tcs_v2),
 *     stored on the row; vendor_amount is ALL-IN (price − commission, founder 2026-12-11)
 *   • a COURSE_PAYMENT ledger entry posted idempotently (postSafe)
 *   • a held Route transfer requested fire-and-forget for a NEW purchase
 *   • schema fallback: missing v3.250 columns → no withholding recorded or deducted
 *
 * Amounts are deliberately non-statutory (rates are asserted only in
 * pricingEngineWithholding.test.js): the engine is fed config rates 0.003 / 0.007.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() } }));
jest.mock('../../services/planService', () => ({}));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/razorpayConfig', () => ({ getClient: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/ledger/postingService', () => ({ postSafe: jest.fn() }));
jest.mock('../../services/routeAutoPayoutService', () => ({ createHeldTransferForSale: jest.fn() }));
jest.mock('../../services/courseEmails', () => ({ sendCourseEnrolled: jest.fn() }));
jest.mock('../../services/saleEvents', () => ({ trackSale: jest.fn() }));
jest.mock('../../utils/logger', () => ({ auditLog: jest.fn(), securityLog: jest.fn() }));
jest.mock('../../services/commissionInvoice', () => ({ generateCommissionInvoice: jest.fn(() => Promise.resolve({ id: 'inv-1' })) }));

const { supabaseAdmin } = require('../../config/supabase');
const platformConfig = require('../../services/platformConfig');
const razorpayConfig = require('../../services/razorpayConfig');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { postSafe } = require('../../services/ledger/postingService');
const route = require('../../services/routeAutoPayoutService');
const { securityLog } = require('../../utils/logger');
const { materializeCoursePurchase } = require('../../controllers/courseController');

const NEW_COLS = ['tds_amount', 'tcs_amount', 'tds_rate', 'tcs_rate'];
let st;
beforeEach(() => {
  jest.clearAllMocks();
  st = { existing: null, inserts: [], missingCols: [], host: { id: 'h1', host_entity_type: 'company', billing_details: { gstin: '27ABCDE1234F1Z5' } }, pan: { user_id: 'h1' } };
  platformConfig.getConfig.mockResolvedValue({ gstRate: 0.18, tdsRate: 0.003, tdsRateNoPan: 0.02, tcsRate: 0.007 });
  isFeatureEnabled.mockImplementation((k) => Promise.resolve(k === 'tds_tcs_v2'));
  razorpayConfig.getClient.mockResolvedValue({ payments: { fetch: () => Promise.resolve({ fee: 2360, tax: 360 }) } });
  postSafe.mockResolvedValue('je-1');
  route.createHeldTransferForSale.mockResolvedValue({ ok: true });
  supabaseAdmin.rpc.mockResolvedValue({ data: null, error: null });
  supabaseAdmin.from.mockImplementation((table) => {
    const c = {};
    for (const m of ['select', 'eq', 'not', 'limit']) c[m] = () => c;
    c.maybeSingle = () => Promise.resolve({
      data: table === 'course_purchases' ? st.existing : table === 'profiles' ? st.host : table === 'kyc_submissions' ? st.pan : null,
      error: null,
    });
    c.insert = (row) => {
      const bad = Object.keys(row).find((k) => st.missingCols.includes(k));
      return { select: () => ({ single: () => {
        if (bad) return Promise.resolve({ data: null, error: { code: 'PGRST204', message: `Could not find the '${bad}' column of 'course_purchases'` } });
        st.inserts.push(row);
        return Promise.resolve({ data: { id: 'cp-1', created_at: '2026-12-11T00:00:00Z', ...row }, error: null });
      } }) };
    };
    return c;
  });
});

const flush = () => new Promise((r) => setImmediate(r));
const buy = (o = {}) => materializeCoursePurchase({
  course: { id: 'c1', host_id: 'h1' },
  notes: { course_price: 1000, platform_fee: 0, commission_pct: 5, gst_rate: 0.18, buyer_id: 'b1' },
  orderId: 'order_1', paymentId: 'pay_1', ...o,
});

test('the buyer is emailed once: on the new purchase, not when the webhook finds it again', async () => {
  const { sendCourseEnrolled } = require('../../services/courseEmails');
  await buy(); await flush();
  expect(sendCourseEnrolled).toHaveBeenCalledWith(expect.objectContaining({ courseId: 'c1', buyerId: 'b1', amountInr: 1000 }));
  st.existing = { id: 'cp-1' };
  await buy(); await flush();
  expect(sendCourseEnrolled).toHaveBeenCalledTimes(1);
});

test('the sale is reported once, at what the buyer paid; not when the webhook finds it again', async () => {
  const { trackSale } = require('../../services/saleEvents');
  const req = { headers: {}, body: { ga_client_id: '1.2' } };
  await buy({ req, notes: { course_price: 1000, discount_amount: 100, platform_fee: 10, platform_fee_gst: 1.8, commission_pct: 5, gst_rate: 0.18, buyer_id: 'b1' } });
  expect(trackSale).toHaveBeenCalledWith(expect.objectContaining({
    userId: 'b1', event: 'course_purchased', props: { course_id: 'c1', host_id: 'h1' }, amount: 911.8, paymentId: 'pay_1', req,
  }));
  st.existing = { id: 'cp-1' };
  await buy();
  expect(trackSale).toHaveBeenCalledTimes(1);
});

describe('withholding (tds_tcs_v2 engine)', () => {
  test('GST-registered host with PAN: TDS + TCS stored, host still gets price − commission', async () => {
    await buy();
    const row = st.inserts[0];
    // All-in: 1000 − commission 50. Gateway 23.60, TDS 3, TCS 7 are platform-borne.
    expect(row).toMatchObject({ tds_amount: 3, tcs_amount: 7, tds_rate: 0.003, tcs_rate: 0.007, vendor_amount: 950, commission_applied: 50 });
    expect(row.razorpay_fee_actual + row.razorpay_tax_actual).toBeCloseTo(23.6);
  });

  test('no GSTIN → no TCS; no PAN → the no-PAN TDS rate', async () => {
    st.host = { id: 'h1', billing_details: {} };
    st.pan = null;
    await buy();
    expect(st.inserts[0]).toMatchObject({ tds_amount: 20, tcs_amount: 0, vendor_amount: 950 });
  });

  test('flag OFF → the engine\'s legacy path, exactly as bookings', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    await buy();
    expect(st.inserts[0]).toMatchObject({ tds_amount: 10, tcs_amount: 10, vendor_amount: 950 });
  });

  test('missing v3.250 columns → falls back WITHOUT withholding (nothing deducted that is not recorded)', async () => {
    st.missingCols = NEW_COLS;
    await buy();
    expect(st.inserts).toHaveLength(1);
    expect(st.inserts[0]).not.toHaveProperty('tds_amount');
    expect(st.inserts[0].vendor_amount).toBe(950);
    expect(securityLog).toHaveBeenCalledWith('course_withholding_schema_fallback', expect.any(Object));
    // Ledger follows the stored row: no withholding legs.
    expect(postSafe.mock.calls[0][0].template.lines.some((l) => l.account_code === '2300')).toBe(false);
  });

  test('missing v3.246 columns too → base row, no ledger, no transfer', async () => {
    st.missingCols = [...NEW_COLS, 'vendor_amount'];
    await buy();
    expect(st.inserts[0]).not.toHaveProperty('vendor_amount');
    await flush();
    expect(postSafe).not.toHaveBeenCalled();
    expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  });
});

describe('capture hooks', () => {
  test('a new purchase posts COURSE_PAYMENT and requests a held transfer of vendor_amount', async () => {
    const r = await buy();
    expect(r.reused).toBe(false);
    expect(postSafe).toHaveBeenCalledTimes(1);
    const p = postSafe.mock.calls[0][0];
    expect(p).toMatchObject({ sourceType: 'COURSE_PAYMENT', sourceId: 'cp-1' });
    const vp = p.template.lines.find((l) => l.account_code === '2000');
    expect(vp.credit).toBe(950);
    await flush();
    expect(route.createHeldTransferForSale).toHaveBeenCalledWith('course',
      expect.objectContaining({ id: 'cp-1', host_id: 'h1', payment_status: 'paid' }),
      { paymentId: 'pay_1', vendorAmount: 950 });
  });

  test('a reused (verify-vs-webhook) purchase posts nothing and moves nothing', async () => {
    st.existing = { id: 'cp-1' };
    const r = await buy();
    expect(r.reused).toBe(true);
    await flush();
    expect(postSafe).not.toHaveBeenCalled();
    expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  });

  test('a transfer failure never breaks the access grant', async () => {
    route.createHeldTransferForSale.mockRejectedValue(new Error('boom'));
    const r = await buy();
    await flush();
    expect(r.purchase.id).toBe('cp-1');
  });

  test('demo money is never booked or moved', async () => {
    await buy({ paymentId: 'pay_demo_1' });
    await flush();
    expect(postSafe).not.toHaveBeenCalled();
    expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  });
});

describe('commission tax invoice (BAS → host)', () => {
  const { generateCommissionInvoice } = require('../../services/commissionInvoice');

  test('a new purchase with commission mints one invoice keyed on the purchase', async () => {
    await buy();
    expect(generateCommissionInvoice).toHaveBeenCalledTimes(1);
    const [row, sourceType] = generateCommissionInvoice.mock.calls[0];
    expect(sourceType).toBe('commission_course');
    expect(row).toEqual(expect.objectContaining({
      id: 'cp-1', host_id: 'h1', razorpay_payment_id: 'pay_1', commission_taxable: 42.37, commission_gst: 7.63,
    }));
  });

  test('a reused purchase mints nothing again', async () => {
    st.existing = { id: 'cp-1' };
    await buy();
    expect(generateCommissionInvoice).not.toHaveBeenCalled();
  });

  test('an invoicing failure never breaks the access grant', async () => {
    generateCommissionInvoice.mockRejectedValueOnce(new Error('rpc down'));
    await expect(buy()).resolves.toEqual(expect.objectContaining({ reused: false }));
  });
});
