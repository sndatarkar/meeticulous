/**
 * Client-side earnings math — a faithful mirror of the published /host-fees §4–5
 * payout model (the source of truth for what a host keeps). Kept as a tiny
 * duplicate rather than a shared package because the formula is a few lines and
 * the two runtimes (CJS server, ESM client) don't share a module boundary.
 *
 * SOURCE OF TRUTH IS /host-fees + server/lib/pricingEngine.js (pricing v2).
 * Guest pays = price + ₹10 booking fee, GST INCLUDED (none under ₹300).
 * Starter (allIn, founder 2026-12-25): host receives = price − commission, which covers the payment
 * charge, TDS at the PAN rate and TCS; with no PAN the TDS above that rate also comes off.
 * Pro: host receives = price − gateway(2% + 18% GST = 2.36% of the whole charge) − TDS − TCS.
 * Withholding per tds_tcs_v2: TDS 0.1% (194-O; 5% with no PAN), TCS 0.5% (§52)
 * only from a GST-registered host. The drift test (__tests__/morPricing.test.js)
 * asserts ₹1,000 → guest ₹1,010.00; Pro ₹975.16; Starter ₹910 (₹861 with no PAN).
 *
 * Used by the earnings calculator (pages/EarningsCalculator.jsx). Rates are
 * FRACTIONS (gstRate 0.18, commissionRate 0.09, pgRate 0.0236 — the real
 * gateway fee is what Razorpay charges and is only known at capture).
 *
 * NOTE: display/illustration only. Real pricing at booking time comes from the
 * server. Assumes the standard 18% GST rate; exempt/RCM categories differ.
 */

import {
  STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, GATEWAY_RATE, TDS_RATE, TDS_RATE_NO_PAN, TCS_RATE, PRICES, PRO_MONTHLY_INR,
} from '../data/plans.js';

export { TDS_RATE, TDS_RATE_NO_PAN, TCS_RATE };

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const DEFAULT_GST_RATE = 0.18;
export const FEE_FLOOR = PLATFORM_FEE_FLOOR_INR; // pricing v2: no booking fee on a price under this

/**
 * @param {object}  p
 * @param {number}  p.targetEarning     what the host wants to earn (≥ 0)
 * @param {number}  [p.bookingCharge]   flat GST-inclusive ₹ fee the guest pays (default 10)
 * @param {number}  [p.feeFloor]        no fee on a price under this (default ₹300)
 * @param {number}  [p.commissionRate]  fraction, e.g. 0.09 / 0
 * @param {number}  [p.pgRate]          fraction, e.g. 0.025
 * @param {boolean} [p.allIn]           true → the commission covers the payment charge, TDS at the PAN rate and TCS (Starter)
 * @param {number}  [p.gstRate]         fraction, e.g. 0.18; 0 for an exempt category
 * @param {boolean} [p.hasPan]          host has a PAN on file (default true → TDS 0.1%, else 5%)
 * @param {boolean} [p.gstRegistered]   host has a GSTIN (default false → no TCS)
 */
export function computeMorBreakdown({
  targetEarning,
  bookingCharge = PLATFORM_FEE_INR,
  commissionRate = 0,
  pgRate = 0,
  allIn = false,
  gstRate = DEFAULT_GST_RATE,
  feeFloor = FEE_FLOOR,
  hasPan = true,
  gstRegistered = false,
}) {
  const E = Math.max(0, Number(targetEarning) || 0);
  if (E === 0) {
    // A ₹0 service attracts no fee, GST, PG, TDS or TCS (/host-fees §1).
    return {
      targetEarning: 0, bookingCharge: 0, commission: 0, pgCharge: 0, tds: 0, tcs: 0,
      hostConsideration: 0, hostExact: 0, taxableValue: 0, gstAmount: 0, guestTotal: 0,
    };
  }
  // Matches the published /host-fees §4–5 and pricingEngine (pricing v2):
  //   Guest pays  = your price + ₹10 fee, GST INCLUDED (backed out, GST = remainder).
  //   You receive = price − commission − gateway(on the whole charge) − TDS − TCS,
  //   or, all-in, price − commission − any TDS above the PAN rate. tds and tcs are always the
  //   amounts deposited for the host.
  const fee          = E < feeFloor ? 0 : round2(bookingCharge);    // nothing under ₹300
  const taxableValue = round2(fee / (1 + gstRate));                  // ₹10 → ₹8.47
  const gstAmount    = round2(fee - taxableValue);                   // → ₹1.53, the remainder
  const guestTotal   = round2(E + fee);
  const commission   = round2(E * commissionRate);
  const pgCharge     = allIn ? 0 : round2(guestTotal * pgRate); // gateway, only when it isn't in the commission
  const tds          = round2(E * (hasPan ? TDS_RATE : TDS_RATE_NO_PAN)); // 194-O, on your price
  const tcs          = gstRegistered ? round2(E * TCS_RATE) : 0;    // §52, GST-registered hosts only
  const heldBack     = allIn ? Math.max(0, round2(tds - E * TDS_RATE)) : tds + tcs;
  const hostConsideration = round2(E - commission - pgCharge - heldBack);
  // Before rounding to paise, for yearly totals: rounding each booking first drifts by a rupee over a year.
  const tdsRate      = hasPan ? TDS_RATE : TDS_RATE_NO_PAN;
  const hostExact    = E - E * commissionRate - (allIn
    ? E * (tdsRate - TDS_RATE)
    : guestTotal * pgRate + E * tdsRate + (gstRegistered ? E * TCS_RATE : 0));
  return { targetEarning: round2(E), bookingCharge: fee, commission, pgCharge, tds, tcs, hostConsideration, hostExact, taxableValue, gstAmount, guestTotal };
}

/**
 * Per-booking charge config for the two plans, plus their subscription cost.
 * Mirrors subscription_plans (migration v3.230, pricing v2) and the published /host-fees §1
 * table. Neither plan caps service price or booking volume any more, so
 * maxServicePrice is null on both.
 */
export const CALC_PLANS = [
  {
    key: 'free', name: 'Starter',
    charge: { bookingCharge: PLATFORM_FEE_INR, commissionRate: STARTER_COMMISSION_PCT / 100, pgRate: GATEWAY_RATE, allIn: true },
    goodsRate: STARTER_GOODS_COMMISSION_PCT / 100, band: null,          // products / courses / memberships; no monthly band
    monthly: 0, maxServicePrice: null,
    note: `Free forever · ${STARTER_COMMISSION_PCT}% per booking, everything included`,
  },
  {
    key: 'premium', name: 'Pro',
    charge: { bookingCharge: PLATFORM_FEE_INR, commissionRate: PRO_COMMISSION_PCT / 100, pgRate: GATEWAY_RATE, allIn: false },
    goodsRate: PRO_GOODS_COMMISSION_PCT / 100,               // all-in (founder 2026-12-11, v3.252)
    // No monthly band (founder ruling 2026-11-28): 0% on appointments however much
    // the host earns. The `band` hook stays for a plan that ever sets one.
    band: null,
    // GST-INCLUSIVE, matching data/plans.js — this is subtracted from monthly
    // income, so it must be the amount actually charged, not the ex-GST base.
    monthly: PRO_MONTHLY_INR, maxServicePrice: null,
    note: `${PRO_COMMISSION_PCT}% on appointments · ${PRICES.proMonth}/mo`,
  },
];

/**
 * Monthly income for one plan at a given per-booking earning and volume, net of
 * the subscription. Returns the per-booking and monthly figures the calculator
 * renders. `capped` flags a Starter earning above its ₹5,000 service-price cap.
 */
export function monthlyForPlan(plan, targetEarning, bookingsPerMonth, gstRate = DEFAULT_GST_RATE) {
  const b = computeMorBreakdown({ targetEarning, ...plan.charge, gstRate });
  const bookings = Math.max(0, Math.floor(Number(bookingsPerMonth) || 0));
  const grossMonthly = round2(b.hostConsideration * bookings);
  const netMonthly = round2(grossMonthly - plan.monthly);
  const capped = plan.maxServicePrice != null && Number(targetEarning) > plan.maxServicePrice;  // no plan caps price today
  return {
    plan,
    perBookingTakeHome: b.hostConsideration,
    guestPays: b.guestTotal,
    subscription: plan.monthly,
    grossMonthly,
    netMonthly,
    capped,
  };
}

// Whole rupees drop the paise: ₹910, ₹975.16.
const paise = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const on1000 = CALC_PLANS.map((plan) => computeMorBreakdown({ targetEarning: 1000, ...plan.charge }));

/** The worked example most pages quote: a ₹1,000 appointment, PAN on file, not GST-registered. */
export const EXAMPLE_PAYOUTS = { starter: paise(on1000[0].hostConsideration), pro: paise(on1000[1].hostConsideration) };
