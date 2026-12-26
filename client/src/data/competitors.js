// competitors.js — what each competitor actually offers, checked against their
// live pricing page (and any extra pages noted per entry) on CHECKED_AT. The /compare hub and every /compare/* page
// read competitor claims from HERE, so a re-check is one edit.
//
// Rules (comparative claims about named companies — get them right):
//   - Only state what the `source` page, or an extra page noted on the entry, says. Prices are as published, in their
//     currency; never convert to ₹ in a way that hides their free plan.
//   - `null` = not stated on the pages we read → render as "Not listed", never "No".
//   - Meeticulous's own column comes from data/plans.js, never from this file.
//   - Re-check every entry (and bump CHECKED_AT) before shipping a page that uses it.

import { STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from './plans.js';

export const CHECKED_AT = '2026-12-23';
export const CHECKED_LABEL = 'December 2026';

// Topmate's fees, read 2026-12-25 in the FAQ on topmate.io: 10% of sales through your own link, 20% through its
// marketplace, and "Gateway charges and GST on Topmate's fees also apply." The 18% is India's GST rate on services.
export const TOPMATE_FEES = { ownLink: 0.10, marketplace: 0.20, gstOnFee: 0.18, source: 'https://topmate.io', checked: CHECKED_LABEL };

// What we do not do today, said on every "better choice" section. Drop a clause in
// the PR that ships it (docs/help/whats-not-supported-yet.md has the same list).
export const NOT_YET = "Meeticulous syncs only with Google Calendar, takes one client per slot, has no repeating bookings, and is built for clients in India paying in rupees. If you need more than that, pick another tool.";

// Read 2026-12-24.
export const STRIPE_INDIA_SOURCE = 'https://docs.stripe.com/india-accept-international-payments';
export const STRIPE_INDIA = `Stripe is invite-only for new accounts in India, according to its own documentation (${CHECKED_LABEL}).`;
// Read 2026-12-24: https://calendly.com/help/calendly-stripe and https://calendly.com/help/calendly-paypal.
export const CALENDLY_CURRENCIES = `Calendly's help pages list US, Canadian and Australian dollars, euros and pounds for both, not rupees (${CHECKED_LABEL}).`;
// Read 2026-12-24: Calendly's community manager, 16 December 2025, on Calendly's own forum.
export const CALENDLY_UPI_REPLY = {
  quote: 'Calendly does not currently support UPI payments.',
  date: 'December 2025',
  url: 'https://community.calendly.com/api-webhook-help-61/how-can-i-accept-upi-payments-for-india-bookings-in-calendly-without-setting-up-a-local-entity-5134',
};
// Read 2026-12-24 on calendly.com/pricing (yearly / monthly toggle). The rupee rate is the ECB reference rate
// /blog/paid-appointment-booking-apps-india uses, before tax and card charges; change both together.
export const CALENDLY_STANDARD = { yearly: 10, monthly: 12, inrPerUsd: 92.31, rateDate: '18 December 2026' };
// What the same Meeticulous page can sell. Rates come from data/plans.js.
export const SELL_MORE = `You also want to sell products, courses or memberships (${STARTER_GOODS_COMMISSION_PCT}% on Starter, ${PRO_GOODS_COMMISSION_PCT}% on Pro, everything included)`;

const slothActiveMonthly = '₹399';
const slothActiveYearly = '₹3,599';

export const COMPETITORS = {
  calendly: {
    name: 'Calendly',
    path: '/compare/calendly-alternative',
    domain: 'calendly.com',
    color: '#006BFF',
    source: 'https://calendly.com/pricing',
    freePlan: 'Yes: 1 event type, 1 calendar',
    paidFrom: '$10 per seat / month (Standard, billed yearly)',
    currency: 'USD',
    payments: 'Stripe or PayPal, on paid plans',
    upi: false,
    whatsapp: null,
    sms: null,
    commission: 'None',
    trial: '14 days, then it moves to the Free plan',
  },
  acuity: {
    name: 'Acuity Scheduling',
    path: '/compare/acuity-alternative',
    domain: 'acuityscheduling.com',
    color: '#283849',
    source: 'https://acuityscheduling.com/signup.php',
    freePlan: 'No (7-day free trial)',
    paidFrom: '$16 / month (Starter, billed yearly; $20 monthly)',
    currency: 'USD, taxes extra',
    payments: 'Stripe, Square, PayPal, Venmo',
    upi: false,
    whatsapp: null,
    sms: 'Standard plan and up',
    commission: 'None',
    trial: '7 days',
  },
  setmore: {
    name: 'Setmore',
    path: '/compare/setmore-alternative',
    domain: 'setmore.com',
    color: '#009DE0',
    // SMS countries: India (+91) is on the not-supported list. Read 2026-12-24.
    smsSource: 'https://support.setmore.com/en/articles/7003313-sms-regulation-and-fair-usage-policy',
    source: 'https://www.setmore.com/pricing',
    freePlan: 'Yes: up to 4 users, unlimited appointments',
    paidFrom: '$5 per user / month (Pro, billed yearly)',
    currency: 'USD',
    payments: 'Square, Stripe, PayPal, LawPay',
    upi: false,
    whatsapp: null,
    sms: 'Pro plan (500 credits / month), but not to Indian numbers',
    commission: 'None',
    trial: '30-day refund on Pro',
  },
  simplybook: {
    name: 'SimplyBook.me',
    path: '/compare/simplybook-alternative',
    domain: 'simplybook.me',
    color: '#2FA8C9',
    source: 'https://simplybook.me/en/pricing',
    freePlan: 'Yes: 10 bookings / month, 1 provider',
    paidFrom: '€11.90 / month (Basic, billed yearly)',
    currency: 'EUR',
    payments: 'Stripe, PayPal, Square, Authorize.net and more',
    upi: null,
    whatsapp: 'Paid credits ($8 per 100)',
    sms: 'Paid credits ($8 per 100)',
    commission: 'None',
    trial: '7 days',
    // Read 2026-12-23 from the pricing page. Bookings are per month; prices are per month, billed yearly.
    // Past a plan's limit, their FAQ says you can upgrade or purchase additional bookings, so never
    // write that a paid plan is the only way on. The extra-bookings price is published in dollars.
    tiers: [
      { name: 'Free', bookings: 10, price: '€0' },
      { name: 'Basic', bookings: 100, price: '€11.90' },
      { name: 'Standard', bookings: 500, price: '€24.90' },
    ],
    extraBookings: '$4 per 100',
  },
  zoho: {
    name: 'Zoho Bookings',
    path: '/compare/zoho-bookings-alternative',
    domain: 'zoho.com',
    color: '#E42527',
    // Payment gateways and trial: https://www.zoho.com/bookings/integrations.html
    // Free plan limits: https://www.zoho.com/bookings/plan-comparison.html
    // Re-read from India 2026-12-23: ₹360 Basic, ₹540 Premium. Payments and WhatsApp are Premium features.
    source: 'https://www.zoho.com/bookings/pricing.html',
    freePlan: 'Yes: 1 user and 1 event type, without payments (Forever Free)',
    paidFrom: '₹360 per user / month (Basic, billed yearly)',
    basicMonthly: '₹360', // per user, billed yearly
    premiumMonthly: '₹540', // per user, billed yearly
    currency: 'INR in India, taxes extra',
    payments: 'Razorpay, Stripe, PayPal, Authorize.Net and more, on Premium',
    upi: 'Via its Razorpay integration',
    whatsapp: 'Yes, on Premium',
    sms: 'Via SMS provider integrations',
    commission: 'Not listed',
    trial: '15 days, no card needed',
  },
  bookasloth: {
    name: 'Book A Sloth',
    path: '/compare/bookasloth-vs-meeticulous',
    domain: 'bookasloth.com',
    source: 'https://bookasloth.com/pricing',
    freePlan: 'Yes: unlimited bookings, 5% per paid booking',
    paidFrom: `${slothActiveMonthly} / month or ${slothActiveYearly} / year (Sloth Active)`,
    monthlyPrice: slothActiveMonthly,
    yearlyPrice: slothActiveYearly,
    currency: 'INR, GST included',
    payments: 'UPI and cards',
    upi: true,
    whatsapp: 'Limited on Sloth, included on Sloth Active',
    commission: '5% on Sloth, 0% on Sloth Active',
    appointments: 'Available on both plans',
    digitalProducts: '3 on Sloth, unlimited on Sloth Active',
  },
  // Also read: https://cal.com/apps/stripe, https://cal.com/help/cal-pay,
  // https://cal.com/features/workflows, https://cal.com/docs/features/workflow-sms-credits.
  // paymentApps: read 2026-12-24 at https://cal.com/apps/categories/payment (no Razorpay there).
  calcom: {
    name: 'Cal.com',
    path: '/compare/cal-com-alternative',
    domain: 'cal.com',
    source: 'https://cal.com/pricing',
    freePlan: 'Yes: 1 user, no usage limits',
    paidFrom: '$12 per user / month (Teams, billed yearly; $16 monthly)',
    priceSummary: '$0 for one person, Teams from $12 per user / month billed yearly',
    currency: 'Prices shown in $',
    payments: 'Stripe, PayPal or Cal Pay, on every plan',
    paymentApps: 'Stripe, PayPal, Cal Pay, HitPay and BTCPay Server',
    upi: null,
    whatsapp: 'Yes, through workflows, using message credits',
    sms: 'SMS notifications listed',
    commission: 'None listed on Stripe or PayPal; Cal Pay takes a platform fee',
    // Only on the Cal.com page: too long for the /compare hub table.
    discover: 'Listing on Discover is free, with a fee on a new client’s first completed booking',
    trial: '14 days on Teams',
    digitalProducts: null,
  },
  // Also read: https://help.tidycal.com/article/153-what-is-tidycal.
  tidycal: {
    name: 'TidyCal',
    path: '/compare/tidycal-alternative',
    domain: 'tidycal.com',
    source: 'https://tidycal.com/pricing',
    freePlan: 'Yes: unlimited bookings, 1 calendar connection',
    paidFrom: '$29 one-time (Individual Lifetime), or Pro at $12 / month or $99 / year',
    priceSummary: '$0 on Free, $29 one-time, or $12 / month on Pro',
    currency: 'USD',
    payments: 'Stripe or PayPal, on every plan',
    upi: null,
    whatsapp: null,
    sms: 'US and Canada only, on Agency and Pro',
    commission: '1% on Stripe payments, none on Pro',
    trial: null,
    digitalProducts: 'On every plan, through Stripe',
    plans: [
      { name: 'Free', price: '$0', note: 'unlimited bookings, 1 calendar connection' },
      { name: 'Individual Lifetime', price: '$29', note: 'one-time' },
      { name: 'Agency Lifetime', price: '$79', note: 'one-time' },
      { name: 'Pro', price: '$12', note: '/ month or $99 / year' },
    ],
  },
  topmate: {
    name: 'Topmate',
    path: '/compare/topmate-alternative',
    domain: 'topmate.io',
    color: '#FF3E5F',
    source: 'https://topmate.io/pricing',
    freePlan: 'No subscription fee; commission on each sale',
    paidFrom: 'No subscription; takes a cut of each sale',
    currency: 'INR',
    // Also read 2026-12-23: https://topmate.io (payments, WhatsApp reminders, payout timing)
    // and https://topmate.io/fees.
    payments: 'UPI, cards and net banking; Topmate collects and pays you out',
    upi: true,
    whatsapp: 'Yes, on paid bookings',
    sms: null,
    commission: '10% of each sale (20% on marketplace sales to new customers)',
    trial: null,
  },
};

export const COMPETITOR_LIST = Object.entries(COMPETITORS).map(([key, c]) => ({ key, ...c }));
