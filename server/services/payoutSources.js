/**
 * payoutSources.js — the rows that can owe a host money on the Route rail.
 *
 * One map, so routeAutoPayoutService / payoutReconciler can drive bookings and
 * instant-delivery sales (products, courses, membership charges) through the SAME
 * held-transfer code instead of a copy per table. Kept in its own module (not in
 * routeAutoPayoutService) so the reconciler can read it while that service is mocked.
 *
 *   table            the row's table (all carry the v3.99/v3.116/v3.124 transfer columns;
 *                    sales get them from v3.225 / v3.248)
 *   sale             true = instant delivery, no completion step. Held until
 *                    paidAt + settlement_clearing_days (how settlementService matures
 *                    them) and only driven while the route_sale_payouts flag is ON.
 *   paidAt           column the sale's clearing window starts from
 *   ledgerSourceType journal source type for the release (SETTLEMENT) entry. null =
 *                    no entry yet: each sale surface wires its own ledger leg.
 *   captureSourceType journal source type of the capture entry that CREDITED Vendor
 *                    Payables for the row. When set, the release posts its SETTLEMENT
 *                    only once that entry exists (a release must never debit payables
 *                    that were never credited); otherwise ledgerReconciler posts it later.
 *                    Products and courses reuse SETTLEMENT: idempotent on (SETTLEMENT, row
 *                    id) and row ids are UUIDs distinct from booking ids.
 *   cols             reconciler scan columns (sales only; bookings keep their own select)
 */
'use strict';

const SALE_COLS = 'id, host_id, razorpay_payment_id, vendor_amount, payment_status, razorpay_transfer_id, transfer_status, transfer_attempts, transfer_hold_until';

const SOURCES = {
  booking:    { key: 'booking',    table: 'bookings',           sale: false, paidAt: null,         ledgerSourceType: 'SETTLEMENT' },
  product:    { key: 'product',    table: 'product_purchases',  sale: true,  paidAt: 'created_at', ledgerSourceType: 'SETTLEMENT', captureSourceType: 'PRODUCT_PAYMENT', cols: `${SALE_COLS}, created_at` },
  course:     { key: 'course',     table: 'course_purchases',   sale: true,  paidAt: 'created_at', ledgerSourceType: 'SETTLEMENT', captureSourceType: 'COURSE_PAYMENT', cols: `${SALE_COLS}, created_at` },
  membership: { key: 'membership', table: 'membership_charges', sale: true,  paidAt: 'paid_at',    ledgerSourceType: 'SETTLEMENT', captureSourceType: 'MEMBERSHIP_PAYMENT', cols: `${SALE_COLS}, paid_at, settlement_status` },
};
const SALE_SOURCES = Object.values(SOURCES).filter((s) => s.sale);

// Money-movement flag for the sale sources. Fail-closed in featureFlags: a missing
// row or read error must never start moving money.
const SALE_FLAG = 'route_sale_payouts';

function getSource(key) {
  const src = SOURCES[key];
  if (!src) throw new Error(`payoutSources: unknown source "${key}"`);
  return src;
}

module.exports = { SOURCES, SALE_SOURCES, SALE_FLAG, getSource };
