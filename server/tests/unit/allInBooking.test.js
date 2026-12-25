/**
 * tests/unit/allInBooking.test.js
 *
 * One all-in appointment through its whole life with the REAL pricing engine, capture,
 * refund and journal templates: booked → captured → refunded in part or in full. Only the
 * database, Razorpay and the posting RPC are faked. Withholding rates are deliberately
 * non-statutory (the real ones are asserted in pricingEngineWithholding.test.js).
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/ledger/postingService', () => ({
  postSafe: jest.fn(() => Promise.resolve('je')), post: jest.fn(() => Promise.resolve('je')),
}));
jest.mock('../../services/routeAutoPayoutService', () => ({
  reverseByPaymentId: jest.fn(() => Promise.resolve({ ok: true })),
  trimHeldTransfer: jest.fn(() => Promise.resolve({ ok: true })),
  createHeldTransferForBooking: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../services/creditNotes', () => ({ issueCreditNotes: jest.fn(() => Promise.resolve()) }));
jest.mock('../../services/razorpayConfig', () => ({ getClient: jest.fn(async () => ({ payments: { fetch: async () => ({ amount_refunded: 0 }) } })) }));

const { supabaseAdmin } = require('../../config/supabase');
const { postSafe, post } = require('../../services/ledger/postingService');
const { createHeldTransferForBooking } = require('../../services/routeAutoPayoutService');
const { issueCreditNotes } = require('../../services/creditNotes');
const { computeBreakdown, round2, WITHHOLDING_DEFAULTS } = require('../../lib/pricingEngine');
const { finalizeBookingCapture, recordBookingRefund } = require('../../services/bookingCapture');
const { hostPayoutDue, guestCancelKeepsPayout, withPayoutDue } = require('../../lib/hostPayoutDue');
const { orderSnapshotFromBooking } = require('../../services/ledger/ledgerReconciler');
const { orderPaymentEntry } = require('../../services/ledger/journalTemplates');
const { ACCOUNTS: A } = require('../../lib/ledgerAccounts');

const STANDARD = 0.01;
const PAN = { tdsRate: STANDARD, tcsRate: 0 };
const NO_PAN = { tdsRate: 0.06, tcsRate: 0 };
const GSTIN = { tdsRate: STANDARD, tcsRate: 0.02 };

/** The row createBooking stores, before payment. */
const booked = ({ price = 1000, allIn = true, pct = 9, ...rates }) => {
  const p = computeBreakdown({ servicePrice: price, commissionPercentage: pct, platformFee: 10, gstRate: 0.18, allIn, standardTdsRate: STANDARD, ...rates });
  return {
    id: 'b1', host_id: 'h1', guest_id: 'g1', status: 'pending', payment_status: 'unpaid', razorpay_payment_id: 'pay_1',
    service_price: price, discount_amount: 0, services: { price: 9999 }, // the list price has moved since
    customer_total: p.customerTotal, platform_fee_amount: p.platformFee, platform_fee_gst: p.gst, platform_fee_gross: p.platformFeeGross,
    commission_applied: p.commission, commission_gst: p.commissionGst, commission_taxable: p.commissionTaxable,
    tds_amount: p.tds, tcs_amount: p.tcs, vendor_amount: p.vendorPayout, all_in: allIn,
  };
};

/** One-row `bookings` table: reads honour the column list, writes land on the row. */
const table = (row, { missing } = {}) => {
  const c = { reads: [] };
  let wanted = '*'; let bad = null;
  c.select = jest.fn((cols) => { wanted = cols; c.reads.push(cols); bad = missing && cols.includes(missing) ? { message: `column bookings.${missing} does not exist` } : null; return c; });
  c.update = jest.fn((patch) => { Object.assign(row, patch); return c; });
  for (const m of ['eq', 'neq']) c[m] = jest.fn(() => c);
  const one = () => {
    if (bad) return { data: null, error: bad };
    if (wanted.startsWith('*')) return { data: row, error: null };
    const cols = wanted.split(',').map((x) => x.trim().replace(/\(.*/, ''));
    return { data: Object.fromEntries(cols.filter((k) => k in row).map((k) => [k, row[k]])), error: null };
  };
  c.single = jest.fn(async () => one());
  c.maybeSingle = jest.fn(async () => one());
  c.then = (ok) => ok({ data: [row], error: null });
  supabaseAdmin.from.mockReturnValue(c);
  return c;
};

const capture = async (row, opts) => {
  table(row, opts);
  await finalizeBookingCapture({ bookingId: 'b1', paymentId: 'pay_1', feePaise: 2384, taxPaise: 364 });
  return postSafe.mock.calls.at(-1)[0].template;
};
const refund = async (row, amount, opts) => {
  table(row, opts);
  await recordBookingRefund({ bookingId: 'b1', refundAmount: amount, refundId: 'rfnd_1' });
  return post.mock.calls.at(-1)[0].template;
};
const guestCancels = (row, hoursBefore) => Object.assign(row, {
  status: 'cancelled', settlement_status: 'eligible_for_settlement',
  scheduled_at: '2026-06-10T12:00:00Z', cancelled_at: new Date(Date.parse('2026-06-10T12:00:00Z') - hoursBefore * 3600e3).toISOString(),
});

const total = (lines, side) => round2(lines.reduce((s, l) => s + l[side], 0));
const net = (lines, code) => round2(lines.filter((l) => l.account_code === code).reduce((s, l) => s + l.debit - l.credit, 0));
const balanced = ({ lines }) => {
  expect(total(lines, 'debit')).toBe(total(lines, 'credit'));
  for (const l of lines) expect((l.debit > 0) !== (l.credit > 0)).toBe(true); // the RPC refuses anything else
};

beforeEach(() => jest.clearAllMocks());

describe('capture', () => {
  test('keeps the promised payout and still records what Razorpay charged', async () => {
    const row = booked(PAN);
    await capture(row);
    expect(row).toMatchObject({ vendor_amount: 910, razorpay_fee_actual: 20.2, razorpay_tax_actual: 3.64, tds_amount: 10, payment_status: 'paid' });
    expect(createHeldTransferForBooking).toHaveBeenCalledWith(expect.anything(), { paymentId: 'pay_1', vendorAmount: 910 });
  });

  test('a host-borne booking still pays the charge and the tax out of the payout', async () => {
    const row = booked({ ...PAN, allIn: false });
    await capture(row);
    expect(row.vendor_amount).toBe(round2(1000 - 90 - 23.84 - 10));
  });

  test('without the all_in column nothing fails and both kinds of booking keep their terms', async () => {
    const allIn = booked(NO_PAN); delete allIn.all_in;
    balanced(await capture(allIn, { missing: 'all_in' }));
    expect(allIn.vendor_amount).toBe(860);

    const before = booked({ ...PAN, allIn: false }); delete before.all_in;
    balanced(await capture(before, { missing: 'all_in' }));
    expect(before.vendor_amount).toBe(round2(1000 - 90 - 23.84 - 10));
  });

  test('the stored column wins over the amounts: false is captured as host-borne', async () => {
    const row = { ...booked(PAN), all_in: false }; // all-in amounts, host-borne terms
    balanced(await capture(row));
    expect(row.vendor_amount).toBe(round2(1000 - 90 - 23.84 - 10));
  });

  test('an all-in row that lost its stored payout is worked out again, never paid ₹0 or the full price', async () => {
    const row = { ...booked({ tdsRate: WITHHOLDING_DEFAULTS.tdsRate, tcsRate: 0 }), vendor_amount: null };
    await capture(row);
    expect(row.vendor_amount).toBe(910);
  });
});

describe('the ORDER_PAYMENT entry', () => {
  test.each([
    ['PAN', PAN], ['no PAN', NO_PAN], ['PAN and GSTIN', GSTIN], ['no PAN, GSTIN', { ...NO_PAN, tcsRate: 0.02 }],
    ['after a coupon', { ...PAN, price: 800 }], ['odd paise', { ...GSTIN, price: 1234.57 }], ['0% commission', { ...GSTIN, pct: 0 }],
  ])('balances, our cost is the charge plus the tax we bore: %s', async (_n, rates) => {
    const row = booked(rates);
    const entry = await capture(row);
    balanced(entry);
    const { lines } = entry;
    const withheld = round2(row.tds_amount + row.tcs_amount);
    const offHost = round2(row.service_price - row.commission_applied - row.vendor_amount);
    expect(net(lines, A.RZP_CHARGES_ORDERS)).toBe(23.84);
    expect(net(lines, A.VENDOR_PAYABLES)).toBe(-row.vendor_amount);
    expect(net(lines, A.TDS_PAYABLE)).toBe(round2(-row.tds_amount));
    expect(net(lines, A.TCS_PAYABLE) + 0).toBe(round2(-row.tcs_amount) + 0);
    expect(net(lines, A.COMMISSION_REVENUE)).toBe(round2(withheld - offHost - row.commission_taxable));
    // The reconciler rebuilds the very same entry from the stored row, with or without the column.
    expect(orderPaymentEntry(orderSnapshotFromBooking(row)).lines).toEqual(lines);
    const { all_in: _a, ...noColumn } = row;
    expect(orderPaymentEntry(orderSnapshotFromBooking(noColumn)).lines).toEqual(lines);
  });

  test('on a host-borne booking the charge still nets to nothing for us', async () => {
    const entry = await capture(booked({ ...GSTIN, allIn: false }));
    balanced(entry);
    expect(net(entry.lines, A.RZP_CHARGES_ORDERS)).toBe(0);
  });
});

describe('refunds', () => {
  const afterCapture = async (rates) => { const row = booked(rates); const sale = await capture(row); return { row, sale }; };

  test('late cancel at 50%: the host keeps half of the payout and the books still agree', async () => {
    const { row, sale } = await afterCapture(PAN);
    guestCancels(row, 10);
    expect(guestCancelKeepsPayout({ ...row, settlement_status: 'pending_completion' })).toBe(true);
    expect(hostPayoutDue(row)).toBe(455);
    const entry = await refund(row, 500);
    balanced(entry);
    const all = [...sale.lines, ...entry.lines];
    expect(net(all, A.VENDOR_PAYABLES)).toBe(-455);
    expect(net(all, A.TDS_PAYABLE)).toBe(-5);
    expect(entry.reversed).toMatchObject({ commission_taxable: 38.14, commission_gst: 6.86 });
    expect(net(entry.lines, A.REFUND_LOSSES)).toBe(0);
  });

  test.each([['no PAN', NO_PAN, 430], ['GSTIN', GSTIN, 455], ['coupon', { ...PAN, price: 800 }, 364], ['odd paise', { ...GSTIN, price: 1234.57 }, null], ['0% commission', { ...GSTIN, pct: 0 }, 500]])(
    'late cancel at 50% balances and pays the stored share: %s', async (_n, rates, keeps) => {
      const { row, sale } = await afterCapture(rates);
      guestCancels(row, 10);
      if (keeps != null) expect(hostPayoutDue(row)).toBe(keeps);
      const entry = await refund(row, round2(row.service_price * 0.5));
      balanced(entry);
      expect(net([...sale.lines, ...entry.lines], A.VENDOR_PAYABLES)).toBe(-hostPayoutDue(row));
      expect(net(entry.lines, A.REFUND_LOSSES)).toBe(0);
    });

  test.each([['PAN', PAN], ['no PAN', NO_PAN], ['GSTIN', GSTIN], ['odd paise', { ...GSTIN, price: 1234.57 }], ['0% commission', { ...GSTIN, pct: 0 }]])(
    'price refunded in full: host, tax and commission all end at zero, credit note covers the whole commission: %s', async (_n, rates) => {
      const { row, sale } = await afterCapture(rates);
      guestCancels(row, 48);
      expect(guestCancelKeepsPayout({ ...row, settlement_status: 'pending_completion' })).toBe(false);
      row.settlement_status = 'not_eligible';
      const entry = await refund(row, row.service_price);
      balanced(entry);
      const all = [...sale.lines, ...entry.lines];
      for (const code of [A.VENDOR_PAYABLES, A.TDS_PAYABLE, A.TCS_PAYABLE, A.COMMISSION_REVENUE]) expect(net(all, code) + 0).toBe(0);
      expect(net(entry.lines, A.REFUND_LOSSES)).toBe(0); // the charge was already our expense at capture
      const { reversed } = issueCreditNotes.mock.calls.at(-1)[0];
      expect([reversed.commission_taxable || 0, reversed.commission_gst || 0]).toEqual([row.commission_taxable, row.commission_gst]);
    });

  test('host no-show: everything the client paid goes back, the host gets nothing', async () => {
    const { row, sale } = await afterCapture(NO_PAN);
    const entry = await refund(row, row.customer_total);
    balanced(entry);
    const all = [...sale.lines, ...entry.lines];
    for (const code of [A.VENDOR_PAYABLES, A.TDS_PAYABLE, A.COMMISSION_REVENUE, A.GST_PAYABLE, A.PLATFORM_FEE_REVENUE]) expect(net(all, code) + 0).toBe(0);
    expect(row.settlement_status).toBe('cancelled');
  });

  test('a small goodwill refund balances and does not give back tax that was not reversed', async () => {
    const { row } = await afterCapture(PAN);
    const entry = await refund(row, 300);
    balanced(entry);
    expect(net(entry.lines, A.COMMISSION_REVENUE) + 0).toBe(0);
    expect(net(entry.lines, A.TDS_PAYABLE) + 0).toBe(0);
  });

  test('payout and refund reads never name all_in, so a database without it cannot break them', async () => {
    const { row } = await afterCapture(PAN);
    guestCancels(row, 10);
    delete row.all_in;
    balanced(await refund(row, 500, { missing: 'all_in' }));
    expect(require('../../lib/hostPayoutDue').PAYOUT_DUE_COLS).not.toMatch(/all_in/);
    expect(hostPayoutDue(row)).toBe(455);
  });

  test('a cut late-cancel row still says which terms it was on, with or without the column', async () => {
    const { row } = await afterCapture(PAN);
    guestCancels(row, 10);
    delete row.all_in;
    expect(withPayoutDue(row)).toMatchObject({ all_in: true, vendor_amount: 455, commission_applied: 45 });
  });

  test.each([['PAN', PAN, 0], ['PAN and GSTIN', GSTIN, 0], ['no PAN', NO_PAN, 25], ['no PAN and GSTIN', { ...NO_PAN, tcsRate: 0.02 }, 25]])(
    'late cancel, %s: the host sees the refund due and only their own extra TDS', async (_n, rates, extra) => {
      const { row } = await afterCapture(rates);
      guestCancels(row, 10);
      const cut = withPayoutDue(row);
      expect(cut.refund_due).toBe(500);
      expect(cut.extra_tds || 0).toBe(extra);
      expect(round2(1000 - cut.refund_due - cut.commission_applied - (cut.extra_tds || 0))).toBe(cut.vendor_amount);
    });

  test('extra TDS is named on a normal no-PAN booking, and on no other', async () => {
    const seen = async (r) => withPayoutDue((await afterCapture(r)).row).extra_tds;
    expect(await seen(NO_PAN)).toBe(50);
    expect(await seen(GSTIN)).toBeUndefined();
    expect(await seen({ ...NO_PAN, allIn: false })).toBeUndefined();
  });

  test('with a PAN the kept share is exactly the unrefunded price less commission, to the paisa', async () => {
    for (const price of [1234.57, 999.99, 333.33, 777.77, 1501.01]) {
      const { row } = await afterCapture({ tdsRate: STANDARD, tcsRate: 0.013, price });
      guestCancels(row, 10);
      const cut = withPayoutDue(row);
      const back = round2(price * 0.5);
      expect(cut.vendor_amount).toBe(round2(price - back - cut.commission_applied));
      balanced(await refund(row, back));
    }
  });

  test('a host-borne late cancel is unchanged: the host carries the whole payment charge', async () => {
    const { row } = await afterCapture({ ...PAN, allIn: false });
    guestCancels(row, 10);
    expect(hostPayoutDue(row)).toBe(round2(500 - 45 - 5 - 23.84));
    expect(withPayoutDue(row)).toMatchObject({ vendor_amount: round2(500 - 45 - 5 - 23.84), tds_amount: 5 });
    balanced(await refund(row, 500));
  });
});
