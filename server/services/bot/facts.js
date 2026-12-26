'use strict';
// facts.js: the one fact sheet for prices, fees, commission and refund times. Every saved answer
// and the AI read their figures from here, and each figure comes from the place that charges it:
//   prices, rates, limits   subscription_plans (planService)
//   the ₹899 offer          foundingSpots: gone from every answer once the spots are taken
//   the ₹10 fee             platform_settings and the pricing engine
//   refund hours            lib/cancellationPolicy.js, what a cancellation really pays
// Written here: days to reach the bank (Refund.jsx, 9) and how long payouts are held.

const planService = require('../planService');
const foundingSpots = require('../foundingSpots');
const { getConfig } = require('../platformConfig');
const { DEFAULT_TIERS } = require('../../lib/cancellationPolicy');
const { DEFAULTS } = require('../../lib/pricingEngine');
const { proBreakEven } = require('../../lib/proSaving');

const BANK_DAYS = '5–10';
const SESSION_HOURS = 24; // services/routeAutoPayoutService.js HOLD_BUFFER_MS
const SALE_DAYS = 7; // docs/help/getting-paid.md
const EXAMPLE_PRICE = 1000; // the appointment every fee example uses

const rupees = (n) => Math.round(n).toLocaleString('en-IN');
const withGst = (n) => Math.round(Number(n) * 1.18); // the table is without GST, people see it with
const toTen = (n) => Math.round(n / 10) * 10;

/** → { proMonth: '199', … }. A value that is missing is left out, and answers that need it are not used. */
async function load() {
  const [pro, starter, offer, platform] = await Promise.all([
    planService.getPlan('premium'), planService.getPlan('free'),
    foundingSpots.getFoundingStatus().catch(() => null), getConfig().catch(() => null),
  ]);
  const month = withGst(pro.monthly_price);
  const year = withGst(pro.annual_price);
  const cut = Number(starter.commission_rates?.appointments);
  const allIn = starter.commission_rates?.appointments_all_in === true;
  const [full, half] = DEFAULT_TIERS;
  const all = {
    proMonth: month && rupees(month),
    proYear: year && rupees(year),
    starterCut: cut,
    starterGoods: starter.commission_rates?.products,
    proCut: pro.commission_rates?.appointments,
    proGoods: pro.commission_rates?.products,
    // What a Starter host gets, PAN on file. Only while the plan covers the payment charge and tax.
    examplePrice: rupees(EXAMPLE_PRICE),
    starterKeeps: allIn && cut && rupees(EXAMPLE_PRICE * (1 - cut / 100)),
    proCheaperYear: year && cut && rupees(toTen(proBreakEven(year / 12, cut))),
    proCheaperMonth: month && cut && rupees(toTen(proBreakEven(month, cut))),
    offerYear: offer?.open ? rupees(foundingSpots.FOUNDING_PRICE_ANNUAL) : null,
    offerSpots: offer?.open ? offer.limit : null,
    guestFee: platform && rupees(platform.platformFee),
    guestFeeFrom: rupees(DEFAULTS.feeFloorPrice),
    fullHours: full.hours,
    halfHours: half.hours,
    bankDays: BANK_DAYS,
    sessionHours: SESSION_HOURS,
    saleDays: SALE_DAYS,
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== null && v !== undefined && v !== false && !Number.isNaN(v)));
}

const TOKEN = /\{(\w+)\}/g;
/** Puts the values into a line; null when one is missing. */
function fill(line, values) {
  let missing = false;
  const out = line.replace(TOKEN, (all, k) => { if (values[k] === undefined) { missing = true; return all; } return String(values[k]); });
  return missing ? null : out;
}

/** The sheet as text, for the AI. */
async function sheet() {
  const v = await load();
  return [
    `Starter: free. We take {starterCut}% of paid appointments and {starterGoods}% of products, courses and memberships.`,
    `Starter's {starterCut}% covers the payment charge, GST, TDS and TCS with the host's PAN on file: on ₹{examplePrice} the host gets ₹{starterKeeps}. Without a PAN, TDS is higher and the extra comes off the payout.`,
    `Pro: ₹{proMonth} a month or ₹{proYear} a year, GST included. {proCut}% of appointments, {proGoods}% of products, courses and memberships. On Pro appointments the payment charge and any TDS/TCS come off the payout.`,
    `Offer: ₹{offerYear} a year for the first {offerSpots} Pro customers.`,
    `Guests pay a ₹{guestFee} Platform Fee, GST included, on appointments of ₹{guestFeeFrom} or more.`,
    `Pro costs less than Starter above about ₹{proCheaperYear} of appointments a month (yearly plan) or ₹{proCheaperMonth} (monthly plan).`,
  ].map((l) => fill(l, v)).filter(Boolean).join('\n');
}

module.exports = { load, fill, sheet };
