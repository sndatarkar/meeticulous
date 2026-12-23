'use strict';
/**
 * membershipProration.js — what a member owes today when they move up a tier.
 *
 * Upgrades are immediate: the member pays the difference between the two tiers for the
 * days they have left, and the recurring subscription for the new tier starts at the old
 * period end, so the member is never charged twice for the same days.
 *
 * Money in, money out, no I/O — so it is unit-testable and the controller stays
 * about guards and Razorpay calls.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Whole days left on the paid-for period, from `now` to `periodEndIso`.
 * Rounded UP: a member with four hours left still paid for that calendar day.
 * Clamped to [0, cycleDays] — a missing, past or absurd period end must never
 * mint more credit than one cycle's worth.
 */
function remainingDays(periodEndIso, now = new Date(), cycleDays = 30) {
  if (!periodEndIso) return 0;
  const end = new Date(periodEndIso).getTime();
  if (!Number.isFinite(end)) return 0;
  const left = Math.ceil((end - now.getTime()) / DAY_MS);
  if (!(left > 0)) return 0;
  return Math.min(left, cycleDays);
}

/**
 * Amount due today for a tier move: the price difference for the days left. The dearer
 * tier's full price is charged at the old period end, so charging more than the difference
 * here would bill the same days twice (it did, until 2026-12-23).
 *
 * @param {object} p
 * @param {number} p.currentPriceInr  price of the tier held now
 * @param {number} p.newPriceInr      price of the tier being moved to (> 0)
 * @param {string} [p.periodEndIso]   current_period_end of the paid membership
 * @param {Date}   [p.now]
 * @param {number} [p.cycleDays]      billing cycle length, 30 or 365
 * @returns {{dueNowInr:number, remainingDays:number}} dueNowInr is at least 1 (Razorpay's floor)
 */
function quoteUpgrade({ currentPriceInr = 0, newPriceInr, periodEndIso, now = new Date(), cycleDays = 30 }) {
  const next = Number(newPriceInr) || 0;
  if (!(next > 0)) throw new Error('newPriceInr must be > 0');
  const gap = Math.max(0, next - Math.max(0, Number(currentPriceInr) || 0));
  const days = remainingDays(periodEndIso, now, cycleDays);
  return { dueNowInr: Math.max(1, round2((gap * days) / cycleDays)), remainingDays: days };
}

/** An upgrade is strictly upward in price. Equal or cheaper is not one. */
const isUpgrade = (currentPriceInr, newPriceInr) =>
  (Number(newPriceInr) || 0) > (Number(currentPriceInr) || 0);

module.exports = { quoteUpgrade, remainingDays, isUpgrade, round2 };
