'use strict';
/**
 * What moving from Starter to Pro really saves on an appointment.
 *
 * Starter's rate is all-in: it covers the payment charge and TDS. Pro takes 0%
 * commission, but the payment charge and TDS then come off the host's payout. So
 * the saving is the Starter rate LESS those two, never the whole rate.
 */
const { round2, WITHHOLDING_DEFAULTS } = require('./pricingEngine');

// Razorpay's 2% plus 18% GST. Display and upgrade maths only: a real booking always
// uses the fee Razorpay reports. Client twin: GATEWAY_RATE in client/src/data/plans.js.
const GATEWAY_RATE = 0.0236;

/** Fraction of the price a Starter host would keep extra on Pro. 9 → 0.0654. */
const proSavingRate = (starterPct) =>
  Math.max(0, Number(starterPct) / 100 - GATEWAY_RATE - WITHHOLDING_DEFAULTS.tdsRate);

/** Commission a Starter host paid → rupees Pro would have saved them on the same bookings. */
const proSavingFromCommission = (commissionPaid, starterPct) => {
  const pct = Number(starterPct);
  return pct > 0 ? round2(((Number(commissionPaid) || 0) / (pct / 100)) * proSavingRate(pct)) : 0;
};

/** Monthly bookings (₹, rounded up) at which a Pro price per month pays for itself. */
const proBreakEven = (pricePerMonth, starterPct) => {
  const rate = proSavingRate(starterPct);
  return rate > 0 ? Math.ceil(Number(pricePerMonth) / rate) : null;
};

module.exports = { GATEWAY_RATE, proSavingRate, proSavingFromCommission, proBreakEven };
