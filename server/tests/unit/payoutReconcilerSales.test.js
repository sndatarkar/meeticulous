'use strict';
/**
 * payoutReconciler over sale sources: bookings run regardless; product / course /
 * membership rows are scanned ONLY while route_sale_payouts is ON; a sale table
 * missing its v3.248 columns is skipped without breaking the run.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/razorpayConfig', () => ({ getClient: jest.fn() }));
jest.mock('../../services/platformConfig', () => ({ getConfig: jest.fn() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn() }));
jest.mock('../../services/payoutEligibility', () => ({ isPayoutEligible: jest.fn() }));
jest.mock('../../services/routeAutoPayoutService', () => ({
  createHeldTransferForBooking: jest.fn(), createHeldTransferForSale: jest.fn(),
  finalizeReleasedTransfer: jest.fn(), finalizeReleased: jest.fn(),
  applyTransferSettlement: jest.fn(() => Promise.resolve({ settled: false })),
}));
jest.mock('../../services/routeAccountService', () => ({ createLinkedAccount: jest.fn() }));
jest.mock('../../services/payoutEmails', () => ({
  sendVerificationNeeded: jest.fn(() => Promise.resolve()), sendPayoutFailed: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn(() => Promise.resolve({ sent: true })) }));
jest.mock('../../utils/logger', () => ({ securityLog: jest.fn() }));

const { supabaseAdmin } = require('../../config/supabase');
const razorpayConfig = require('../../services/razorpayConfig');
const platformConfig = require('../../services/platformConfig');
const { isFeatureEnabled } = require('../../services/featureFlags');
const { isPayoutEligible } = require('../../services/payoutEligibility');
const route = require('../../services/routeAutoPayoutService');
const payoutEmails = require('../../services/payoutEmails');
const { securityLog } = require('../../utils/logger');
const { reconcile } = require('../../services/payoutReconciler');

// Per-table scan results: owed[table] for the `.is(razorpay_transfer_id, null)` scan,
// matured[table] for the `.not(razorpay_transfer_id, is, null)` scan.
let owed, matured, errors, tablesRead, updates;
beforeEach(() => {
  jest.clearAllMocks();
  owed = {}; matured = {}; errors = {}; tablesRead = []; updates = [];
  platformConfig.getConfig.mockResolvedValue({ payoutReconcilerMode: 'live' });
  isFeatureEnabled.mockResolvedValue(false);
  isPayoutEligible.mockResolvedValue({ eligible: true, reasons: [], accountId: 'acc' });
  route.createHeldTransferForSale.mockResolvedValue({ ok: true, transferId: 'trf_s' });
  route.createHeldTransferForBooking.mockResolvedValue({ ok: true, transferId: 'trf_b' });
  supabaseAdmin.from.mockImplementation((table) => {
    const c = { kind: null, write: false };
    for (const m of ['select', 'eq', 'lt', 'limit', 'in']) c[m] = jest.fn(() => c);
    c.is = jest.fn((col) => { if (col === 'razorpay_transfer_id') c.kind = 'owed'; return c; });
    c.not = jest.fn((col) => { if (col === 'razorpay_transfer_id') c.kind = 'matured'; return c; });
    c.update = jest.fn((p) => { c.write = true; updates.push({ table, p }); return c; });
    c.maybeSingle = () => Promise.resolve({ data: null });
    c.upsert = jest.fn(() => Promise.resolve({ error: null }));
    c.then = (resolve) => {
      if (c.write) return resolve({ error: null });
      if (c.kind) tablesRead.push(`${table}:${c.kind}`);
      if (c.kind && errors[table]) return resolve({ data: null, error: errors[table] });
      if (c.kind === 'owed') return resolve({ data: owed[table] || [] });
      if (c.kind === 'matured') return resolve({ data: matured[table] || [] });
      return resolve({ data: [] });
    };
    return c;
  });
  razorpayConfig.getClient.mockResolvedValue({ transfers: { fetch: jest.fn(), edit: jest.fn() }, products: { fetch: jest.fn() } });
});

const saleRow = (o = {}) => ({ id: 'pp1', host_id: 'h1', razorpay_payment_id: 'pay_s', vendor_amount: 90, payment_status: 'paid', transfer_status: null, transfer_attempts: 0, created_at: '2026-12-01', ...o });

test('flag OFF: no sale table is even read; bookings still reconcile', async () => {
  owed.bookings = [{ id: 'bk1', host_id: 'h1', razorpay_payment_id: 'pay_b', vendor_amount: 10, settlement_status: 'eligible_for_settlement', transfer_attempts: 0 }];
  owed.product_purchases = [saleRow()];
  const r = await reconcile();
  expect(isFeatureEnabled).toHaveBeenCalledWith('route_sale_payouts');
  expect(tablesRead.filter((t) => !t.startsWith('bookings'))).toEqual([]);
  expect(route.createHeldTransferForBooking).toHaveBeenCalledTimes(1);
  expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  expect(r.created).toBe(1);
});

test('flag ON: owed sales of every source get a held transfer via the sale entry point', async () => {
  isFeatureEnabled.mockResolvedValue(true);
  owed.product_purchases = [saleRow()];
  owed.course_purchases = [saleRow({ id: 'cp1' })];
  owed.membership_charges = [saleRow({ id: 'mc1', paid_at: '2026-12-01', settlement_status: 'pending_completion' })];
  const r = await reconcile();
  expect(route.createHeldTransferForSale.mock.calls.map((c) => [c[0], c[1].id])).toEqual([['product', 'pp1'], ['course', 'cp1'], ['membership', 'mc1']]);
  expect(route.createHeldTransferForSale).toHaveBeenCalledWith('product', expect.anything(), { paymentId: 'pay_s', vendorAmount: 90 });
  expect(updates.some((u) => u.table === 'product_purchases' && u.p.transfer_attempts === 1)).toBe(true);
  expect(r.created).toBe(3);
});

test('flag ON: demo, sub-₹1 and retry-capped sales are not driven; no booking-only email for a sale', async () => {
  isFeatureEnabled.mockResolvedValue(true);
  owed.product_purchases = [
    saleRow({ id: 'd', razorpay_payment_id: 'pay_demo_1' }),
    saleRow({ id: 's', vendor_amount: 0.5 }),
    saleRow({ id: 'c', transfer_attempts: 99 }),
  ];
  const r = await reconcile();
  expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
  expect(r.blocked).toBe(1);
  expect(payoutEmails.sendPayoutFailed).not.toHaveBeenCalled();
});

test('flag ON: matured sale is released + finalised on the sale table; a refunded one is not', async () => {
  isFeatureEnabled.mockResolvedValue(true);
  const fetch = jest.fn((id) => Promise.resolve({ id, status: 'processed', on_hold: true }));
  const edit = jest.fn();
  razorpayConfig.getClient.mockResolvedValue({ transfers: { fetch, edit }, products: { fetch: jest.fn() } });
  matured.course_purchases = [
    saleRow({ id: 'ok', razorpay_transfer_id: 'trf_ok', transfer_status: 'pending', transfer_hold_until: '2000-01-01' }),
    saleRow({ id: 'rf', payment_status: 'refunded', razorpay_transfer_id: 'trf_rf', transfer_status: 'pending', transfer_hold_until: '2000-01-01' }),
  ];
  const r = await reconcile();
  expect(edit).toHaveBeenCalledTimes(1);
  expect(edit).toHaveBeenCalledWith('trf_ok', { on_hold: false });
  expect(route.finalizeReleased).toHaveBeenCalledWith('course', expect.objectContaining({ id: 'ok' }), null);
  expect(route.finalizeReleasedTransfer).not.toHaveBeenCalled();
  expect(r.released).toBe(1);
});

test('flag ON: a sale table without v3.248 columns is skipped and logged; the rest still run', async () => {
  isFeatureEnabled.mockResolvedValue(true);
  errors.product_purchases = { code: '42703', message: 'column product_purchases.transfer_status does not exist' };
  owed.course_purchases = [saleRow({ id: 'cp1' })];
  await expect(reconcile()).resolves.toBeTruthy();
  expect(securityLog).toHaveBeenCalledWith('payout_reconcile_sale_skipped', expect.objectContaining({ source: 'product', schema: true }));
  expect(route.createHeldTransferForSale).toHaveBeenCalledWith('course', expect.anything(), expect.anything());
});

test('observe mode: sales are counted but never moved', async () => {
  platformConfig.getConfig.mockResolvedValue({ payoutReconcilerMode: 'observe' });
  isFeatureEnabled.mockResolvedValue(true);
  owed.product_purchases = [saleRow()];
  const r = await reconcile();
  expect(r.candidates).toBe(1);
  expect(route.createHeldTransferForSale).not.toHaveBeenCalled();
});
