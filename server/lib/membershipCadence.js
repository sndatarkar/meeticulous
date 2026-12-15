'use strict';
/**
 * membershipCadence.js — monthly vs yearly membership billing (v3.254).
 *
 * A paid tier always has a monthly price (price_inr). A host MAY add a yearly
 * price (price_inr_yearly); only then is yearly offered. Cadence names follow
 * the Razorpay rail (razorpaySubscriptions.js): 'monthly' | 'annual'. The
 * client says 'yearly'; both are accepted.
 *
 * Pure: no I/O, so the money rules are unit-tested on their own.
 */
const { formatInr } = require('../utils/bookingEmailExtras');

/** 'monthly' | 'annual', or null for an unknown cadence. Missing = monthly. */
function normCadence(c) {
  if (c == null || c === '') return 'monthly';
  const v = String(c).toLowerCase().trim();
  if (v === 'monthly') return 'monthly';
  if (v === 'annual' || v === 'yearly') return 'annual';
  return null;
}

/** The amount (INR) one cycle of this cadence charges, or null if not offered. */
function tierPriceFor(tier, cadence) {
  const c = normCadence(cadence);
  const raw = c === 'annual' ? tier?.price_inr_yearly : tier?.price_inr;
  const n = Number(raw);
  return raw != null && n > 0 ? n : null;
}

/** Billing cycle length in days — the proration denominator. */
const cycleDays = (cadence) => (normCadence(cadence) === 'annual' ? 365 : 30);

/**
 * Why a host's yearly price is invalid, or null when it is fine. Empty = no
 * yearly option. A yearly price must beat 12 monthly charges (else nobody picks
 * it) and cost more than one month (else it is a typo).
 */
function yearlyPriceError(yearly, monthly) {
  if (yearly == null || yearly === '') return null;
  const y = Number(yearly);
  if (!Number.isInteger(y) || y <= 0) return 'Yearly price must be a positive whole amount.';
  const m = Number(monthly) || 0;
  if (m > 0 && y >= m * 12) return `Yearly price must be less than 12 × the monthly price (${formatInr(m * 12)}).`;
  if (m > 0 && y <= m) return 'Yearly price must be more than one month.';
  return null;
}

module.exports = { normCadence, tierPriceFor, cycleDays, yearlyPriceError };
