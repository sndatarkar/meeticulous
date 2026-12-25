/**
 * Annual/winner/ceiling orchestration for the earnings calculator.
 * Wraps morPricing (per-booking take-home authority) and pulls annual fees from
 * data/plans.js (single pricing source). Pure + unit-tested so the page stays
 * presentation-only. Display/illustration only — real pricing is server-side.
 */
import { computeMorBreakdown, CALC_PLANS, DEFAULT_GST_RATE } from './morPricing';
import { PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, GATEWAY_RATE, TDS_RATE } from '../data/plans';
import { CHECKED_LABEL } from '../data/competitors';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// Neither plan caps bookings since v3.165 — both are unlimited, so there is no
// "you can't accept booking #1,001" ceiling to model any more. The whole
// comparison is now a single question: at what volume does the flat annual fee
// beat Starter's 9% commission?
const ANNUAL_BOOKING_CAP = { free: null, premium: null };

// Annual fees from the single pricing source (GST-inclusive, as charged).
export const ANNUAL_FEE = {
  free: 0,
  premium: PREMIUM_PLAN.yearly,
};

export const annualBookings = (sessionsPerMonth) =>
  Math.max(0, Math.floor(Number(sessionsPerMonth) || 0)) * 12;

// Within one month, how many of `n` bookings at `price` start below a monthly band
// (MTD-before < band → base rate; the rest take the above-band rate). Bookings are
// never split across the band — the whole booking takes one rate (spec §2).
export function bookingsBelowBand(price, n, bandInr) {
  const p = Number(price) || 0;
  if (!bandInr || p <= 0) return n;
  return Math.min(n, Math.ceil(bandInr / p));
}

// One month of appointment take-home on a plan: Starter at one rate; Pro at 0%
// up to its band and 3% after it.
function appointmentMonth(plan, earning, perMonth) {
  const base = computeMorBreakdown({ targetEarning: earning, ...plan.charge, gstRate: DEFAULT_GST_RATE });
  if (!plan.band) return { base, gross: base.hostExact * perMonth };
  const below = bookingsBelowBand(earning, perMonth, plan.band.inr);
  const above = computeMorBreakdown({ targetEarning: earning, ...plan.charge, commissionRate: plan.band.rateAbove, gstRate: DEFAULT_GST_RATE });
  return { base, gross: base.hostExact * below + above.hostExact * (perMonth - below) };
}

/**
 * Per-plan yearly results. `goodsMonthly` = product / course / membership sales a
 * month (₹), kept after the plan's all-in goods commission (nothing else comes off).
 */
export function resultsFor(earning, sessionsPerMonth, cycle = 'annual', goodsMonthly = 0) {
  const yearly = annualBookings(sessionsPerMonth);
  const perMonth = yearly / 12;
  const goods = Math.max(0, Number(goodsMonthly) || 0);
  return CALC_PLANS.map((plan) => {
    const { base: b, gross: monthGross } = appointmentMonth(plan, earning, perMonth);
    const perBookingTakeHome = b.hostConsideration;
    const cap = ANNUAL_BOOKING_CAP[plan.key];
    // Kept as a hook: if a booking cap ever returns to a plan, a plan only earns
    // on the bookings it can actually accept. Both plans are uncapped today, so
    // this is always the full year.
    const earnableBookings = cap == null ? yearly : Math.min(yearly, cap);
    const uncollectedBookings = yearly - earnableBookings;
    // All-in (founder 2026-12-11): the host keeps exactly sales × (1 − rate);
    // gateway fee and TDS/TCS on goods are borne by Meeticulous.
    const goodsAnnual = round2(goods * (1 - plan.goodsRate) * 12);
    const grossAnnual = round2(monthGross * 12 + goodsAnnual);
    const fee = cycle === 'annual' ? ANNUAL_FEE[plan.key] : plan.monthly * 12;
    const netAnnual = round2(grossAnnual - fee);
    const capped = plan.maxServicePrice != null && Number(earning) > plan.maxServicePrice;
    const outgrows = cap != null && yearly > cap;
    return {
      plan,
      perBookingTakeHome,
      guestPays: b.guestTotal,
      goodsAnnual,
      fee,
      grossAnnual,
      netAnnual,
      capped,
      outgrows,
      bookingCap: cap,
      earnableBookings,
      uncollectedBookings,
      uncollectedValue: round2(perBookingTakeHome * uncollectedBookings),
    };
  });
}

export function pickWinner(results) {
  const eligible = results.filter((r) => !r.capped && !r.outgrows);
  const pool = eligible.length ? eligible : results.filter((r) => !r.capped);
  const fallback = pool.length ? pool : results;
  return fallback.reduce((a, b) => (b.netAnnual > a.netAnnual ? b : a)).plan.key;
}

export function annualSaving(planKey) {
  const plan = CALC_PLANS.find((p) => p.key === planKey);
  if (!plan || plan.monthly === 0) return 0;
  return plan.monthly * 12 - ANNUAL_FEE[planKey];
}

// Commission a free host gives up over a year — the number the upgrade is
// measured against.
export function freeCommissionPerYear(earning, sessionsPerMonth) {
  const rate = CALC_PLANS.find((p) => p.key === 'free').charge.commissionRate;
  return round2(rate * (Number(earning) || 0) * annualBookings(sessionsPerMonth));
}

// Pro's commission on bookings past a monthly band, over a year. Pro has no band
// since 2026-11-28 (founder ruling), so this is 0; kept for a plan that sets one.
export function proBandCommissionPerYear(earning, sessionsPerMonth) {
  const pro = CALC_PLANS.find((p) => p.key === 'premium');
  if (!pro.band) return 0;
  const n = annualBookings(sessionsPerMonth) / 12;
  const price = Math.max(0, Number(earning) || 0);
  const over = n - bookingsBelowBand(price, n, pro.band.inr);
  return round2(over * price * pro.band.rateAbove * 12);
}

// The comparison bar (spec §4 item 11): "a platform charging 10% + transaction
// fee" — 10% plus the same 2.36% gateway charge, on everything the host sells,
// appointments and goods alike. Same TDS as on Meeticulous (any e-commerce operator
// deducts it). Never a winner.
export const OTHER_PLATFORM = { key: 'other', name: 'Typical platform', label: 'a platform charging 10% + transaction fee', rate: 0.10 + GATEWAY_RATE };
export function otherPlatformAnnual(earning, sessionsPerMonth, goodsMonthly = 0) {
  const sales = (Math.max(0, Number(earning) || 0) * annualBookings(sessionsPerMonth))
    + Math.max(0, Number(goodsMonthly) || 0) * 12;
  return round2(sales * (1 - OTHER_PLATFORM.rate - TDS_RATE));
}

// Topmate's published fees, as stated in the pricing FAQ on topmate.io (checked
// 10 Oct 2026, again on competitors.js CHECKED_AT): 10% of sales through your own link, 20% through its marketplace,
// with GST charged on Topmate's fee. Gateway charges apply on every platform, so
// the comparison below leaves them out for all rows. Re-check when Topmate moves.
export const TOPMATE_FEES = { ownLink: 0.10, marketplace: 0.20, gstOnFee: 0.18, source: 'https://topmate.io/fees', checked: CHECKED_LABEL };

// What each option costs a host per year in platform fees for the same price and
// volume — the "per ₹ earned" view people compare Topmate and Meeticulous on.
export function platformFeesPerYear(earning, sessionsPerMonth) {
  const sales = (Number(earning) || 0) * annualBookings(sessionsPerMonth);
  const topmate = (rate) => round2(sales * rate * (1 + TOPMATE_FEES.gstOnFee));
  return [
    { key: 'topmate-own', name: 'Topmate, your own link', fee: topmate(TOPMATE_FEES.ownLink), note: '10% of sales + 18% GST on the fee' },
    { key: 'topmate-marketplace', name: 'Topmate, marketplace sale', fee: topmate(TOPMATE_FEES.marketplace), note: '20% of sales + 18% GST on the fee' },
    { key: 'free', name: 'Meeticulous · Starter', fee: freeCommissionPerYear(earning, sessionsPerMonth), note: `${STARTER_COMMISSION_PCT}% per paid appointment` },
    { key: 'premium', name: 'Meeticulous · Pro', fee: round2(ANNUAL_FEE.premium + proBandCommissionPerYear(earning, sessionsPerMonth)), note: `Flat yearly plan, ${PRO_COMMISSION_PCT}% commission on appointments` },
  ];
}

// The recommendation's headline number: how much more the winning plan keeps per
// year than free. 0 when free itself is the winner (nothing to beat).
export function deltaVsFree(results, winnerKey) {
  const winner = results.find((r) => r.plan.key === winnerKey);
  const free = results.find((r) => r.plan.key === 'free');
  if (!winner || !free) return 0;
  return round2(winner.netAnnual - free.netAnnual);
}

// Sessions/month at which Pro (0% commission, flat annual fee) starts
// beating free for a given per-session price: it wins once a year of saved 9%
// commission clears the fee → ceil(fee / (rate·price·12)). Powers the honest
// "stay free until ~N/mo" message when free is the winner.
export function premiumCrossover(earning) {
  const rate = CALC_PLANS.find((p) => p.key === 'free').charge.commissionRate;
  const price = Math.max(0, Number(earning) || 0);
  if (price <= 0) return Infinity;
  return Math.ceil(ANNUAL_FEE.premium / (rate * price * 12));
}

// The /pricing calculator: what each plan has cost you, month by month, over a year of
// the same sales. Yearly Pro is paid on day one, monthly Pro as you go. Gateway charges
// and TDS on appointments are the same on both plans, so they are left out.
export function yearRace({ appointments, goods = 0, proPrice, yearly }) {
  const cut = (plan) => (Number(appointments) || 0) * plan.charge.commissionRate + (Number(goods) || 0) * plan.goodsRate;
  const upfront = yearly ? proPrice : 0;
  const starterRate = cut(CALC_PLANS[0]);
  const proRate = cut(CALC_PLANS[1]) + (yearly ? 0 : proPrice);
  const starterAt = (m) => round2(starterRate * m);
  const proAt = (m) => round2(upfront + proRate * m);
  // The month in which Starter's running total passes Pro's. null = not within the year.
  const crossesAt = starterRate > proRate ? upfront / (starterRate - proRate) : Infinity;
  return { starterAt, proAt, saves: round2(starterAt(12) - proAt(12)), crossesAt: crossesAt < 12 ? crossesAt : null };
}
