'use strict';
// Membership money gets written down. Before this, a charge left no row at all, so
// the payout rail, the settlement balance and the TDS/TCS filings could not see it.
//
// The two rules under test are the ones that cost real money if they break:
//   one payment is one row (a duplicate would later become a duplicate payout)
//   bookkeeping never blocks entitlement (the member paid; they keep the access)

let mockInsertErr = null;
let mockEarlier = { data: null, error: null }; // an earlier charge on the same subscription
let mockHost = { id: 'h1', plan: 'free', host_entity_type: 'individual_huf', billing_details: {} };
let mockPanRow = null;
const inserted = [];

jest.mock('../../../config/supabase', () => {
  const builder = (table) => {
    const q = {
      _t: table, _not: false,
      select: () => q, eq: () => q, neq: () => q, limit: () => q, not: () => { q._not = true; return q; },
      insert: (row) => { q._row = row; return q; },
      maybeSingle: async () => {
        if (q._t === 'kyc_submissions') return { data: mockPanRow, error: null };
        if (q._t === 'profiles') return { data: mockHost, error: null };
        if (q._t === 'membership_charges') return mockEarlier;
        return { data: null, error: null };
      },
      single: async () => {
        if (q._row) {
          if (mockInsertErr) return { data: null, error: mockInsertErr };
          inserted.push({ table: q._t, row: q._row });
          return { data: { id: 'charge1' }, error: null };
        }
        return { data: null, error: null };
      },
    };
    return q;
  };
  return { supabaseAdmin: { from: (t) => builder(t) } };
});

jest.mock('../../../services/platformConfig', () => ({
  getConfig: async () => ({ platformFee: 10, gstRate: 0.18, tds_rate: 0.001, tcs_rate: 0.005 }),
}));
jest.mock('../../../services/planService', () => ({
  resolveVendorPlan: () => 'free',
  getPlan: async () => ({ slug: 'free', commission_percentage: 5 }),
  getRate: async (slug, surface) => (surface === 'memberships' ? 5 : 0),
}));
let mockWithholdingOn = false;
jest.mock('../../../services/featureFlags', () => ({
  isFeatureEnabled: async () => mockWithholdingOn,
}));
jest.mock('../../../utils/logger', () => ({ securityLog: jest.fn(), auditLog: jest.fn() }));
// Never the real Razorpay: the upgrade path fetches the payment for its actual fee.
const mockPaymentsFetch = jest.fn();
jest.mock('../../../services/razorpayConfig', () => ({
  getClient: async () => ({ payments: { fetch: (...a) => mockPaymentsFetch(...a) } }),
}));
let mockLoadTest = false;
jest.mock('../../../config/loadTestMode', () => ({ isLoadTestMode: () => mockLoadTest }));

// The ledger leg and the Route payout leg that follow a NEW charge row.
const mockPostSafe = jest.fn(async () => 'je1');
jest.mock('../../../services/ledger/postingService', () => ({ postSafe: (...a) => mockPostSafe(...a) }));
const mockHeldTransfer = jest.fn(async () => ({ ok: true }));
jest.mock('../../../services/routeAutoPayoutService', () => ({
  createHeldTransferForSale: (...a) => mockHeldTransfer(...a),
}));

const mockComInvoice = jest.fn(async () => ({ id: 'inv1' }));
jest.mock('../../../services/commissionInvoice', () => ({ generateCommissionInvoice: (...a) => mockComInvoice(...a) }));

const mockSale = jest.fn();
jest.mock('../../../services/saleEvents', () => ({ trackSale: (...a) => mockSale(...a) }));

const charges = require('../../../services/membershipCharges');

const rzpSub = { id: 'sub_1', notes: { kind: 'membership', member_id: 'm1', host_id: 'h1', tier_id: 't1' } };
// ₹499 charged, Razorpay took ₹11.78 + ₹2.12 tax.
const rzpPayment = { id: 'pay_1', amount: 49900, fee: 1178, tax: 212, created_at: 1763000000 };

beforeEach(() => {
  inserted.length = 0; mockInsertErr = null; mockWithholdingOn = false; mockPanRow = null;
  mockLoadTest = false;
  mockComInvoice.mockClear().mockResolvedValue({ id: 'inv1' });
  mockPostSafe.mockClear(); mockHeldTransfer.mockClear().mockResolvedValue({ ok: true });
  mockPaymentsFetch.mockReset().mockResolvedValue({ id: 'pay_up1', fee: 0, tax: 0 });
  mockHost = { id: 'h1', plan: 'free', host_entity_type: 'individual_huf', billing_details: {} };
});

describe('recordSubscriptionCharge', () => {
  test('writes the money snapshot for a charged subscription', async () => {
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    expect(r.recorded).toBe(true);
    const row = inserted[0].row;
    expect(inserted[0].table).toBe('membership_charges');
    expect(row.kind).toBe('subscription');
    expect(row.razorpay_payment_id).toBe('pay_1');
    expect(row.customer_total).toBe(499);
    expect(row.platform_fee_amount).toBe(0);      // no fee on top of a tier price
    expect(row.commission_applied).toBe(24.95);   // 5% of 499
    // Razorpay's fee INCLUDES tax: stored split (9.66 + 2.12); platform-borne (all-in).
    expect(row.razorpay_fee_actual).toBe(9.66);
    expect(row.razorpay_tax_actual).toBe(2.12);
    // legacy withholding (flag off): 1% + 1% of 499
    expect(row.tds_amount).toBe(4.99);
    expect(row.tcs_amount).toBe(4.99);
    // all-in: 499 - 24.95 (gateway + withholding are platform-borne)
    expect(row.vendor_amount).toBe(474.05);
  });

  test('statutory rates apply when tds_tcs_v2 is on and the host has PAN', async () => {
    mockWithholdingOn = true;
    mockPanRow = { user_id: 'h1' };
    await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    const row = inserted[0].row;
    expect(row.tds_amount).toBe(0.5);  // 0.1% of 499
    expect(row.tcs_amount).toBe(0);    // no GSTIN -> no TCS
  });

  test('a redelivered webhook does not write a second row', async () => {
    mockInsertErr = { code: '23505', message: 'duplicate key value violates unique constraint' };
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    expect(r.duplicate).toBe(true);
    expect(r.recorded).toBe(false);
  });

  test('subscription.activated with no payment records nothing', async () => {
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment: null });
    expect(r.recorded).toBe(false);
    expect(inserted).toHaveLength(0);
  });

  test('a missing table degrades to a no-op, never a throw', async () => {
    mockInsertErr = { message: 'relation "membership_charges" does not exist' };
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    expect(r.recorded).toBe(false);
    expect(r.reason).toBe('missing_table');
  });

  test('an unexpected DB failure is swallowed — entitlement must not depend on bookkeeping', async () => {
    mockInsertErr = { code: '08006', message: 'connection failure' };
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    expect(r.recorded).toBe(false);
    expect(r.error).toMatch(/connection failure/);
  });

  test('a subscription without membership notes records nothing', async () => {
    const r = await charges.recordSubscriptionCharge({ rzpSub: { id: 's', notes: {} }, rzpPayment });
    expect(r.recorded).toBe(false);
    expect(inserted).toHaveLength(0);
  });
});

describe('recordUpgradeCharge', () => {
  const notes = { member_id: 'm1', host_id: 'h1', tier_id: 't_founding', due_now_inr: 1249.5 };

  test('records the prorated difference as its own charge', async () => {
    const r = await charges.recordUpgradeCharge({
      notes, orderId: 'order_up1', paymentId: 'pay_up1', amountInr: 1249.5,
    });
    expect(r.recorded).toBe(true);
    const row = inserted[0].row;
    expect(row.kind).toBe('upgrade');
    expect(row.razorpay_order_id).toBe('order_up1');
    expect(row.customer_total).toBe(1249.5);
    expect(row.commission_applied).toBe(62.48); // 5% of 1249.5
    expect(row.vendor_amount).toBeGreaterThan(0);
  });

  test('a replayed verify does not write a second row', async () => {
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    const r = await charges.recordUpgradeCharge({ notes, orderId: 'order_up1', amountInr: 1249.5 });
    expect(r.duplicate).toBe(true);
  });

  test('a zero amount records nothing', async () => {
    const r = await charges.recordUpgradeCharge({ notes, orderId: 'order_up1', amountInr: 0 });
    expect(r.recorded).toBe(false);
    expect(inserted).toHaveLength(0);
  });

  // ₹1249.50 upgrade, Razorpay took ₹23.58 of which ₹3.60 is GST on the fee.
  const upgrade = () => charges.recordUpgradeCharge({
    notes, orderId: 'order_up1', paymentId: 'pay_up1', amountInr: 1249.5,
  });

  test('records the actual Razorpay fee; the host share does not move (all-in)', async () => {
    await upgrade();                      // fee 0: the baseline host share
    const before = inserted.pop().row.vendor_amount;
    mockPaymentsFetch.mockResolvedValue({ id: 'pay_up1', fee: 2358, tax: 360 });
    await upgrade();
    const row = inserted[0].row;
    expect(mockPaymentsFetch).toHaveBeenCalledWith('pay_up1');
    expect(row.razorpay_fee_actual).toBe(19.98);
    expect(row.razorpay_tax_actual).toBe(3.6);
    expect(row.vendor_amount).toBe(before);
  });

  test('a failed fee fetch records 0 and still records the charge', async () => {
    mockPaymentsFetch.mockRejectedValue(new Error('rzp down'));
    const r = await upgrade();
    expect(r.recorded).toBe(true);
    expect(inserted[0].row.razorpay_fee_actual).toBe(0);
    expect(inserted[0].row.razorpay_tax_actual).toBe(0);
  });

  test('load-test mode never calls Razorpay', async () => {
    mockLoadTest = true;
    const r = await upgrade();
    expect(r.recorded).toBe(true);
    expect(mockPaymentsFetch).not.toHaveBeenCalled();
    expect(inserted[0].row.razorpay_fee_actual).toBe(0);
  });
});

describe('a new charge row joins the ledger and the Route payout rail', () => {
  const flush = () => new Promise((r) => setImmediate(r));

  test('subscription charge: MEMBERSHIP_PAYMENT posted, held transfer requested', async () => {
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    await flush();
    expect(r.recorded).toBe(true);
    expect(mockPostSafe).toHaveBeenCalledTimes(1);
    const posted = mockPostSafe.mock.calls[0][0];
    expect(posted.sourceType).toBe('MEMBERSHIP_PAYMENT');
    expect(posted.sourceId).toBe('charge1');
    expect(posted.template.lines.find((l) => l.account_code === '2000').credit).toBe(474.05);
    expect(mockHeldTransfer).toHaveBeenCalledTimes(1);
    const [source, row, opts] = mockHeldTransfer.mock.calls[0];
    expect(source).toBe('membership');
    expect(row).toMatchObject({ id: 'charge1', host_id: 'h1', payment_status: 'paid' });
    expect(row.paid_at).toBeTruthy();
    expect(opts).toEqual({ paymentId: 'pay_1', vendorAmount: 474.05 });
  });

  test('upgrade charge: posted and held against its payment', async () => {
    await charges.recordUpgradeCharge({
      notes: { member_id: 'm1', host_id: 'h1', tier_id: 't2' }, orderId: 'order_up1', paymentId: 'pay_up1', amountInr: 1249.5,
    });
    await flush();
    expect(mockPostSafe.mock.calls[0][0].sourceType).toBe('MEMBERSHIP_PAYMENT');
    expect(mockHeldTransfer.mock.calls[0][0]).toBe('membership');
    expect(mockHeldTransfer.mock.calls[0][2].paymentId).toBe('pay_up1');
  });

  test('a redelivered webhook (duplicate row) posts nothing and moves nothing', async () => {
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    await flush();
    expect(mockPostSafe).not.toHaveBeenCalled();
    expect(mockHeldTransfer).not.toHaveBeenCalled();
  });

  test('a missing table posts nothing and moves nothing', async () => {
    mockInsertErr = { message: 'relation "membership_charges" does not exist' };
    await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    await flush();
    expect(mockPostSafe).not.toHaveBeenCalled();
    expect(mockHeldTransfer).not.toHaveBeenCalled();
  });

  test('a failing payout leg never costs the member the charge record', async () => {
    mockHeldTransfer.mockRejectedValue(new Error('rzp down'));
    const r = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment });
    await flush();
    expect(r.recorded).toBe(true);
  });
});

describe('the sale is reported once', () => {
  beforeEach(() => { mockSale.mockClear(); mockInsertErr = null; mockEarlier = { data: null, error: null }; });
  const charge = (notes = {}) => charges.recordSubscriptionCharge({ rzpSub: { ...rzpSub, notes: { ...rzpSub.notes, ...notes } }, rzpPayment });

  test('first charge → membership_purchased, with the choice saved at checkout', async () => {
    await charge({ cc: 'a1m1' });
    expect(mockSale).toHaveBeenCalledTimes(1);
    expect(mockSale).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'm1', event: 'membership_purchased', props: { tier_id: 't1', host_id: 'h1' }, amount: 499, paymentId: 'pay_1', consent: 'a1m1',
    }));
  });

  test('later charge → membership_renewed, never with consent', async () => {
    mockEarlier = { data: { id: 'charge0' }, error: null };
    await charge({ cc: 'a1m1' });
    expect(mockSale.mock.calls[0][0]).toMatchObject({ event: 'membership_renewed' });
    expect(mockSale.mock.calls[0][0].consent).toBeUndefined();
  });

  test('the first charge after an upgrade is a renewal: the upgrade was already reported', async () => {
    await charge({ from_upgrade: '1' });
    expect(mockSale.mock.calls[0][0].event).toBe('membership_renewed');
  });

  test('unknown history counts as a renewal, not a new sale', async () => {
    mockEarlier = { data: null, error: { message: 'timeout' } };
    await charge();
    expect(mockSale.mock.calls[0][0].event).toBe('membership_renewed');
  });

  test('a redelivered webhook reports nothing', async () => {
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    await charge();
    expect(mockSale).not.toHaveBeenCalled();
  });

  test('an upgrade reports the difference paid', async () => {
    const req = { headers: {} };
    mockPaymentsFetch.mockResolvedValue({ fee: 0, tax: 0 });
    await charges.recordUpgradeCharge({ notes: rzpSub.notes, orderId: 'o1', paymentId: 'pay_u', amountInr: 250, req });
    expect(mockSale).toHaveBeenCalledWith(expect.objectContaining({ userId: 'm1', event: 'membership_upgraded', amount: 250, paymentId: 'pay_u', req }));
  });
});

describe('commission tax invoice (BAS → host)', () => {
  test('a new charge with commission mints one invoice keyed on the charge row', async () => {
    await charges.recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow: { id: 'row1' } });
    expect(mockComInvoice).toHaveBeenCalledTimes(1);
    const [row, sourceType] = mockComInvoice.mock.calls[0];
    expect(sourceType).toBe('commission_membership');
    expect(row.id).toBe('charge1');
    expect(row.host_id).toBe('h1');
    expect(row.razorpay_payment_id).toBe('pay_1');
    expect(row.commission_taxable).toBeGreaterThan(0);
    expect(row.commission_gst).toBeGreaterThan(0);
  });

  test('a redelivered webhook (duplicate row) mints nothing', async () => {
    mockInsertErr = { code: '23505', message: 'duplicate key' };
    await charges.recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow: { id: 'row1' } });
    expect(mockComInvoice).not.toHaveBeenCalled();
  });

  test('an invoicing failure never costs the member the charge record', async () => {
    mockComInvoice.mockRejectedValueOnce(new Error('rpc down'));
    const out = await charges.recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow: { id: 'row1' } });
    expect(out).toEqual({ recorded: true, id: 'charge1' });
  });
});
