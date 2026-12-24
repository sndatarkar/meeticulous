'use strict';
/**
 * What a paid booking settles to when the GUEST cancels, per window, and on a no-show.
 *
 * Real code: bookingController (cancel / no-show), refundService, bookingCapture,
 * routeAutoPayoutService, settlementService, payoutRail, pricingEngine, journalTemplates.
 * Faked: the database, Razorpay, notifications.
 *
 * `test.failing` marks the proposed late-cancellation rule, pending confirmation. Turn
 * each into a plain `test` with the exact agreed amounts once the rule is confirmed.
 */
const mockDb = { bookings: [], journal: [] };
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
    q.update = (p) => { patch = p; return q; };
    return q;
  };
  const rpc = async (_name, { p }) => {
    const paise = (side) => p.lines.reduce((s, l) => s + Math.round(l[side] * 100), 0);
    if (paise('debit') !== paise('credit')) return { data: null, error: { message: 'unbalanced' } };
    if (!mockDb.journal.some((e) => e.source_type === p.source_type && e.source_id === p.source_id)) mockDb.journal.push(p);
    return { data: 'je', error: null };
  };
  return { supabaseAdmin: { from, rpc } };
});

const mockRzp = {
  payments: {
    fetch: jest.fn(async () => ({ amount_refunded: 0 })),
    refund: jest.fn(async () => ({ id: 'rfnd_1' })),
  },
  transfers: { reverse: jest.fn(async () => ({ id: 'rvrsl_1' })) },
};
jest.mock('../../services/razorpayConfig', () => ({ getClient: async () => mockRzp, isConfigured: async () => true }));
jest.mock('../../config/google', () => ({ createCalendarEvent: jest.fn(), updateCalendarEvent: jest.fn(), deleteCalendarEvent: jest.fn() }));
jest.mock('../../services/notificationEngine', () => ({ send: jest.fn().mockResolvedValue() }));
jest.mock('../../services/hostWebhooks', () => ({ enqueueBookingEvent: jest.fn().mockResolvedValue() }));
jest.mock('../../services/payoutEmails', () => ({ sendEarningReversed: jest.fn().mockResolvedValue(), sendPayoutSent: jest.fn().mockResolvedValue() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn() }));

const { cancelBookingRecord, markNoShow } = require('../../controllers/bookingController');
const { computeSettlementBalance } = require('../../services/settlementService');
const { payableBookings } = require('../../services/payoutRail');
const { computeBreakdown, round2 } = require('../../lib/pricingEngine');
const { orderPaymentEntry } = require('../../services/ledger/journalTemplates');

const HOUR = 3600000;
const CLEARING_DAYS = 7;
const PLANS = [['Starter', 9], ['Pro', 0]];

// A paid ₹1,000 booking exactly as capture leaves it: snapshot, ORDER_PAYMENT entry, held
// transfer. Withholding is a deliberately non-statutory fixture amount.
function seed({ pct = 9, hoursToStart }) {
  const m = computeBreakdown({ servicePrice: 1000, commissionPercentage: pct, razorpayFee: 20.2, tdsRate: 0.002, tcsRate: 0 });
  const b = {
    id: 'b1', host_id: 'h1', guest_id: 'g1', guest_name: 'G', status: 'confirmed',
    payment_status: 'paid', settlement_status: 'pending_completion',
    razorpay_payment_id: 'pay_1', razorpay_transfer_id: 'trf_1', transfer_status: 'pending',
    scheduled_at: new Date(Date.now() + hoursToStart * HOUR).toISOString(),
    service_price: 1000, services: { title: 'Session', price: 1000, duration: 30 },
    customer_total: m.customerTotal, vendor_amount: m.vendorPayout,
    platform_fee_amount: m.platformFee, platform_fee_gst: m.gst, platform_fee_gross: m.platformFeeGross,
    commission_applied: m.commission, commission_gst: m.commissionGst, commission_taxable: m.commissionTaxable,
    tds_amount: m.tds, tcs_amount: m.tcs, razorpay_fee_actual: 20.2, razorpay_tax_actual: 0,
  };
  mockDb.bookings = [b];
  const entry = orderPaymentEntry({ ...b, booking_id: b.id });
  mockDb.journal = [{ source_type: 'ORDER_PAYMENT', source_id: b.id, lines: entry.lines }];
  return b;
}

const settle = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
const guestCancels = async (opts) => {
  const b = seed(opts);
  await cancelBookingRecord({ ...b }, { cancelledBy: 'guest', actorUserId: 'g1' });
  await settle();
  return b;
};
// Everything the host has, or will have, coming from this booking (any bucket).
const hostStands = async () => (await computeSettlementBalance('h1', CLEARING_DAYS)).lifetimeEarned;
// Vendor Payables (2000): what the books say is still payable to the host.
const booksOwe = () => round2(mockDb.journal.flatMap((e) => e.lines)
  .filter((l) => l.account_code === '2000').reduce((s, l) => s + l.credit - l.debit, 0));
const refundedPaise = () => mockRzp.payments.refund.mock.calls.map((c) => c[1].amount);

beforeEach(() => jest.clearAllMocks());

describe.each(PLANS)('%s: guest cancels a paid ₹1,000 booking', (_plan, pct) => {
  test('24 h or more: full price back, nothing for the host, payable cleared', async () => {
    await guestCancels({ pct, hoursToStart: 30 });
    expect(refundedPaise()).toEqual([100000]);
    expect(await hostStands()).toBe(0);
    expect(booksOwe()).toBe(0);
  });

  test('6 to 24 h: today half is refunded, the transfer is reversed, the host settles to 0', async () => {
    const b = await guestCancels({ pct, hoursToStart: 10 });
    const payout = b.vendor_amount;
    expect(refundedPaise()).toEqual([50000]);
    expect(mockRzp.transfers.reverse).toHaveBeenCalled();
    expect(b.settlement_status).toBe('not_eligible');
    expect(await hostStands()).toBe(0);
    expect(await payableBookings('h1')).toEqual([]);
    expect(booksOwe()).toBe(round2(payout - 500));
  });

  test('under 6 h: today nothing is refunded, the transfer is reversed, the host settles to 0', async () => {
    const b = await guestCancels({ pct, hoursToStart: 2 });
    expect(refundedPaise()).toEqual([]);
    expect(mockRzp.transfers.reverse).toHaveBeenCalled();
    expect(b.settlement_status).toBe('cancelled');
    expect(await hostStands()).toBe(0);
    expect(await payableBookings('h1')).toEqual([]);
    expect(booksOwe()).toBe(b.vendor_amount);
  });

  test.failing('6 to 24 h: the host keeps a payout on the part not refunded', async () => {
    await guestCancels({ pct, hoursToStart: 10 });
    expect(await hostStands()).toBeGreaterThan(0);
  });

  test.failing('under 6 h: the host keeps the full payout', async () => {
    const b = await guestCancels({ pct, hoursToStart: 2 });
    expect(await hostStands()).toBe(b.vendor_amount);
  });
});

// The session is over but auto-complete (2 h hold) has not run: status is still 'confirmed'.
test.failing('a guest cancel after the session ended does not remove the host payout', async () => {
  const b = await guestCancels({ hoursToStart: -1 });
  expect(await hostStands()).toBe(b.vendor_amount);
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
