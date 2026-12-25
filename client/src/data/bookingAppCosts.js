// Monthly cost of taking paid bookings on each app compared in the blog post
// /blog/paid-appointment-booking-apps-india. One source for the post's worked-example
// table and its interactive calculator (components/blog/PaidBookingCostCalculator.jsx).
//
// Every figure comes from docs/content/paid-booking-research.json (vendor pages, checked
// 2026-12-20). Re-check them there first, then here, then rebuild the post table.
//
// Costs are what the professional pays: subscription + commission + gateway charge.
// Meeticulous Starter is `allIn`: its commission already covers the gateway charge.
// Fees the CLIENT pays on top (Meeticulous ₹10, Topmate ₹5–₹10) and TDS/TCS (a tax
// credited to you, not a cost) are left out on purpose.

import { GATEWAY_RATE, PRICES, PRO_YEARLY_INR, STARTER_COMMISSION_RATE, PRO_COMMISSION_RATE } from './plans.js';

export const PRICES_CHECKED_ON = '20 December 2026';
// ECB euro reference rates, 18 Dec 2026: EUR/INR 98.8130, EUR/USD 1.0704 → USD/INR 92.31 (cross).
export const FX = { usd: 92.31, eur: 98.81, date: '18 December 2026' };

const GST = 0.18;
const FOREX_MARKUP = 0.035 * (1 + GST); // 3.5% + GST, SBI Card / ICICI on foreign-currency charges
export const GATEWAY = GATEWAY_RATE; // Razorpay standard 2% + GST, the assumed charge on every rupee collected

// A plan price → rupees a month, with 18% GST and (for foreign currency) the card's forex markup.
const sub = (amount, { cur = 'inr', gstIncluded = false } = {}) => {
  const inr = cur === 'inr' ? amount : amount * FX[cur];
  const taxed = gstIncluded ? inr : inr * (1 + GST);
  return cur === 'inr' ? taxed : taxed * (1 + FOREX_MARKUP);
};

// group 'booking': the client pays by UPI inside the booking, before the slot is confirmed.
// group 'link':    the app has no UPI/INR gateway, so we add a separate Razorpay payment link
//                  at the same 2.36%; the booking and the payment are not tied together.
// tiers: cheapest plan that takes paid bookings at that volume (upTo = bookings a month).
export const APP_COSTS = [
  { name: 'Meeticulous', group: 'booking', commission: PRO_COMMISSION_RATE, tiers: [{ upTo: Infinity, plan: 'Pro, yearly', monthly: PRO_YEARLY_INR / 12 }] },
  { name: 'Meeticulous', group: 'booking', commission: STARTER_COMMISSION_RATE, allIn: true, tiers: [{ upTo: Infinity, plan: 'Starter, free', monthly: 0 }] },
  { name: 'Topmate', group: 'booking', commission: 0.10 * (1 + GST), tiers: [{ upTo: Infinity, plan: 'own link', monthly: 0 }] },
  { name: 'SuperProfile', group: 'booking', commission: 0.05 * (1 + GST), tiers: [{ upTo: Infinity, plan: 'Basic, yearly', monthly: 4999 / 12 }] },
  { name: 'Zoho Bookings', group: 'booking', commission: 0, tiers: [{ upTo: Infinity, plan: 'Premium, yearly', monthly: sub(540) }] },
  { name: 'DaySchedule', group: 'booking', commission: 0, tiers: [{ upTo: Infinity, plan: 'Professional', monthly: sub(699) }] },
  { name: 'Cal.com', group: 'link', commission: 0, tiers: [{ upTo: Infinity, plan: 'Free + Razorpay link', monthly: 0 }] },
  { name: 'Setmore', group: 'link', commission: 0, tiers: [{ upTo: Infinity, plan: 'Free + Razorpay link', monthly: 0 }] },
  { name: 'Picktime', group: 'link', commission: 0, tiers: [{ upTo: Infinity, plan: 'Free + Razorpay link', monthly: 0 }] },
  { name: 'Appointy', group: 'link', commission: 0, tiers: [
    { upTo: 100, plan: 'Free + Razorpay link', monthly: 0 },
    { upTo: Infinity, plan: 'Growth, yearly + link', monthly: sub(19.99, { cur: 'usd' }) },
  ] },
  // Free has one event type and unlimited bookings; Standard ($10) is only needed for in-app card payments.
  { name: 'Calendly', group: 'link', commission: 0, tiers: [{ upTo: Infinity, plan: 'Free + Razorpay link', monthly: 0 }] },
  { name: 'SimplyBook.me', group: 'link', commission: 0, tiers: [
    { upTo: 10, plan: 'Free + Razorpay link', monthly: 0 },
    { upTo: 100, plan: 'Basic, yearly + link', monthly: sub(11.9, { cur: 'eur' }) },
    { upTo: 500, plan: 'Standard, yearly + link', monthly: sub(24.9, { cur: 'eur' }) },
  ] },
];

// → { plan, total } in rupees a month, or { plan: null, total: null } past the last tier.
export const monthlyCost = (app, bookings, price) => {
  const tier = app.tiers.find((t) => bookings <= t.upTo);
  if (!tier) return { plan: null, total: null };
  const revenue = bookings * price;
  return { plan: tier.plan, total: tier.monthly + revenue * (app.commission + (app.allIn ? 0 : GATEWAY)) };
};

export const ASSUMPTIONS = `Prices checked ${PRICES_CHECKED_ON}. Subscriptions at the cheapest published plan that takes paid bookings, `
  + 'with 18% GST added where the price excludes it. USD and EUR plans converted at ECB rates of '
  + `${FX.date} (US$1 = ₹${FX.usd}, €1 = ₹${FX.eur}), plus a 3.5% + GST card forex markup. `
  + `Every rupee collected pays a ${PRICES.gateway} payment charge (Razorpay standard 2% + GST), except on Meeticulous Starter, where the ${PRICES.starterCut} already includes it. Topmate and SuperProfile do not publish an exact rate, so the same is assumed. `
  + 'Client-paid fees and TDS/TCS are not included.';
