'use strict';
/**
 * hostPayoutDue — what a paid booking still pays the host.
 *
 * Normally that is the `vendor_amount` snapshot. When a GUEST cancels inside a window that
 * is not fully refundable, the host keeps the share of the price that is not refunded
 * (docs/payment-model.md §5.4): that share, less the same share of commission, TDS and TCS,
 * less the whole gateway charge (Razorpay does not return it, and the host bears it).
 * On an all-in booking the charge and the standard TDS/TCS are ours, so the host simply
 * keeps that share of their payout.
 *
 * Such a booking is status='cancelled' + settlement_status='eligible_for_settlement'; no
 * other path writes that pair. The amount is derived from the booking's own snapshots and
 * its cancellation time, so no snapshot column is ever rewritten.
 */
const { round2, resolveBookingServicePrice, borneWithholding, isAllInBooking, calculateTds, WITHHOLDING_DEFAULTS } = require('./pricingEngine');
const { refundPctFor } = require('./cancellationPolicy');

// Booking columns hostPayoutDue() reads, for callers that select explicitly. all_in is left
// out on purpose: borneWithholding() reads the terms from the amounts, so no payout read
// can fail on a database without v3.281.
const PAYOUT_DUE_COLS = 'vendor_amount, status, settlement_status, cancelled_at, scheduled_at, cancellation_policy, '
  + 'service_price, customer_total, platform_fee_amount, platform_fee_gst, '
  + 'commission_applied, commission_taxable, commission_gst, tds_amount, tcs_amount';

const num = (v) => Number(v) || 0;

/** ₹ a guest cancellation refunds: the booking's tiers, at the time it was cancelled. */
function policyRefund(b) {
  const at = b.cancelled_at ? new Date(b.cancelled_at).getTime() : Date.now();
  const hoursToStart = b.scheduled_at ? (new Date(b.scheduled_at).getTime() - at) / 3600000 : -1;
  return round2(resolveBookingServicePrice(b) * refundPctFor(hoursToStart, b.cancellation_policy?.tiers));
}

/**
 * Where the policy refund comes from, leg by leg (they add up to the refund, except on a
 * full refund, where the gateway charge is left over), and what the host keeps.
 */
function splitPolicyRefund(b) {
  const refund = policyRefund(b);
  const price = resolveBookingServicePrice(b);
  const share = (v) => (price > 0 ? round2(num(v) * (refund / price)) : 0);
  const commission = share(num(b.commission_taxable) + num(b.commission_gst));
  const commission_taxable = share(b.commission_taxable);
  const tds_amount = share(b.tds_amount);
  const tcs_amount = share(b.tcs_amount);
  const payout = Math.max(0, num(b.vendor_amount));
  // Our part of that tax, so not the host's to lose. Worked out from what the host bears, so
  // a host who bears none keeps exactly their share of price less commission.
  const borne = borneWithholding(b);
  const borne_withholding = borne > 0
    ? round2(tds_amount + tcs_amount - share(num(b.tds_amount) + num(b.tcs_amount) - borne)) : 0;
  const vendor_amount = Math.min(payout, Math.max(0, round2(refund - commission - tds_amount - tcs_amount + borne_withholding)));
  return {
    refund,
    keeps: round2(payout - vendor_amount),
    legs: { vendor_amount, commission_taxable, commission_gst: round2(commission - commission_taxable), tds_amount, tcs_amount, borne_withholding },
  };
}

/** True once a guest cancellation has left the host a payout. */
const keepsPayout = (b) => b?.status === 'cancelled' && b?.settlement_status === 'eligible_for_settlement';

/** Decide it, at the moment of a guest cancellation. `b` = the booking before the cancel. */
function guestCancelKeepsPayout(b) {
  if (b.payment_status !== 'paid') return false;
  // Already refunded, disputed or taken out of settlement: a cancel never brings it back.
  if (['cancelled', 'not_eligible'].includes(b.settlement_status)) return false;
  if (num(b.refunded_amount) > 0 || b.transfer_status === 'reversed') return false;
  const { refund, keeps } = splitPolicyRefund(b);
  // Already released and a refund is due: that refund is blocked until a human recovers it.
  if (refund > 0 && b.transfer_status === 'processed') return false;
  return keeps > 0;
}

/** ₹ due to the host for this booking (never negative). */
const hostPayoutDue = (b) => (keepsPayout(b) ? splitPolicyRefund(b).keeps : Math.max(0, num(b?.vendor_amount)));

/** ₹ of TDS an all-in host bears: only when the stored TDS is above the standard rate (no PAN on file). */
function hostExtraTds(b) {
  if (!isAllInBooking(b) || !(num(b.tds_amount) > calculateTds(resolveBookingServicePrice(b), WITHHOLDING_DEFAULTS))) return 0;
  return round2(num(b.tds_amount) + num(b.tcs_amount) - borneWithholding(b));
}

/**
 * DISPLAY copy of a booking with the money that applies after the cancellation. Never persist it or pay from it.
 * Adds `extra_tds` (above) and, on a late cancel, `refund_due`: the refund is recorded only once it is sent.
 */
function withPayoutDue(b) {
  const extra = b ? hostExtraTds(b) : 0;
  if (!keepsPayout(b)) return extra > 0 ? { ...b, extra_tds: extra } : b;
  const { refund, keeps, legs } = splitPolicyRefund(b);
  const left = (k) => round2(num(b[k]) - legs[k]);
  return {
    ...b,
    all_in: isAllInBooking(b), // the cut amounts below no longer show which terms it was on
    vendor_amount: keeps,
    commission_applied: round2(num(b.commission_applied) - legs.commission_taxable - legs.commission_gst),
    commission_taxable: left('commission_taxable'),
    commission_gst: left('commission_gst'),
    tds_amount: left('tds_amount'),
    tcs_amount: left('tcs_amount'),
    refund_due: refund,
    ...(extra > 0 ? { extra_tds: round2(extra - legs.tds_amount - legs.tcs_amount + legs.borne_withholding) } : {}),
  };
}

module.exports = { PAYOUT_DUE_COLS, policyRefund, splitPolicyRefund, keepsPayout, guestCancelKeepsPayout, hostPayoutDue, withPayoutDue };
