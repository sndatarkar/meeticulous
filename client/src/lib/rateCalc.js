// "What should I charge?" maths for the rate calculator in the pricing guides.
// Display only: the server works out every real payout. Rates come from morPricing.js.
import { CALC_PLANS, TDS_RATE, computeMorBreakdown } from './morPricing';

export const MIN_PAID_PRICE = 100; // lowest price a paid service can have
const ROUND_TO = 10;

/** What must reach you per session: (income wanted + costs) ÷ paid sessions. Null when there is no answer. */
export function neededPerSession({ income, costs, sessions }) {
  const total = Math.max(0, Number(income) || 0) + Math.max(0, Number(costs) || 0);
  const n = Number(sessions) || 0;
  return total > 0 && n >= 1 ? total / n : null;
}

/** The price, rounded up to the next ₹10, that leaves the host at least `needed` on this plan. */
export function priceFor(planKey, needed) {
  const { charge } = CALC_PLANS.find((p) => p.key === planKey);
  const receivesAt = (price) => computeMorBreakdown({ targetEarning: price, ...charge }).hostConsideration;
  const kept = 1 - charge.commissionRate - (charge.allIn ? 0 : charge.pgRate + TDS_RATE);
  // toFixed: 819 / 0.91 is a crumb over 900 in floating point, and must stay ₹900
  let price = Math.max(MIN_PAID_PRICE, Math.ceil(Number((needed / kept / ROUND_TO).toFixed(6))) * ROUND_TO);
  // The payment charge is also taken on the Platform Fee, which starts at ₹300, so a price can fall just short.
  while (receivesAt(price) < needed - 0.01) price += ROUND_TO;
  return { price, receives: receivesAt(price) };
}
