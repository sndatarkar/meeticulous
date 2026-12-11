'use strict';
/**
 * Route rail groundwork for sales (product / course / membership):
 *   • one source map drives the same held-transfer code as bookings
 *   • new transfers carry notes.source + source_id (bookings keep booking_id)
 *   • webhooks / reverseByPaymentId resolve the row across sources
 *   • sales only move behind route_sale_payouts; demo money and a missing v3.248
 *     schema never move money
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/razorpayConfig', () => ({ isConfigured: jest.fn(() => Promise.resolve(true)), getClient: jest.fn() }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/ledger/postingService', () => ({ post: jest.fn(() => Promise.resolve()) }));
jest.mock('../../services/ledger/journalTemplates', () => ({ payoutEntry: jest.fn(() => ({ lines: [] })) }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn() }));
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../services/payoutEmails', () => ({ sendPayoutSent: jest.fn(() => Promise.resolve()), sendEarningReversed: jest.fn(() => Promise.resolve()) }));

const { supabaseAdmin } = require('../../config/supabase');
const razorpayConfig = require('../../services/razorpayConfig');
const platformConfig = require('../../services/platformConfig');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { post } = require('../../services/ledger/postingService');
const payoutEmails = require('../../services/payoutEmails');
const { SOURCES, SALE_SOURCES, SALE_FLAG } = require('../../services/payoutSources');
const svc = require('../../services/routeAutoPayoutService');

// Table-aware fake: rows[table] answers maybeSingle; writes are recorded with their table.
let st;
beforeEach(() => {
  jest.clearAllMocks();
  st = { rows: {}, writes: [], reads: [], claimError: null, claimRows: [{ id: 'x' }] };
  platformConfig.getConfig.mockResolvedValue({ feeOnlyMode: false, clearingDays: 7 });
  isFeatureEnabled.mockResolvedValue(true);
  supabaseAdmin.from.mockImplementation((table) => {
    const c = { table, patch: null };
    for (const m of ['select', 'eq', 'is', 'or']) c[m] = jest.fn(() => c);
    c.update = jest.fn((p) => { c.patch = p; st.writes.push({ table, patch: p }); return c; });
    c.maybeSingle = jest.fn(() => {
      if (table === 'kyc_submissions') return Promise.resolve({ data: { razorpay_account_id: 'acc_H' }, error: null });
      if (!c.patch) st.reads.push(table);
      return Promise.resolve({ data: st.rows[table] || null, error: null });
    });
    c.then = (resolve) => (c.patch?.transfer_status === 'creating'
      ? resolve(st.claimError ? { data: null, error: st.claimError } : { data: st.claimRows, error: null })
      : resolve({ error: null }));
    return c;
  });
});
const writesTo = (t) => st.writes.filter((w) => w.table === t).map((w) => w.patch);
const client = (existing = []) => ({ payments: {
  transfer: jest.fn(() => Promise.resolve({ items: [{ id: 'trf_new', status: 'pending' }] })),
  fetchTransfer: jest.fn(() => Promise.resolve({ items: existing })),
} });
const sale = (o = {}) => ({ id: 'pp-1', host_id: 'h1', payment_status: 'paid', created_at: new Date().toISOString(), ...o });

describe('source map', () => {
  test('bookings plus the three sale tables, sales flagged', () => {
    expect(Object.fromEntries(Object.entries(SOURCES).map(([k, v]) => [k, v.table]))).toEqual({
      booking: 'bookings', product: 'product_purchases', course: 'course_purchases', membership: 'membership_charges',
    });
    expect(SALE_SOURCES.map((s) => s.key)).toEqual(['product', 'course', 'membership']);
    expect(SOURCES.booking.ledgerSourceType).toBe('SETTLEMENT');
    expect(SOURCES.course).toMatchObject({ ledgerSourceType: 'SETTLEMENT', captureSourceType: 'COURSE_PAYMENT' });
    expect(SOURCES.membership).toMatchObject({ ledgerSourceType: 'SETTLEMENT', captureSourceType: 'MEMBERSHIP_PAYMENT' });
    expect(SALE_FLAG).toBe('route_sale_payouts');
  });
});

describe('createHeldTransfer per source', () => {
  test('a product sale claims and patches product_purchases, notes carry source + source_id', async () => {
    const rz = client(); razorpayConfig.getClient.mockResolvedValue(rz);
    const res = await svc.createHeldTransfer('product', sale(), { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res).toMatchObject({ ok: true, transferId: 'trf_new' });
    expect(writesTo('product_purchases')[0]).toMatchObject({ transfer_status: 'creating' });
    expect(writesTo('product_purchases').pop()).toMatchObject({ razorpay_transfer_id: 'trf_new', transfer_status: 'pending' });
    expect(writesTo('bookings')).toHaveLength(0);
    const tr = rz.payments.transfer.mock.calls[0][1].transfers[0];
    expect(tr.notes).toEqual({ source: 'product', source_id: 'pp-1', host_id: 'h1' });
  });

  test('a sale is held until paid + clearing days', async () => {
    razorpayConfig.getClient.mockResolvedValue(client());
    const paid = Date.now() - 2 * 86400000;
    const res = await svc.createHeldTransfer('membership', { id: 'mc-1', host_id: 'h1', paid_at: new Date(paid).toISOString() }, { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res.onHoldUntil).toBe(Math.floor((paid + 7 * 86400000) / 1000));
  });

  test('booking transfers keep notes.booking_id alongside the source', async () => {
    const rz = client(); razorpayConfig.getClient.mockResolvedValue(rz);
    await svc.createHeldTransferForBooking({ id: 'bk-1', host_id: 'h1', scheduled_at: new Date().toISOString(), services: { duration: 30 } }, { paymentId: 'pay_1', vendorAmount: 90 });
    expect(rz.payments.transfer.mock.calls[0][1].transfers[0].notes).toEqual({ source: 'booking', source_id: 'bk-1', host_id: 'h1', booking_id: 'bk-1' });
  });

  test('adopts an existing transfer tagged for this sale; a booking_id-only tag is not this sale', async () => {
    const rz = client([
      { id: 'trf_bk', status: 'pending', notes: { booking_id: 'pp-1' } },
      { id: 'trf_mine', status: 'pending', on_hold_until: 2000000000, notes: { source: 'course', source_id: 'pp-1' } },
    ]);
    razorpayConfig.getClient.mockResolvedValue(rz);
    const res = await svc.createHeldTransfer('course', sale(), { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res).toMatchObject({ ok: true, transferId: 'trf_mine' });
    expect(rz.payments.transfer).not.toHaveBeenCalled();
  });

  test.each(['booking', 'product', 'course', 'membership'])('demo money is never moved (%s)', async (source) => {
    const res = await svc.createHeldTransfer(source, sale(), { paymentId: 'pay_demo_9', vendorAmount: 90 });
    expect(res).toEqual({ ok: false, skipped: 'demo_payment' });
    expect(razorpayConfig.getClient).not.toHaveBeenCalled();
  });

  test('₹1 floor applies to sales too', async () => {
    expect(await svc.createHeldTransfer('product', sale(), { paymentId: 'pay_1', vendorAmount: 0.5 }))
      .toEqual({ ok: false, skipped: 'below_min_transfer' });
  });

  test('fee-only mode keeps sales dormant', async () => {
    platformConfig.getConfig.mockResolvedValue({ feeOnlyMode: true });
    expect(await svc.createHeldTransfer('product', sale(), { paymentId: 'pay_1', vendorAmount: 90 }))
      .toEqual({ ok: false, skipped: 'fee_only_mode' });
  });

  test('schema fallback: a sale table without v3.248 is never transferred', async () => {
    st.claimError = { code: '42703', message: 'column "transfer_status" does not exist' };
    const rz = client(); razorpayConfig.getClient.mockResolvedValue(rz);
    const res = await svc.createHeldTransfer('product', sale(), { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res).toEqual({ ok: false, skipped: 'claimed_elsewhere' });
    expect(rz.payments.transfer).not.toHaveBeenCalled();
  });

  test('unknown source is a programming error', async () => {
    await expect(svc.createHeldTransfer('nope', sale(), {})).rejects.toThrow(/unknown source/);
  });
});

describe('createHeldTransferForSale (the surface entry point)', () => {
  test('flag OFF → nothing happens', async () => {
    isFeatureEnabled.mockResolvedValue(false);
    const res = await svc.createHeldTransferForSale('product', sale(), { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res).toEqual({ ok: false, skipped: 'flag_off' });
    expect(isFeatureEnabled).toHaveBeenCalledWith('route_sale_payouts');
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });

  test('bookings are not a sale source', async () => {
    expect(await svc.createHeldTransferForSale('booking', sale(), {})).toEqual({ ok: false, skipped: 'not_a_sale_source' });
  });

  test('refunded / cancelled rows are skipped', async () => {
    expect(await svc.createHeldTransferForSale('product', sale({ payment_status: 'refunded' }), { paymentId: 'pay_1', vendorAmount: 90 }))
      .toEqual({ ok: false, skipped: 'not_paid' });
    expect(await svc.createHeldTransferForSale('membership', sale({ settlement_status: 'cancelled' }), { paymentId: 'pay_1', vendorAmount: 90 }))
      .toEqual({ ok: false, skipped: 'not_eligible' });
  });

  test('flag ON → creates the held transfer', async () => {
    razorpayConfig.getClient.mockResolvedValue(client());
    const res = await svc.createHeldTransferForSale('course', sale(), { paymentId: 'pay_1', vendorAmount: 90 });
    expect(res).toMatchObject({ ok: true, transferId: 'trf_new' });
    expect(writesTo('course_purchases').pop()).toMatchObject({ razorpay_transfer_id: 'trf_new' });
  });
});

describe('webhooks resolve the row across sources', () => {
  test('transfer.processed with notes.source=course finalises the course row and posts its SETTLEMENT', async () => {
    st.rows.course_purchases = { id: 'cp-1', host_id: 'h1', vendor_amount: 50, razorpay_transfer_id: 'trf_c', transfer_status: 'pending' };
    st.rows.journal_entries = { id: 'je-capture' };               // COURSE_PAYMENT credited Vendor Payables
    const res = await svc.handleBookingTransferWebhook({ id: 'trf_c', status: 'processed', notes: { source: 'course', source_id: 'cp-1' } });
    expect(res).toEqual({ handled: true });
    expect(st.reads[0]).toBe('course_purchases');                 // notes point straight at the table
    expect(writesTo('course_purchases').some((p) => p.transfer_status === 'processed')).toBe(true);
    expect(writesTo('bookings')).toHaveLength(0);
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'SETTLEMENT', sourceId: 'cp-1' }));
    expect(payoutEmails.sendPayoutSent).not.toHaveBeenCalled();
  });

  test('course release never debits Vendor Payables its COURSE_PAYMENT never credited', async () => {
    const { securityLog } = require('../../utils/logger');
    st.rows.course_purchases = { id: 'cp-1', host_id: 'h1', vendor_amount: 50, razorpay_transfer_id: 'trf_c', transfer_status: 'pending' };
    const res = await svc.handleBookingTransferWebhook({ id: 'trf_c', status: 'processed', notes: { source: 'course', source_id: 'cp-1' } });
    expect(res).toEqual({ handled: true });
    expect(post).not.toHaveBeenCalled();                          // deferred to the ledger reconciler
    expect(securityLog).toHaveBeenCalledWith('route_settlement_ledger_deferred', expect.objectContaining({ source: 'course', id: 'cp-1' }));
    expect(writesTo('course_purchases').some((p) => p.transfer_status === 'processed')).toBe(true);
  });

  test('a sale source without a ledger leg yet still posts nothing on release', async () => {
    st.rows.membership_charges = { id: 'mc-1', host_id: 'h1', vendor_amount: 50, razorpay_transfer_id: 'trf_m', transfer_status: 'pending' };
    await svc.handleBookingTransferWebhook({ id: 'trf_m', status: 'processed', notes: { source: 'membership', source_id: 'mc-1' } });
    expect(post).not.toHaveBeenCalled();
  });

  test('a transfer without notes is found by lookup across tables', async () => {
    st.rows.membership_charges = { id: 'mc-1', host_id: 'h1', vendor_amount: 50, razorpay_transfer_id: 'trf_m', transfer_status: 'pending' };
    const res = await svc.handleBookingTransferWebhook({ id: 'trf_m', status: 'reversed' });
    expect(res).toEqual({ handled: true });
    expect(st.reads.slice(0, 4)).toEqual(['bookings', 'product_purchases', 'course_purchases', 'membership_charges']);
    expect(writesTo('membership_charges')[0]).toMatchObject({ transfer_status: 'reversed' });
  });

  test('settlement leg lands on the table the notes name', async () => {
    await svc.applyTransferSettlement({ id: 'trf_p', settlement_status: 'pending', notes: { source: 'product', source_id: 'pp-1' } });
    expect(writesTo('product_purchases')[0]).toMatchObject({ transfer_settlement_status: 'pending' });
    expect(st.reads).toHaveLength(0); // no lookup needed
  });

  test('reverseByPaymentId reverses a product sale\'s held transfer', async () => {
    st.rows.product_purchases = { id: 'pp-1', host_id: 'h1', razorpay_transfer_id: 'trf_p', transfer_status: 'pending' };
    const reverse = jest.fn(() => Promise.resolve({ id: 'rvsl' }));
    razorpayConfig.getClient.mockResolvedValue({ transfers: { reverse } });
    const res = await svc.reverseByPaymentId('pay_p', 'dispute');
    expect(res).toEqual({ ok: true, reversed: true });
    expect(reverse).toHaveBeenCalledWith('trf_p', {});
    expect(writesTo('product_purchases')[0]).toMatchObject({ transfer_status: 'reversed' });
    expect(payoutEmails.sendEarningReversed).not.toHaveBeenCalled();
  });
});

describe('product ledger leg (Route product payouts)', () => {
  test('releasing a product transfer posts the SETTLEMENT entry keyed on the purchase', async () => {
    st.rows.journal_entries = { id: 'je-pay' };   // PRODUCT_PAYMENT already booked
    st.rows.product_purchases = { id: 'pp-9', host_id: 'h1', vendor_amount: 75, razorpay_transfer_id: 'trf_p9', transfer_status: 'pending' };
    const res = await svc.handleBookingTransferWebhook({ id: 'trf_p9', status: 'processed', notes: { source: 'product', source_id: 'pp-9' } });
    expect(res).toEqual({ handled: true });
    expect(post).toHaveBeenCalledWith(expect.objectContaining({ sourceType: 'SETTLEMENT', sourceId: 'pp-9' }));
    expect(writesTo('product_purchases').some((p) => p.transfer_status === 'processed')).toBe(true);
    expect(payoutEmails.sendPayoutSent).not.toHaveBeenCalled(); // booking-only template; in-app notice covers it
  });
});
