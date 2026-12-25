/**
 * ledgerReconciler.js — self-heal cron. Finds paid bookings, subscription
 * payments, product and course purchases and membership charges that have NO journal entry (posting failed at capture time) and
 * reposts them. Safe to run repeatedly: posting is idempotent on
 * (source_type, source_id). Scans a bounded recent window each run.
 */
'use strict';

const { supabaseAdmin } = require('../../config/supabase');
const {
  orderPaymentEntry, subscriptionPaymentEntry, productPaymentEntry, coursePaymentEntry, membershipPaymentEntry, payoutEntry,
} = require('./journalTemplates');
const { resolveBookingServicePrice, borneWithholding, isAllInBooking } = require('../../lib/pricingEngine');
const { isDemoPayment } = require('../../lib/demoPayment');
const { postSafe } = require('./postingService');
const { captureException } = require('../../utils/sentry');

const SCAN_LIMIT = 200;

/**
 * Map a paid `bookings` row to the snapshot orderPaymentEntry() expects.
 *
 * LOOPHOLE FIX (v4): this heal previously dropped `tds_amount`, `tcs_amount`
 * and `commission_taxable`. Without them orderPaymentEntry booked no TDS/TCS
 * credit and booked commission at its GROSS (GST-inclusive) value, so the entry
 * came out unbalanced by (tds + tcs) − commissionGst — e.g. ₹20.00 short on a
 * 0%-commission paid-plan booking. post_journal_entry() rejects an unbalanced
 * entry, so the repost threw and the booking's money NEVER reached the books:
 * money moved (guest charged, host paid), the ledger stayed empty, and the
 * reconciler could never heal it. Selecting and passing the three v4 columns
 * makes the healed entry reproduce the capture-time entry exactly.
 * Pure + exported so the balance is unit-tested without a DB.
 */
function orderSnapshotFromBooking(b) {
  return {
    booking_id: b.id,
    host_id: b.host_id,
    service_price: resolveBookingServicePrice(b), // the price charged, after any coupon
    platform_fee_amount: b.platform_fee_amount,
    platform_fee_gst: b.platform_fee_gst,
    commission_applied: b.commission_applied,
    commission_gst: b.commission_gst,
    commission_taxable: b.commission_taxable,   // v4: commission books at ex-GST value
    tds_amount: b.tds_amount,                    // v4: 194-O withheld from host (govt's)
    tcs_amount: b.tcs_amount,                    // v4: §52 collected from host (govt's)
    razorpay_fee_actual: b.razorpay_fee_actual,
    razorpay_tax_actual: b.razorpay_tax_actual,
    vendor_amount: b.vendor_amount,
    customer_total: b.customer_total,
    all_in: isAllInBooking(b),
    borne_withholding: borneWithholding(b),
  };
}

async function missingSourceIds(sourceType, ids) {
  if (!ids.length) return new Set();
  const { data, error } = await supabaseAdmin
    .from('journal_entries')
    .select('source_id')
    .in('source_id', ids)
    .eq('source_type', sourceType);
  if (error) throw new Error(`reconciler journal lookup failed: ${error.message}`);
  const posted = new Set((data || []).map((r) => r.source_id));
  return new Set(ids.filter((id) => !posted.has(id)));
}

async function reconcile() {
  let reposted = 0;

  // ── Paid bookings without an ORDER_PAYMENT entry ──
  const BASE = 'id, host_id, paid_at, customer_total, vendor_amount, platform_fee_amount, platform_fee_gst, commission_applied, commission_gst, commission_taxable, tds_amount, tcs_amount, razorpay_fee_actual, razorpay_tax_actual, services(price)';
  let bookings, bErr;
  // Newest columns first; a database missing them (v3.282, then v3.233) reads the older set.
  for (const cols of [`${BASE}, service_price, discount_amount, all_in`, `${BASE}, service_price, discount_amount`, BASE]) {
    ({ data: bookings, error: bErr } = await supabaseAdmin
      .from('bookings')
      .select(cols)
      .eq('payment_status', 'paid')
      .gt('customer_total', 0)
      .not('paid_at', 'is', null)
      .order('paid_at', { ascending: false })
      .limit(SCAN_LIMIT));
    if (!bErr || !/Could not find the|column.*does not exist/i.test(bErr.message || '')) break;
  }
  if (bErr) throw new Error(`reconciler booking scan failed: ${bErr.message}`);

  const missingBookings = await missingSourceIds('ORDER_PAYMENT', (bookings || []).map((b) => b.id));
  for (const b of bookings || []) {
    if (!missingBookings.has(b.id)) continue;
    // Per-row guard: a poison-pill row (template build throws on a non-finite
    // amount) must not abort the whole run — log and skip it.
    try {
      const id = await postSafe({
        sourceType: 'ORDER_PAYMENT',
        sourceId: b.id,
        journalDate: (b.paid_at || '').slice(0, 10) || null,
        template: orderPaymentEntry(orderSnapshotFromBooking(b)),
      });
      if (id) reposted += 1;
    } catch (err) {
      console.error(`Reconciler skipped booking ${b.id}:`, err.message);
      captureException(err, { job: 'ledger-reconcile', bookingId: b.id });
    }
  }

  // ── Subscription payments without a SUBSCRIPTION_PAYMENT entry ──
  const { data: subs, error: sErr } = await supabaseAdmin
    .from('subscription_payments')
    .select('*')
    .eq('status', 'paid')
    .order('paid_at', { ascending: false })
    .limit(SCAN_LIMIT);
  if (sErr) throw new Error(`reconciler subscription scan failed: ${sErr.message}`);

  const missingSubs = await missingSourceIds('SUBSCRIPTION_PAYMENT', (subs || []).map((s) => s.id));
  for (const s of subs || []) {
    if (!missingSubs.has(s.id)) continue;
    try {
      const id = await postSafe({
        sourceType: 'SUBSCRIPTION_PAYMENT',
        sourceId: s.id,
        journalDate: (s.paid_at || '').slice(0, 10) || null,
        template: subscriptionPaymentEntry(s),
      });
      if (id) reposted += 1;
    } catch (err) {
      console.error(`Reconciler skipped subscription ${s.id}:`, err.message);
      captureException(err, { job: 'ledger-reconcile', subscriptionPaymentId: s.id });
    }
  }

  // ── Paid product purchases without a PRODUCT_PAYMENT entry ──
  // Wrapped in its own try/catch so a pre-v3.37 DB (snapshot columns absent)
  // can't abort the booking/subscription heal that already ran above.
  try {
    const { data: products, error: pErr } = await supabaseAdmin
      .from('product_purchases')
      // select * (not a column list) so the v3.231 commission columns come along
      // when present and the scan still works on a DB without them.
      .select('*')
      .eq('payment_status', 'paid')
      .gt('amount_paid', 0)            // free products move no money → no entry
      .order('created_at', { ascending: false })
      .limit(SCAN_LIMIT);
    if (pErr) throw new Error(`reconciler product scan failed: ${pErr.message}`);

    const missingProducts = await missingSourceIds('PRODUCT_PAYMENT', (products || []).map((p) => p.id));
    const unbookedProducts = new Set();
    for (const p of products || []) {
      if (!missingProducts.has(p.id)) continue;
      try {
        const id = await postSafe({
          sourceType: 'PRODUCT_PAYMENT',
          sourceId: p.id,
          journalDate: (p.created_at || '').slice(0, 10) || null,
          template: productPaymentEntry({
            purchase_id: p.id, host_id: p.host_id,
            product_price: p.amount_paid, platform_fee: p.platform_fee,
            customer_total: p.customer_total, vendor_amount: p.vendor_amount,
            razorpay_fee_actual: p.razorpay_fee_actual, razorpay_tax_actual: p.razorpay_tax_actual,
            commission_applied: p.commission_applied, commission_gst: p.commission_gst,
            commission_taxable: p.commission_taxable,
            tds_amount: p.tds_amount, tcs_amount: p.tcs_amount, // v3.249 (absent → 0)
          }),
        });
        if (id) reposted += 1; else unbookedProducts.add(p.id);
      } catch (err) {
        unbookedProducts.add(p.id);
        console.error(`Reconciler skipped product purchase ${p.id}:`, err.message);
        captureException(err, { job: 'ledger-reconcile', productPurchaseId: p.id });
      }
    }
    reposted += await settleReleased('product', (products || []).filter((p) => !unbookedProducts.has(p.id)));
  } catch (err) {
    console.error('Reconciler product scan skipped:', err.message);
    captureException(err, { job: 'ledger-reconcile', phase: 'product-scan' });
  }

  // ── Paid course purchases without a COURSE_PAYMENT entry, and the Route release
  // (SETTLEMENT) that routeAutoPayoutService deferred because that entry was
  // missing when the transfer was released. Own try/catch, like products.
  try {
    reposted += await reconcileCourses();
  } catch (err) {
    console.error('Reconciler course scan skipped:', err.message);
    captureException(err, { job: 'ledger-reconcile', phase: 'course-scan' });
  }

  // ── Paid membership charges without a MEMBERSHIP_PAYMENT entry, and their
  // deferred Route release (SETTLEMENT). Own try/catch: a DB without the
  // MEMBERSHIP_PAYMENT source type (v3.251) must not abort the run.
  try {
    reposted += await reconcileMemberships();
  } catch (err) {
    console.error('Reconciler membership scan skipped:', err.message);
    captureException(err, { job: 'ledger-reconcile', phase: 'membership-scan' });
  }

  return { reposted };
}

async function reconcileCourses() {
  let reposted = 0;
  const { data, error } = await supabaseAdmin
    .from('course_purchases')
    .select('*')                       // select *: v3.250 / v3.248 columns when present
    .eq('payment_status', 'paid')
    .gt('amount_paid', 0)
    .order('created_at', { ascending: false })
    .limit(SCAN_LIMIT);
  if (error) throw new Error(`reconciler course scan failed: ${error.message}`);
  // vendor_amount NULL = pre-v3.246 row, never owed; demo money never moved.
  const rows = (data || []).filter((c) => c.vendor_amount != null && !isDemoPayment(c.razorpay_payment_id));

  const missing = await missingSourceIds('COURSE_PAYMENT', rows.map((c) => c.id));
  const unbooked = new Set();
  for (const c of rows) {
    if (!missing.has(c.id)) continue;
    try {
      const id = await postSafe({
        sourceType: 'COURSE_PAYMENT',
        sourceId: c.id,
        journalDate: (c.created_at || '').slice(0, 10) || null,
        template: coursePaymentEntry({ ...c, purchase_id: c.id }),
      });
      if (id) reposted += 1; else unbooked.add(c.id);
    } catch (err) {
      unbooked.add(c.id);
      console.error(`Reconciler skipped course purchase ${c.id}:`, err.message);
      captureException(err, { job: 'ledger-reconcile', coursePurchaseId: c.id });
    }
  }

  reposted += await settleReleased('course', rows.filter((c) => !unbooked.has(c.id)));
  return reposted;
}

// Released on Route, so the host's payable left: relieve it with the SETTLEMENT that
// routeAutoPayoutService deferred — but only for rows whose capture credit is on the
// books (callers pass those only: never debit payables that were not credited).
// Demo money never moved. Idempotent via missingSourceIds.
async function settleReleased(label, rows) {
  let reposted = 0;
  const released = rows.filter((r) => r.transfer_status === 'processed' && Number(r.vendor_amount) > 0
    && !isDemoPayment(r.razorpay_payment_id));
  const unsettled = await missingSourceIds('SETTLEMENT', released.map((r) => r.id));
  for (const r of released) {
    if (!unsettled.has(r.id)) continue;
    try {
      const id = await postSafe({
        sourceType: 'SETTLEMENT',
        sourceId: r.id,
        journalDate: (r.transfer_released_at || '').slice(0, 10) || null,
        template: payoutEntry({ host_id: r.host_id, amount: Number(r.vendor_amount), reference: r.razorpay_transfer_id }),
      });
      if (id) reposted += 1;
    } catch (err) {
      console.error(`Reconciler skipped ${label} settlement ${r.id}:`, err.message);
      captureException(err, { job: 'ledger-reconcile', [`${label}PurchaseId`]: r.id, phase: 'settlement' });
    }
  }
  return reposted;
}

async function reconcileMemberships() {
  let reposted = 0;
  const { data, error } = await supabaseAdmin
    .from('membership_charges')
    .select('*')
    .eq('payment_status', 'paid')
    .gt('customer_total', 0)
    .order('paid_at', { ascending: false })
    .limit(SCAN_LIMIT);
  if (error) throw new Error(`reconciler membership scan failed: ${error.message}`);
  const rows = (data || []).filter((c) => !isDemoPayment(c.razorpay_payment_id));

  const missing = await missingSourceIds('MEMBERSHIP_PAYMENT', rows.map((c) => c.id));
  const unbooked = new Set();
  for (const c of rows) {
    if (!missing.has(c.id)) continue;
    try {
      const id = await postSafe({
        sourceType: 'MEMBERSHIP_PAYMENT',
        sourceId: c.id,
        journalDate: (c.paid_at || '').slice(0, 10) || null,
        template: membershipPaymentEntry(c),
      });
      if (id) reposted += 1; else unbooked.add(c.id);
    } catch (err) {
      unbooked.add(c.id);
      console.error(`Reconciler skipped membership charge ${c.id}:`, err.message);
      captureException(err, { job: 'ledger-reconcile', membershipChargeId: c.id });
    }
  }
  reposted += await settleReleased('membership', rows.filter((c) => !unbooked.has(c.id)));
  return reposted;
}

module.exports = { reconcile, orderSnapshotFromBooking };
