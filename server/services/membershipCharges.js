'use strict';
/**
 * membershipCharges.js — the record of membership money.
 *
 * Before this, a membership charge left no trace: the webhook moved
 * current_period_end forward and threw the payment entity away. Razorpay billed
 * the member monthly and we held no amount, no payment id, no commission, no
 * withholding — so membership revenue was invisible to the payout rail, the
 * settlement balance, and the TDS/TCS and GST reports, all of which read rows.
 *
 * This writes that row, then (for a new row only) posts its MEMBERSHIP_PAYMENT
 * journal entry and asks the Route rail for a held transfer of the host's share —
 * see joinPayoutRail. The transfer itself is gated (route_sale_payouts flag).
 *
 * Two rules it must not break:
 *   IDEMPOTENT — Razorpay redelivers webhooks and the reconciler replays them.
 *     One payment is one row, enforced by a unique index, not by hope. A duplicate
 *     row would later become a duplicate payout.
 *   NEVER BLOCKING — entitlement is what the member paid for. If bookkeeping fails
 *     (missing table, bad config), it is logged and swallowed: the member keeps the
 *     access they bought and we reconcile the record later.
 *
 * Money math comes from lib/pricingEngine — the same engine bookings use — so the
 * same host gets the same commission and withholding whichever way they earned.
 * A membership adds no platform fee on top (the tier price IS what Razorpay bills),
 * so platformFee is 0 here and customer_total equals the amount charged.
 */

const { supabaseAdmin } = require('../config/supabase');
const { computeBreakdown, resolveWithholding } = require('../lib/pricingEngine');
const platformConfig = require('./platformConfig');
const planService = require('./planService');
const featureFlags = require('./featureFlags');
const razorpayConfig = require('./razorpayConfig');
const { isLoadTestMode } = require('../config/loadTestMode');
const { securityLog } = require('../utils/logger');
const { trackSale } = require('./saleEvents');

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const paiseToRupees = (p) => round2((Number(p) || 0) / 100);

// Same schema-fallback convention as membershipController: until v3.225 is applied,
// writes degrade to a logged no-op rather than failing the webhook.
const MISSING_TABLE_RE = /relation .* does not exist|Could not find the table|schema cache/i;
const isMissingTable = (err) => err && MISSING_TABLE_RE.test(err.message || '');
const isUniqueViolation = (err) => err
  && (err.code === '23505' || /duplicate key|unique constraint/i.test(err.message || ''));

/**
 * The host's tax position, as the withholding engine wants it. Fails safe in the
 * same direction bookings do: an unreadable host is treated as having no PAN
 * exemption evidence, so we withhold rather than quietly not withholding.
 */
async function loadHostTaxContext(hostId) {
  const { data: host } = await supabaseAdmin
    .from('profiles')
    .select('id, plan, plan_expires_at, host_entity_type, billing_details')
    .eq('id', hostId).maybeSingle();

  const { data: panRow } = await supabaseAdmin
    .from('kyc_submissions')
    .select('user_id').eq('user_id', hostId).not('pan_number', 'is', null).maybeSingle();

  return { host: host || null, hasPan: !!panRow };
}

/**
 * Turn an amount actually charged into the full money snapshot for one charge.
 *
 * @param {object} p
 * @param {string} p.hostId
 * @param {number} p.grossInr          what the member paid (the tier price, or the
 *                                     prorated difference on an upgrade)
 * @param {number} [p.razorpayFeeInr]  actual gateway fee, platform-borne (all-in). Razorpay's
 *                                     `fee` INCLUDES its `tax`, so this is the total.
 * @param {number} [p.razorpayTaxInr]  GST on that fee (the part of it that is tax)
 */
async function buildChargeSnapshot({ hostId, grossInr, razorpayFeeInr = 0, razorpayTaxInr = 0 }) {
  const cfg = await platformConfig.getConfig();
  // Stored the way bookings/products/courses store it: fee_actual EXCLUDES tax, so
  // fee_actual + tax_actual is the gateway's whole cut, borne by Meeticulous (all-in).
  const feeTotal = round2(razorpayFeeInr);
  const tax = round2(Math.min(Number(razorpayTaxInr) || 0, feeTotal));
  const { host, hasPan } = await loadHostTaxContext(hostId);

  // Commission % follows the host's own plan, exactly as a booking does. An expired
  // paid plan falls back to free — resolveVendorPlan owns that judgement. Pricing
  // v2: the plan's `memberships` rate (commission_rates, scalar fallback).
  const planSlug = planService.resolveVendorPlan(host || {});
  const commissionPct = await planService.getRate(planSlug, 'memberships');

  const withholdingEnabled = await featureFlags.isFeatureEnabled('tds_tcs_v2');
  const { tdsRate, tcsRate } = resolveWithholding({
    enabled: withholdingEnabled,
    entityType: host?.host_entity_type,
    hasPan,
    hasGstin: !!(host?.billing_details?.gstin),
    fyGrossToDate: null, // same as bookings: no FY tally yet, so it fails safe
    config: cfg,
  });

  const pricing = computeBreakdown({
    servicePrice: round2(grossInr),
    commissionPercentage: commissionPct,
    platformFee: 0,          // a tier price carries no fee on top
    gstRate: cfg.gstRate,
    razorpayFee: feeTotal,
    tdsRate,
    tcsRate,
    allIn: true, // founder 2026-12-11: host gets price − commission; gateway + TDS/TCS are ours
  });

  return {
    customer_total: round2(grossInr),
    platform_fee_amount: 0,
    platform_fee_gst: 0,
    commission_applied: pricing.commission,
    commission_gst: pricing.commissionGst,
    commission_taxable: pricing.commissionTaxable,
    commission_percentage: commissionPct,
    razorpay_fee_actual: round2(Math.max(0, feeTotal - tax)),
    razorpay_tax_actual: tax,
    tds_amount: pricing.tds,
    tcs_amount: pricing.tcs,
    gst_rate: cfg.gstRate,
    vendor_amount: pricing.vendorPayout,
    host_plan_type: planSlug,
  };
}

/**
 * A NEW charge row joins the books and the payout rail:
 *   1. MEMBERSHIP_PAYMENT journal entry (host share → Vendor Payables). postSafe
 *      never throws; a miss is healed by ledgerReconciler.
 *   2. a HELD Route transfer of vendor_amount to the host's linked account,
 *      released at paid_at + settlement_clearing_days. Fire-and-forget and gated
 *      inside createHeldTransferForSale (route_sale_payouts flag, ₹1 floor, demo
 *      money, fee-only, linked account); a miss is retried by payoutReconciler.
 * Runs only for a freshly inserted row, so a redelivered webhook (unique-index
 * duplicate) can neither post twice nor transfer twice.
 */
async function joinPayoutRail(charge) {
  const { postSafe } = require('./ledger/postingService');
  const { membershipPaymentEntry } = require('./ledger/journalTemplates');
  await postSafe({
    sourceType: 'MEMBERSHIP_PAYMENT',
    sourceId: charge.id,
    journalDate: (charge.paid_at || '').slice(0, 10) || null,
    template: membershipPaymentEntry(charge),
  });
  require('./routeAutoPayoutService')
    .createHeldTransferForSale('membership', charge, {
      paymentId: charge.razorpay_payment_id, vendorAmount: charge.vendor_amount,
    })
    .catch((e) => securityLog('membership_charge_transfer_failed', { id: charge.id, error: e.message }));
}

/** Insert, treating "already there" as success — the unique index is the guard. */
async function insertCharge(row, context) {
  const { data, error } = await supabaseAdmin
    .from('membership_charges').insert(row).select('id').single();
  if (!error) {
    const id = data?.id || null;
    if (id) {
      try { await joinPayoutRail({ ...row, id }); } catch (e) {
        // Ledger template threw (non-numeric amount): the row stands; the reconciler
        // and the admin alert surface it. Never cost the member their access.
        securityLog('membership_charge_rail_failed', { ...context, id, error: e.message });
      }
      // Commission tax invoice to the host (BAS-COM), new rows only so a redelivered
      // webhook cannot mint twice. Best-effort; skips itself when there is no commission.
      try {
        await require('./commissionInvoice').generateCommissionInvoice({ ...row, id }, 'commission_membership');
      } catch (e) {
        securityLog('membership_commission_invoice_failed', { ...context, id, error: e.message });
      }
    }
    return { recorded: true, id };
  }

  if (isUniqueViolation(error)) return { recorded: false, duplicate: true };
  if (isMissingTable(error)) {
    securityLog('membership_charge_schema_fallback', context);
    return { recorded: false, reason: 'missing_table' };
  }
  throw error;
}

/**
 * Is this the first money on a new membership? The subscription minted by an upgrade is
 * not: the upgrade itself was the sale. A failed read counts as a renewal, because a
 * missed sale in a report is better than an invented one.
 */
async function isFirstCharge(rzpSub, paymentId) {
  if (rzpSub.notes?.from_upgrade) return false;
  try {
    const { data, error } = await supabaseAdmin.from('membership_charges').select('id')
      .eq('razorpay_subscription_id', rzpSub.id).neq('razorpay_payment_id', paymentId)
      .limit(1).maybeSingle();
    return !error && !data;
  } catch (_) { return false; }
}

/**
 * Record one recurring membership charge, from the signature-verified webhook.
 * `rzpPayment` is the payment entity Razorpay sends with subscription.charged —
 * it is where the real gateway fee comes from.
 */
async function recordSubscriptionCharge({ rzpSub, rzpPayment, subscriptionRow }) {
  try {
    const notes = rzpSub?.notes || {};
    if (!notes.host_id || !notes.member_id) return { recorded: false, reason: 'missing notes' };
    // subscription.activated carries no payment: nothing was charged, so there is
    // no money to record. The charge event that follows is the one that counts.
    if (!rzpPayment?.id) return { recorded: false, reason: 'no payment entity' };

    const grossInr = paiseToRupees(rzpPayment.amount);
    if (!(grossInr > 0)) return { recorded: false, reason: 'zero amount' };

    const snapshot = await buildChargeSnapshot({
      hostId: notes.host_id,
      grossInr,
      razorpayFeeInr: paiseToRupees(rzpPayment.fee),
      razorpayTaxInr: paiseToRupees(rzpPayment.tax),
    });

    const paidAt = rzpPayment.created_at ? new Date(rzpPayment.created_at * 1000).toISOString() : new Date().toISOString();
    const result = await insertCharge({
      member_id: notes.member_id, host_id: notes.host_id, tier_id: notes.tier_id || null,
      subscription_row_id: subscriptionRow?.id || null,
      kind: 'subscription',
      razorpay_subscription_id: rzpSub.id,
      razorpay_payment_id: rzpPayment.id,
      payment_status: 'paid',
      paid_at: paidAt,
      ...snapshot,
    }, { subscription_id: rzpSub?.id, payment_id: rzpPayment?.id });
    if (result.recorded) {
      const first = await isFirstCharge(rzpSub, rzpPayment.id);
      trackSale({
        userId: notes.member_id, event: first ? 'membership_purchased' : 'membership_renewed',
        props: { tier_id: notes.tier_id || null, host_id: notes.host_id },
        amount: grossInr, paymentId: rzpPayment.id, paidAt,
        consent: first ? notes.cc : undefined, // given for this purchase, not for renewals
      });
    }
    return result;
  } catch (err) {
    // Bookkeeping must never cost the member the access they paid for.
    securityLog('membership_charge_record_failed', {
      subscription_id: rzpSub?.id, payment_id: rzpPayment?.id, error: err.message,
    });
    return { recorded: false, error: err.message };
  }
}

/**
 * Record the one-time prorated difference a member pays to move up a tier.
 * Keyed on the order id, which is minted once per upgrade attempt.
 */
async function recordUpgradeCharge({ notes, orderId, paymentId, amountInr, subscriptionRow, req }) {
  try {
    if (!notes?.host_id || !notes?.member_id) return { recorded: false, reason: 'missing notes' };
    const grossInr = round2(amountInr);
    if (!(grossInr > 0)) return { recorded: false, reason: 'zero amount' };

    // The actual gateway fee, host-borne like every other charge. Razorpay's `fee`
    // (paise) INCLUDES `tax`. Best-effort, same as products/courses: if the fetch
    // fails we record 0 and log it — an upgrade the member has paid for must never
    // wait on bookkeeping. A 0 here overstates vendor_amount by the fee, so the log
    // line is the cue to correct the row before it is paid out.
    let feePaise = 0, taxPaise = 0;
    if (paymentId && !isLoadTestMode()) {
      try {
        const rzp = await razorpayConfig.getClient();
        const payment = await rzp.payments.fetch(paymentId);
        feePaise = Number(payment?.fee) || 0;
        taxPaise = Number(payment?.tax) || 0;
      } catch (feeErr) {
        securityLog('membership_upgrade_fee_fetch_failed', {
          order_id: orderId, payment_id: paymentId, error: feeErr.message,
        });
      }
    }

    const snapshot = await buildChargeSnapshot({
      hostId: notes.host_id,
      grossInr,
      razorpayFeeInr: paiseToRupees(feePaise),
      razorpayTaxInr: paiseToRupees(taxPaise),
    });

    const result = await insertCharge({
      member_id: notes.member_id, host_id: notes.host_id, tier_id: notes.tier_id || null,
      subscription_row_id: subscriptionRow?.id || null,
      kind: 'upgrade',
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId || null,
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
      ...snapshot,
    }, { order_id: orderId, payment_id: paymentId });
    if (result.recorded) {
      trackSale({
        userId: notes.member_id, event: 'membership_upgraded',
        props: { tier_id: notes.tier_id || null, host_id: notes.host_id }, amount: grossInr, paymentId, req,
      });
    }
    return result;
  } catch (err) {
    securityLog('membership_upgrade_charge_record_failed', { order_id: orderId, error: err.message });
    return { recorded: false, error: err.message };
  }
}

/**
 * What a receipt needs beyond the money: the cycle, the days it paid for, and which company
 * collected it (that changes when the Razorpay account does). A separate best-effort write, so
 * a missing column (v3.273) can never cost us the charge itself.
 */
async function annotateCharge(id, { cadence, periodStart, periodEnd }) {
  if (!id) return;
  try {
    const { seller } = require('../config/sellerIdentity');
    const { error } = await supabaseAdmin.from('membership_charges').update({
      billing_cadence: cadence || null, period_start: periodStart || null, period_end: periodEnd || null, collected_by: seller.legalName,
    }).eq('id', id);
    if (error) console.warn(`membership receipt details not stored: ${error.message}`);
  } catch (e) { console.warn(`membership receipt details not stored: ${e.message}`); }
}

module.exports = { annotateCharge, recordSubscriptionCharge, recordUpgradeCharge, buildChargeSnapshot, loadHostTaxContext };
