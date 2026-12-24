'use strict';
/**
 * What a paid booking settles to when the GUEST cancels, per window, and on a no-show.
 *
 * Real code: bookingController (cancel / no-show), refundService, bookingCapture,
 * routeAutoPayoutService, settlementService, payoutRail, pricingEngine, journalTemplates,
 * payoutReconciler. Faked: the database, Razorpay, notifications.
 *
 * The rule: the host keeps the share of the price the guest is not refunded, less the same
 * share of commission and withholding, less the whole gateway charge. ₹1,000 booking,
 * gateway ₹20.20 borne by the host (withholding here is a non-statutory fixture amount).
 */
const mockDb = { bookings: [], journal: [], invoices: [], credit_notes: [] };
jest.mock('../../config/supabase', () => {
  const from = (table) => {
    const filters = []; let patch = null;
    const rows = () => (mockDb[table] || []).filter((r) => filters.every((f) => f(r)));
    const run = () => {
      const hit = rows();
      if (patch) hit.forEach((r) => Object.assign(r, patch));
      return { data: hit.map((r) => ({ ...r })), error: null };
    };
    const one = async () => { const { data } = run(); return { data: data[0] || null, error: null }; };
    const q = { single: one, maybeSingle: one, then: (ok, no) => Promise.resolve(run()).then(ok, no) };
    for (const m of ['select', 'order', 'limit', 'range', 'not']) q[m] = () => q;
    q.eq = (c, v) => { filters.push((r) => r[c] === v); return q; };
    q.neq = (c, v) => { filters.push((r) => r[c] !== v); return q; };
    q.is = (c, v) => { filters.push((r) => (r[c] ?? null) === v); return q; };
    q.lt = (c, v) => { filters.push((r) => r[c] != null && r[c] < v); return q; };
    q.in = (c, v) => { filters.push((r) => v.includes(r[c])); return q; };
    q.update = (p) => { patch = p; return q; };
    return q;
  };
  const rpc = async (name, args) => {
    if (name === 'create_credit_note') { // one per invoice and refund, like the SQL
      const has = (n) => n.p_invoice_id === args.p_invoice_id && n.p_refund_id === args.p_refund_id;
      if (!mockDb.credit_notes.some(has)) mockDb.credit_notes.push(args);
      return { data: {}, error: null };
    }
    const { p } = args;
    const paise = (side) => p.lines.reduce((s, l) => s + Math.round(l[side] * 100), 0);
    if (paise('debit') !== paise('credit')) return { data: null, error: { message: 'unbalanced' } };
    if (!mockDb.journal.some((e) => e.source_type === p.source_type && e.source_id === p.source_id)) mockDb.journal.push(p);
    return { data: 'je', error: null };
  };
  return { supabaseAdmin: { from, rpc } };
});

// Razorpay remembers what was refunded and reversed, so a repeat call can be caught.
const mockState = {};
const mockRzp = {
  payments: {
    fetch: jest.fn(async () => ({ amount_refunded: mockState.refunded })),
    refund: jest.fn(async (_id, { amount }) => { mockState.refunded += amount; return { id: 'rfnd_1' }; }),
  },
  transfers: {
    fetch: jest.fn(async () => ({ ...mockState.transfer })),
    reverse: jest.fn(),
    edit: jest.fn(async (_id, p) => Object.assign(mockState.transfer, p)),
  },
};
jest.mock('../../services/razorpayConfig', () => ({ getClient: async () => mockRzp, isConfigured: async () => true }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn(), updateCalendarEvent: jest.fn(), deleteCalendarEvent: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../services/hostWebhooks', () => ({ enqueueBookingEvent: jest.fn().mockResolvedValue() }));
jest.mock('../../services/payoutEmails', () => ({ sendEarningReversed: jest.fn().mockResolvedValue(), sendPayoutSent: jest.fn().mockResolvedValue() }));
jest.mock('../../services/platformConfig', () => ({
  ...jest.requireActual('../../services/platformConfig'),
  getConfig: async () => ({ payoutReconcilerMode: 'live', clearingDays: 7 }),
}));
jest.mock('../../services/payoutEligibility', () => ({ isPayoutEligible: async () => ({ eligible: true, reasons: [] }) }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const { cancelBookingRecord, markNoShow } = require('../../controllers/bookingController');
const { computeSettlementBalance } = require('../../services/settlementService');
const { payableBookings } = require('../../services/payoutRail');
const { computeBreakdown, round2 } = require('../../lib/pricingEngine');
const { recordBookingRefund } = require('../../services/bookingCapture');
const { trimHeldTransfer } = require('../../services/routeAutoPayoutService');
const { sendEarningReversed } = require('../../services/payoutEmails');
const { reconcile } = require('../../services/payoutReconciler');
const { adminAlert } = require('../../utils/adminAlert');
const { getTransactions } = require('../../controllers/vendorController');
const { splitPolicyRefund } = require('../../lib/hostPayoutDue');
const { ACCOUNTS } = require('../../lib/ledgerAccounts');
const { orderPaymentEntry } = require('../../services/ledger/journalTemplates');

const HOUR = 3600000;
const CLEARING_DAYS = 7;
// pct = commission %. keepsHalf / keepsAll = the host's payout at 6-24 h and under 6 h.
const PLANS = [
  { plan: 'Starter', pct: 9, tcsRate: 0, keepsHalf: 433.8, keepsAll: 887.8 },
  { plan: 'Pro', pct: 0, tcsRate: 0, keepsHalf: 478.8, keepsAll: 977.8 },
  { plan: 'Starter with TCS', pct: 9, tcsRate: 0.02, keepsHalf: 423.8, keepsAll: 867.8 },
];

// A paid ₹1,000 booking exactly as capture leaves it: snapshot, ORDER_PAYMENT entry, held
// transfer. Withholding rates are deliberately non-statutory.
function seed({ pct = 9, tcsRate = 0, hoursToStart, ...over }) {
  const m = computeBreakdown({ servicePrice: 1000, commissionPercentage: pct, razorpayFee: 20.2, tdsRate: 0.002, tcsRate });
  const at = Date.now() + hoursToStart * HOUR;
  const b = {
    id: 'b1', host_id: 'h1', guest_id: 'g1', guest_name: 'G', status: 'confirmed',
    payment_status: 'paid', settlement_status: 'pending_completion',
    razorpay_payment_id: 'pay_1', razorpay_transfer_id: 'trf_1', transfer_status: 'pending',
    scheduled_at: new Date(at).toISOString(), transfer_hold_until: new Date(at + 24.5 * HOUR).toISOString(),
    service_price: 1000, services: { title: 'Session', price: 1000, duration: 30 },
    customer_total: m.customerTotal, vendor_amount: m.vendorPayout,
    platform_fee_amount: m.platformFee, platform_fee_gst: m.gst, platform_fee_gross: m.platformFeeGross,
    commission_applied: m.commission, commission_gst: m.commissionGst, commission_taxable: m.commissionTaxable,
    tds_amount: m.tds, tcs_amount: m.tcs, razorpay_fee_actual: 20.2, razorpay_tax_actual: 0, ...over,
  };
  mockDb.bookings = [b];
  mockState.refunded = 0;
  mockState.transfer = { id: 'trf_1', amount: Math.round(b.vendor_amount * 100), amount_reversed: 0, on_hold: true, status: 'processed', notes: { booking_id: 'b1' } };
  const entry = orderPaymentEntry({ ...b, booking_id: b.id });
  mockDb.journal = [{ source_type: 'ORDER_PAYMENT', source_id: b.id, lines: entry.lines }];
  mockDb.credit_notes = [];
  mockDb.invoices = ['booking', ...(m.commission > 0 ? ['commission'] : [])]
    .map((source_type) => ({ id: `inv-${source_type}`, source_type, source_id: 'b1', invoice_number: source_type, issued_at: new Date().toISOString() }));
  return b;
}

const settle = async () => { for (let i = 0; i < 60; i++) await new Promise((r) => setImmediate(r)); };
const cancels = async (cancelledBy, opts) => {
  const b = seed(opts);
  await cancelBookingRecord({ ...b }, { cancelledBy, actorUserId: cancelledBy === 'guest' ? 'g1' : 'h1' });
  await settle();
  return b;
};
const guestCancels = (opts) => cancels('guest', opts);
// Everything the host has, or will have, coming from this booking (any bucket).
const balance = () => computeSettlementBalance('h1', CLEARING_DAYS);
const hostStands = async () => (await balance()).lifetimeEarned;
// Credit left on an account. 2000 Vendor Payables = what the books say is payable to the host.
const credit = (code) => round2(mockDb.journal.flatMap((e) => e.lines)
  .filter((l) => l.account_code === code).reduce((s, l) => s + l.credit - l.debit, 0)) || 0; // no -0
const booksOwe = () => credit(ACCOUNTS.VENDOR_PAYABLES);
const commissionKept = () => credit(ACCOUNTS.COMMISSION_REVENUE);
const refundedPaise = () => mockRzp.payments.refund.mock.calls.map((c) => c[1].amount);
// What Razorpay will hand the host when the hold lifts.
const heldRupees = () => (mockState.transfer.amount - mockState.transfer.amount_reversed) / 100;
// The hold has lapsed: run the payout cron.
const holdLapses = async (b) => { b.transfer_hold_until = new Date(Date.now() - HOUR).toISOString(); await reconcile(); await settle(); };

const reverses = async (_id, { amount } = {}) => {
  const t = mockState.transfer;
  t.amount_reversed += amount ?? t.amount - t.amount_reversed;
  t.status = t.amount_reversed === t.amount ? 'reversed' : 'partially_reversed';
  return { id: 'rvrsl_1' };
};
beforeEach(() => { jest.clearAllMocks(); mockRzp.transfers.reverse.mockImplementation(reverses); });

describe.each(PLANS)('$plan: guest cancels a paid ₹1,000 booking', ({ pct, tcsRate, keepsHalf, keepsAll }) => {
  test('24 h or more: full price back, nothing for the host, payable cleared', async () => {
    const b = await guestCancels({ pct, tcsRate, hoursToStart: 30 });
    expect(refundedPaise()).toEqual([100000]);
    expect(b.transfer_status).toBe('reversed');
    expect(heldRupees()).toBe(0);
    expect(await hostStands()).toBe(0);
    expect(booksOwe()).toBe(0);
    expect(sendEarningReversed).toHaveBeenCalled();
  });

  test('6 to 24 h: half refunded, the host keeps the payout on the other half', async () => {
    const before = seed({ pct, tcsRate, hoursToStart: 10 });
    const [tds, tcs, commission] = [credit(ACCOUNTS.TDS_PAYABLE), credit(ACCOUNTS.TCS_PAYABLE), commissionKept()];
    const b = await guestCancels({ pct, tcsRate, hoursToStart: 10 });
    expect(refundedPaise()).toEqual([50000]);
    expect(await hostStands()).toBe(keepsHalf);
    expect(heldRupees()).toBe(keepsHalf);
    expect(booksOwe()).toBe(keepsHalf);
    expect(credit(ACCOUNTS.TDS_PAYABLE)).toBe(round2(tds / 2));
    expect(credit(ACCOUNTS.TCS_PAYABLE)).toBe(round2(tcs / 2));
    expect(Math.abs(commissionKept() - commission / 2)).toBeLessThan(0.011);
    expect(credit(ACCOUNTS.REFUND_LOSSES)).toBe(0);
    expect(sendEarningReversed).not.toHaveBeenCalled();
    // The booking-time snapshot is never rewritten.
    expect(b.vendor_amount).toBe(before.vendor_amount);
    expect(b).toMatchObject({ status: 'cancelled', payment_status: 'paid', refunded_amount: 500 });

    await holdLapses(b);
    expect(mockState.transfer.on_hold).toBe(false);
    expect(heldRupees()).toBe(keepsHalf);
    expect(b.transfer_status).toBe('processed');
    expect((await balance()).paidOut).toBe(keepsHalf);
    expect(booksOwe()).toBe(0);
  });

  test('under 6 h: no refund, the transfer stays held and pays the full payout', async () => {
    const b = await guestCancels({ pct, tcsRate, hoursToStart: 2 });
    expect(refundedPaise()).toEqual([]);
    expect(mockRzp.transfers.reverse).not.toHaveBeenCalled();
    expect(await hostStands()).toBe(keepsAll);
    expect(booksOwe()).toBe(keepsAll);

    await holdLapses(b);
    expect((await balance()).paidOut).toBe(keepsAll);
    expect(booksOwe()).toBe(0);
  });

  test('the host cancels late: everything back to the guest, nothing for the host', async () => {
    await cancels('host', { pct, tcsRate, hoursToStart: 10 });
    expect(refundedPaise()).toEqual([101000]);
    expect(heldRupees()).toBe(0);
    expect(await hostStands()).toBe(0);
  });
});

describe('GST credit notes: exactly what the refund took off our income', () => {
  const notes = () => mockDb.credit_notes.map((n) => [n.p_invoice_id, n.p_recipient_id, n.p_taxable, n.p_gst]);
  // Net effect of the REFUND entries on our two GST-bearing incomes.
  const reversedIn = (code) => round2(mockDb.journal.filter((e) => e.source_type === 'REFUND').flatMap((e) => e.lines)
    .filter((l) => l.account_code === code).reduce((s, l) => s + l.debit, 0));

  test('6 to 24 h, Starter: half the commission, to the host; the guest fee is kept', async () => {
    await guestCancels({ hoursToStart: 10 });
    expect(notes()).toEqual([['inv-commission', 'h1', 38.14, 6.86]]);
  });

  test('24 h or more, Starter: all of the commission', async () => {
    await guestCancels({ hoursToStart: 30 });
    expect(notes()).toEqual([['inv-commission', 'h1', 76.27, 13.73]]);
  });

  test('the host cancels: the commission to the host and the platform fee to the guest', async () => {
    const b = await cancels('host', { hoursToStart: 10 });
    expect(notes()).toEqual([
      ['inv-commission', 'h1', 76.27, 13.73],
      ['inv-booking', 'g1', b.platform_fee_amount, b.platform_fee_gst],
    ]);
  });

  test('no refund, or no commission on the plan: no note', async () => {
    await guestCancels({ hoursToStart: 2 });
    expect(notes()).toEqual([]);
    await guestCancels({ pct: 0, hoursToStart: 10 });
    expect(notes()).toEqual([]);
  });

  test.each([['guest', 10], ['guest', 30], ['host', 10]])('%s cancels %i h ahead: notes equal the ledger', async (who, hoursToStart) => {
    await cancels(who, { hoursToStart });
    expect(round2(mockDb.credit_notes.reduce((s, n) => s + n.p_taxable, 0)))
      .toBe(round2(reversedIn(ACCOUNTS.COMMISSION_REVENUE) + reversedIn(ACCOUNTS.PLATFORM_FEE_REVENUE)));
    expect(round2(mockDb.credit_notes.reduce((s, n) => s + n.p_gst, 0))).toBe(reversedIn(ACCOUNTS.GST_PAYABLE));
  });

  test('the webhook for the same refund asks for the same note again', async () => {
    await guestCancels({ hoursToStart: 10 });
    await recordBookingRefund({ paymentId: 'pay_1', refundAmountPaise: 50000, refundId: 'rfnd_1' });
    expect(notes()).toHaveLength(1);
  });
});

test('the refund follows the tiers saved on the booking, not fixed hours', async () => {
  const tiers = [{ hours: 48, pct: 1 }, { hours: 24, pct: 0.5 }, { hours: 0, pct: 0 }];
  await guestCancels({ hoursToStart: 30, cancellation_policy: { tiers } });
  expect(refundedPaise()).toEqual([50000]);
  expect(await hostStands()).toBe(433.8);
});

// The session is over but auto-complete (2 h hold) has not run: status is still 'confirmed'.
test('a guest cancel after the session ended does not remove the host payout', async () => {
  const b = await guestCancels({ hoursToStart: -1 });
  expect(await hostStands()).toBe(b.vendor_amount);
});

describe('6 to 24 h, when things repeat or go wrong', () => {
  const webhook = (paise, refundId) => recordBookingRefund({ paymentId: 'pay_1', refundAmountPaise: paise, refundId });

  test('the refund webhook for the same refund changes nothing', async () => {
    const b = await guestCancels({ hoursToStart: 10 });
    await webhook(50000, 'rfnd_1');
    expect(mockRzp.transfers.reverse).toHaveBeenCalledTimes(1);
    expect(mockDb.journal.filter((e) => e.source_type === 'REFUND')).toHaveLength(1);
    expect(b.settlement_status).toBe('eligible_for_settlement');
    expect(heldRupees()).toBe(433.8);
  });

  test('a further refund on top of the policy one removes the payout', async () => {
    const b = await guestCancels({ hoursToStart: 10 });
    mockState.refunded += 50000;
    await webhook(50000, 'rfnd_2');
    expect(heldRupees()).toBe(0);
    expect(b.settlement_status).toBe('not_eligible');
    expect(await hostStands()).toBe(0);
  });

  test('a goodwill refund under 6 h removes the payout', async () => {
    const b = await guestCancels({ hoursToStart: 2 });
    mockState.refunded = 100000;
    await webhook(100000, 'rfnd_g');
    expect(heldRupees()).toBe(0);
    expect(b.settlement_status).toBe('not_eligible');
  });

  test('refund call fails: the host share is already right and an admin is told', async () => {
    mockRzp.payments.refund.mockRejectedValueOnce(new Error('gateway down'));
    await guestCancels({ hoursToStart: 10 });
    expect(heldRupees()).toBe(433.8);
    expect(await hostStands()).toBe(433.8);
    expect(adminAlert).toHaveBeenCalled();
  });

  test('part reversal keeps failing: an admin is told, and the cron never lifts the hold on too much', async () => {
    mockRzp.transfers.reverse.mockRejectedValue(new Error('no balance'));
    const b = await guestCancels({ hoursToStart: 10 });
    expect(adminAlert).toHaveBeenCalled();
    await holdLapses(b);
    expect(mockState.transfer.on_hold).toBe(true);
    expect(b.transfer_status).toBe('pending');

    // Razorpay recovers: the next run takes the excess back first, then pays.
    mockRzp.transfers.reverse.mockImplementation(reverses);
    await reconcile(); await settle();
    expect(heldRupees()).toBe(433.8);
    expect(b.transfer_status).toBe('processed');
  });

  test('trimming twice reverses once', async () => {
    const b = await guestCancels({ hoursToStart: 10 });
    expect(await trimHeldTransfer(b)).toMatchObject({ ok: true, skipped: 'nothing_to_reverse' });
    expect(mockRzp.transfers.reverse).toHaveBeenCalledTimes(1);
  });

  test('no transfer yet: the share is owed, and only the share is payable', async () => {
    await guestCancels({ hoursToStart: 10, razorpay_transfer_id: null, transfer_status: null });
    expect((await balance()).clearing).toBe(433.8);
    expect(await payableBookings('h1')).toHaveLength(1);
  });
});

test('to the paisa: refund legs add up and the host share plus the part taken back is the payout', () => {
  for (let price = 50; price <= 5000; price += 37) {
    for (const pct of [0, 9]) {
      for (const share of [0.25, 0.5, 0.75]) {
        const m = computeBreakdown({ servicePrice: price, commissionPercentage: pct, razorpayFee: price * 0.0202, tdsRate: 0.002, tcsRate: 0.02 });
        const { refund, keeps, legs } = splitPolicyRefund({
          service_price: price, vendor_amount: m.vendorPayout, tds_amount: m.tds, tcs_amount: m.tcs,
          commission_taxable: m.commissionTaxable, commission_gst: m.commissionGst,
          scheduled_at: new Date(Date.now() + HOUR).toISOString(),
          cancellation_policy: { tiers: [{ hours: 0, pct: share }] },
        });
        expect(round2(Object.values(legs).reduce((x, y) => x + y, 0))).toBe(refund);
        expect(round2(keeps + legs.vendor_amount)).toBe(round2(m.vendorPayout));
        expect(keeps).toBeGreaterThan(0);
      }
    }
  }
});

test('the host lists show the kept share, and the lines still add up', async () => {
  const b = await guestCancels({ hoursToStart: 10 });
  const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
  await getTransactions({ user: { id: 'h1' }, query: {} }, res);
  const [tx] = res.json.mock.calls[0][0].data;
  expect(tx).toMatchObject({ vendor_amount: 433.8, commission_applied: 45, tds_amount: 1, refunded_amount: 500 });
  expect(round2(1000 - tx.refunded_amount - tx.commission_applied - 20.2 - tx.tds_amount - tx.tcs_amount)).toBe(tx.vendor_amount);
  expect(b.vendor_amount).toBe(887.8); // the row itself is untouched
});

describe('cancels that must not bring a payout back', () => {
  test('payout already reversed after a reported problem', async () => {
    await guestCancels({ hoursToStart: 2, transfer_status: 'reversed' });
    expect(await hostStands()).toBe(0);
  });

  test('booking already taken out of settlement', async () => {
    await guestCancels({ hoursToStart: 2, settlement_status: 'not_eligible' });
    expect(await hostStands()).toBe(0);
  });
});

test('no-show: marked by the host, no refund, transfer stays held, full payout stands', async () => {
  const b = seed({ hoursToStart: -2 });
  const res = { status: jest.fn(() => res), json: jest.fn(() => res) };
  await markNoShow({ params: { id: 'b1' }, user: { id: 'h1' }, headers: {} }, res);
  await settle();
  expect(b.status).toBe('no_show');
  expect(b.settlement_status).toBe('eligible_for_settlement');
  expect(mockRzp.transfers.reverse).not.toHaveBeenCalled();
  expect(refundedPaise()).toEqual([]);
  expect(await hostStands()).toBe(b.vendor_amount);
});
