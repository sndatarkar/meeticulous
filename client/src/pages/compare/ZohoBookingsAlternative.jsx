// /compare/zoho-bookings-alternative — Meeticulous vs Zoho Bookings.
//
// Redesigned section by section on 2026-12-23: the layout and rhythm follow zoho.com/bookings,
// everything else is the Meeticulous design system (design-system/BRAND_RULES.md). Each section
// is a component in ./zoho and gets its content from the constants below.
//
// HONESTY: every Zoho Bookings fact reads from data/competitors.js
// (COMPETITORS.zoho); every Meeticulous price / commission reads from
// data/plans.js. Fee facts (₹10 GST-inclusive booking fee, 2.36% gateway at cost,
// TDS 0.1% (plus 0.5% TCS if GST-registered), ₹100 minimum) are the published /host-fees numbers.
// Testimonials are verbatim from data/testimonials.js. No scroll animation: the h1 is
// the LCP element.
//
// Global Navbar (57px) + Footer come from App.jsx.

import { useEffect } from 'react';
import {
  CalendarPlus, LogIn, Share2, Bell, CalendarDays, Clock, CreditCard, Gift, Landmark, LayoutGrid, Mail, MessageCircle, Plug, User, Users,
} from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL, NOT_YET, SELL_MORE } from '../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT, PLATFORM_FEE_INR } from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';
import { CATEGORIES } from '../../data/solutionProfessions';
import Hero from './zoho/Hero';
import ShortAnswer from './zoho/ShortAnswer';
import CompareTable from './zoho/CompareTable';
import ZohoWins from './zoho/ZohoWins';
import SwitchSteps from './zoho/SwitchSteps';
import Testimonials from './zoho/Testimonials';
import Faq from './zoho/Faq';
import WhatsDifferent from './zoho/WhatsDifferent';
import PaymentLanes from './zoho/PaymentLanes';
import ProductPanel from './zoho/ProductPanel';
import Professions from './zoho/Professions';
import PlanPrices from './zoho/PlanPrices';
import ClosingCta from './zoho/ClosingCta';
import MoreComparisons from './zoho/MoreComparisons';
import { EXAMPLE_PAYOUTS } from '../../lib/morPricing.js';

const SLUG = 'zoho-bookings-alternative';
const Z = COMPETITORS.zoho;

/* ─────────────────────────────  FACTS  ────────────────────────────── */

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const lc1 = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const commission = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };
const Z_FREE = Z.freePlan.replace(/^Yes:\s*/, ''); // drops the "Yes: "
const FREE_MO = inr(FREE_PLAN.monthly);
const PAID_MO = inr(PREMIUM_PLAN.monthly);
const PAID_YR = inr(PREMIUM_PLAN.yearly);
// ponytail: /host-fees worked example (₹1,000 on Pro), from lib/morPricing.
const PAYOUT_ON_1000 = EXAMPLE_PAYOUTS.pro;
const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

const TITLE = 'Zoho Bookings Alternative in India (UPI, GST) | Meeticulous';
const DESCRIPTION =
  'Compare Zoho Bookings with Meeticulous for India: which plans take payments, UPI at booking, WhatsApp reminders, and who runs the payment gateway.';

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ below.
const SHORT_ANSWER = `Working solo and want UPI without running a gateway? Pick Meeticulous. Already on Zoho apps, or need several users? Pick ${Z.name}.`;

const PICK_ZOHO = [
  "You already use Zoho apps",
  "Several people take bookings",
  "You already have a gateway account",
];
const PICK_BAS = [
  "You work on your own",
  "No payment gateway account to manage",
  SELL_MORE,
];

// Column heads: the lowest paid plan on each side.
const HEAD_PRICES = {
  ours: { amount: PAID_MO, line: `a month on ${PREMIUM_PLAN.name}, GST included` },
  theirs: { amount: Z.basicMonthly, line: 'per user a month on Basic, billed yearly, taxes extra' },
};

// Rows: [label, Meeticulous (plans.js / verified fees), Zoho Bookings (competitors.js)]
const TABLE = [
  {
    name: 'Price',
    rows: [
      ['Free plan', `Yes: unlimited paid services and bookings, ${commission.free} commission`, Z.freePlan],
      ['Paid plans from', `${PAID_MO} / month or ${PAID_YR}\u00a0/\u00a0year (${PREMIUM_PLAN.name})`, Z.paidFrom],
      ['Billing currency', 'INR, GST included', Z.currency],
      ['Free trial', `Not needed: ${FREE_PLAN.name} is ${FREE_MO} a month`, Z.trial],
    ],
  },
  {
    name: 'Payments',
    rows: [
      ['Commission on bookings', `${commission.free} on ${FREE_PLAN.name}, ${commission.premium} on ${PREMIUM_PLAN.name}`, Z.commission],
      ['Taking payments', 'UPI and cards through Razorpay, on both plans', Z.payments],
      ['UPI at booking', 'Yes, on both plans', Z.upi],
      ['Who collects the payment', <>Meeticulous, then settles to your Indian bank after a <span className="whitespace-nowrap">one-time KYC</span></>, 'Your own account with one of its payment integrations'],
    ],
  },
  {
    name: 'Reminders',
    rows: [
      ['WhatsApp reminders', `Yes on ${PREMIUM_PLAN.name}. ${FREE_PLAN.name}: first 14 days of bookings, then email`, Z.whatsapp],
    ],
  },
];

const DIFFERENT = [
  {
    id: 'upi',
    title: 'UPI at booking, no gateway of your own',
    body: 'Clients pay by UPI or card through Razorpay on both plans. Meeticulous collects the money and settles it to your Indian bank account after a one-time KYC, so there is no payment gateway account for you to open or run.',
    link: { to: '/features/payments', label: 'How payments work on Meeticulous' },
  },
  {
    id: 'gst',
    title: 'Clear GST on fees',
    body: 'Meeticulous issues a GST invoice for its own platform fee; you invoice your own service.',
  },
  {
    id: 'price',
    title: 'GST is in the price',
    body: `${FREE_PLAN.name} is ${FREE_MO} a month with ${commission.free} commission. ${PREMIUM_PLAN.name} is ${PAID_MO} a month or ${PAID_YR} a year with ${commission.premium} commission on appointments. Unlimited paid services and bookings on both.`,
    link: { to: '/pricing', label: 'See Meeticulous pricing' },
  },
  {
    id: 'fees',
    title: 'Fees you can see up front',
    body: `Your client pays a flat ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+) per paid booking. On ${FREE_PLAN.name}, our ${commission.free} covers the payment charge, GST, TDS and TCS: you get ${PRICES.starterOn1000} of ₹1,000. On ${PREMIUM_PLAN.name}, you pay only the payment charge of ${PRICES.gatewayFull} and TDS of ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered): you get ${PAYOUT_ON_1000}. Both with your PAN on file. Paid services start at ₹100.`,
    link: { to: '/host-fees', label: 'Read the full host fee breakdown' },
  },
];

// Figures in the drawings beside DIFFERENT: the /host-fees worked example and the two plans.
const FIGURES = {
  plan: PREMIUM_PLAN.name,
  price: inr(1000),
  platformFee: inr(PLATFORM_FEE_INR),
  total: inr(1000 + PLATFORM_FEE_INR),
  gateway: `About ${PRICES.gateway}`,
  tds: PRICES.tds,
  payout: PAYOUT_ON_1000,
};
const PLAN_CARDS = [
  { name: FREE_PLAN.name, price: FREE_MO, sub: 'No monthly fee', points: [`${commission.free} on appointments, payment charge and tax included`, 'Unlimited paid services and bookings'] },
  { name: PREMIUM_PLAN.name, price: PAID_MO, sub: `or ${PAID_YR} a year`, tag: 'GST included', points: [`${commission.premium} commission on appointments`, 'Unlimited paid services and bookings'], featured: true },
];

const ZOHO_WINS = [
  { icons: [Bell, MessageCircle, Clock], title: 'WhatsApp reminders, built\u00a0in', body: `Its pricing page lists WhatsApp reminders on the Premium plan. On Meeticulous they come with ${PREMIUM_PLAN.name}; on ${FREE_PLAN.name} you get them for your first 14 days of bookings, then reminders go by email.` },
  { icons: [User, Gift, CalendarDays], title: 'A Forever Free plan for 1 user', body: `${Z.name} has a free plan for ${Z_FREE}. Meeticulous's free plan does take payments, and keeps ${commission.free} of each paid booking, payment charge and tax included.` },
  { icons: [CreditCard, Plug, Landmark], title: 'Many payment integrations', body: `It connects to ${Z.payments}. If you already run an account with one of them, you can keep using it.` },
  { icons: [Mail, Users, LayoutGrid], title: 'If you already use Zoho apps', body: 'Your scheduling stays with the same company as the rest of your tools, and plans are priced per user for teams. Meeticulous is for one person taking bookings and has no multi-staff team accounts.' },
];

// "Who handles the payment?" — each step tagged with who does it.
// The gateways Z.payments names, for the picture beside step 1.
const ZOHO_GATEWAYS = ['Razorpay', 'Stripe', 'PayPal', 'Authorize.Net'].filter((g) => Z.payments.includes(g));
const LANES = {
  zoho: {
    name: Z.name,
    summary: `On ${Z.name}, you handle the payment: you choose, open and run the gateway account the money goes into.`,
    steps: [
      { who: 'You', title: 'Pick a payment integration', body: `${Z.payments}.`, pic: 'gateways' },
      { who: 'You', title: 'Open an account with that gateway', body: 'You sign up with it directly and manage the account yourself.', pic: 'signup' },
      { who: 'You', title: `Connect it to ${Z.name}`, body: 'So clients can pay when they book.', pic: 'connect' },
      { who: 'Your client', title: 'Client pays at booking', body: `UPI works ${lc1(Z.upi)}.`, pic: 'pays' },
      { who: 'Your gateway', title: 'Money lands in your gateway account', body: 'Settlements happen in the account you run.', pic: 'gatewayAccount' },
    ],
  },
  bas: {
    name: 'Meeticulous',
    summary: 'On Meeticulous, we handle the payment: we collect it and settle it to your bank. Your part is a one-time KYC.',
    steps: [
      { who: 'You', title: 'Sign in with Google, finish a one-time KYC', body: 'No payment gateway account to open.', pic: 'kyc' },
      { who: 'Your client', title: 'Client pays by UPI or card at booking', body: 'Through Razorpay, on both plans.', pic: 'checkout' },
      { who: 'Meeticulous', title: 'Meeticulous collects the payment', body: 'It never passes through an account you run.', pic: 'collected' },
      { who: 'Meeticulous', title: 'Settled to your Indian bank account', body: `On ${FREE_PLAN.name}, minus our ${commission.free} on appointments, payment charge and tax included. On ${PREMIUM_PLAN.name}, minus only the payment charge of ${PRICES.gatewayFull} and TDS of ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered).`, pic: 'payout' },
    ],
  },
};

const SWITCH = [
  { icon: LogIn, title: 'Sign in with Google', body: 'Your Meeticulous account is ready in one step. No gateway account to set up.' },
  { icon: CalendarPlus, title: 'Add your services and availability', body: 'Recreate each service with its price (paid services start at ₹100) and set the hours you take bookings.' },
  { icon: Share2, title: 'Share your link', body: 'Put your booking link where clients find you, and complete the one-time KYC so payouts reach your bank.' },
];

// #plans: our two plans (plans.js) beside the three Zoho plans we have facts for (competitors.js).
const OUR_PLANS = [
  { name: FREE_PLAN.name, price: FREE_MO, sub: 'No monthly fee', points: [`${commission.free} commission on appointments, ${STARTER_GOODS_COMMISSION_PCT}% on products, courses and memberships`, 'WhatsApp reminders for your first 14 days of bookings, then email', 'Unlimited paid services and bookings', 'UPI and cards at booking'] },
  { name: PREMIUM_PLAN.name, price: PAID_MO, sub: `or ${PAID_YR} a year`, label: `${commission.premium} commission on appointments`, points: [`${PRO_GOODS_COMMISSION_PCT}% on products, courses and memberships`, 'WhatsApp reminders on every booking', 'Unlimited paid services and bookings', 'UPI and cards at booking', 'Clients reschedule themselves, with reschedule alerts'] },
];
const ZOHO_PLANS = {
  name: Z.name,
  source: Z.source,
  plans: [
    { name: 'Free', price: inr(0), line: Z_FREE.replace(/\s*\(.*\)$/, '') },
    { name: 'Basic', price: Z.basicMonthly, line: 'The lowest paid plan' },
    { name: 'Premium', price: Z.premiumMonthly, line: 'The plan that takes payments and sends WhatsApp reminders' },
  ],
  note: 'Paid plans: per user a month, billed yearly, taxes extra',
};
const FEES_NOTE = `On both Meeticulous plans, clients pay a flat ${inr(PLATFORM_FEE_INR)} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+). The ${commission.free} on ${FREE_PLAN.name} covers the payment charge and tax; on ${PREMIUM_PLAN.name}, the payment charge of ${PRICES.gatewayFull} and tax are separate.`;

const QUOTES = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh']
  .map((n) => TESTIMONIALS.find((t) => t.name === n))
  .filter(Boolean);

export const FAQ = [
  {
    q: 'Is Zoho Bookings free?',
    a: `Yes. ${Z.name} has a free plan for ${Z_FREE}, according to its pricing page, checked in ${CHECKED_LABEL}. Paid plans start at ${Z.paidFrom}, billed in ${Z.currency}. Meeticulous's ${FREE_PLAN.name} plan is also ${FREE_MO} a month, with unlimited paid services and bookings and a ${commission.free} commission on paid bookings.`,
  },
  {
    q: 'How much does Zoho Bookings cost in India?',
    a: `${Z.name} lists its prices in ${Z.currency}: paid plans start at ${Z.paidFrom}, and there is a free plan for ${Z_FREE}. Taking payments needs Premium, at ${Z.premiumMonthly} per user a month billed yearly. Meeticulous is priced in rupees with GST included: ${FREE_MO} a month on ${FREE_PLAN.name}, or ${PAID_MO} a month (${PAID_YR} a year) on ${PREMIUM_PLAN.name}.`,
  },
  {
    q: 'Does Zoho Bookings support Razorpay and UPI?',
    a: `Yes. ${Z.name} lists ${Z.payments} as payment integrations, and UPI works ${lc1(Z.upi)}. You connect your own account with the gateway you choose. On Meeticulous, UPI and cards work on both plans without a gateway account of your own: we collect the payment through Razorpay and settle it to your bank after a one-time KYC.`,
  },
  {
    q: 'Does Zoho Bookings send WhatsApp reminders?',
    a: `Yes. Its pricing page lists WhatsApp reminders, and SMS reminders ${lc1(Z.sms)}. Meeticulous sends WhatsApp reminders on ${PREMIUM_PLAN.name}. On the free ${FREE_PLAN.name} plan you get WhatsApp reminders for your first 14 days of bookings, then reminders go by email. Booking confirmations go out by email and WhatsApp on both plans.`,
  },
  {
    q: "What's the cheapest Zoho Bookings alternative in India?",
    a: `It depends on what you earn from bookings. Meeticulous's ${FREE_PLAN.name} plan costs ${FREE_MO} a month and takes ${commission.free} of each paid booking, payment charge and tax included. ${PREMIUM_PLAN.name} costs ${PAID_MO} a month or ${PAID_YR} a year and takes ${commission.premium} Meeticulous platform commission on appointments; you pay only the payment charge of ${PRICES.gatewayFull} and tax. On both, clients pay a flat ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+).`,
  },
  {
    q: 'Can I move from Zoho Bookings to Meeticulous?',
    a: `Yes. Sign in with Google, add your services and availability, then share your new booking link. Complete the one-time KYC so payouts can reach your Indian bank account. Paid services need a price of ₹100 or more. You can keep your ${Z.name} account running until the bookings already made there are done.`,
  },
  {
    q: 'Do I need my own Razorpay account on Meeticulous?',
    a: `No. Meeticulous collects your clients' payments through Razorpay and settles them to your Indian bank account after a one-time KYC. On ${FREE_PLAN.name}, our ${commission.free} covers the payment charge and tax, so you receive ${PRICES.starterOn1000} of ₹1,000. On ${PREMIUM_PLAN.name}, you pay the payment charge of ${PRICES.gatewayFull} and TDS of ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered), and receive ${PAYOUT_ON_1000}.`,
  },
  {
    q: 'Can my whole team use Meeticulous?',
    a: `No. Meeticulous is built for one person taking their own bookings and doesn't have multi-staff team accounts. If several people need to take bookings under one account, ${Z.name}, which prices its plans per user, is the better fit. Meeticulous suits solo coaches, consultants and freelancers who want UPI payments handled for them.`,
  },
];

// Real captures of the live booking page and checkout, filled with a sample host. Re-take them if either changes.
const SCREENS = [
  {
    id: 'page',
    tab: 'Booking page',
    title: 'Everything you offer, on one link',
    body: 'Each service shows its length, how you meet and its price, so clients know what they are booking before they start.',
    img: '/images/compare/booking-page',
    alt: 'A sample Meeticulous booking page with four services: a ₹1,000 career session, a ₹500 CV review, a ₹800 mock interview and a free intro call.',
  },
  {
    id: 'checkout',
    tab: 'Checkout',
    title: 'Pick a time, see the full price',
    body: 'Clients choose an open time and see the total, Platform Fee included, before they pay.',
    img: '/images/compare/checkout',
    alt: `The Meeticulous checkout: 24 December at 11 am is chosen for a ₹1,000 session with a ${PRICES.platformFee} Platform Fee.`,
  },
];

// Professions with their own page, in this order. Labels, links and pictures come from data/solutionProfessions.js.
const PROFESSIONS = ['/for/coaches', '/for/doctors', '/for/lawyers', '/for/chartered-accountants', '/for/architects', '/for/therapists', '/for/fitness', '/for/tutors', '/for/photographers', '/for/astrologers']
  .map((to) => CATEGORIES.find((c) => c.to === to))
  .filter(Boolean);

const RELATED = COMPETITOR_LIST.filter((c) => c.key !== 'zoho').map((c) => ({ ...c, icon: favicon(c.domain) }));

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function ZohoBookingsAlternative() {
  const utm = useUtm();
  const canonical = `${SITE_URL}${Z.path}`;

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overflow-x-clip bg-cream text-ink">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        canonical={canonical}
        image={ogCard('lp-zoho-bookings-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: TITLE, description: DESCRIPTION, breadcrumbName: 'Zoho Bookings Alternative', faqs: FAQ })}
      />

      {/* ═══════════ 1 · HERO ═══════════ */}
      <Hero payout={PAYOUT_ON_1000} />

      {/* ═══════════ 2 · THE SHORT ANSWER ═══════════ */}
      <ShortAnswer rival={Z.name} verdict={SHORT_ANSWER} pickRival={PICK_ZOHO} pickUs={PICK_BAS} />

      {/* ═══════════ 3 · SIDE-BY-SIDE TABLE ═══════════ */}
      <CompareTable rival={Z.name} source={Z.source} prices={HEAD_PRICES} groups={TABLE} />

      {/* ═══════════ 4 · WHAT'S DIFFERENT ═══════════ */}
      <WhatsDifferent items={DIFFERENT} figures={FIGURES} plans={PLAN_CARDS} />

      {/* ═══════════ 5 · WHO HANDLES THE PAYMENT? ═══════════ */}
      <PaymentLanes lanes={LANES} ours="bas" figures={FIGURES} gateways={ZOHO_GATEWAYS} />

      {/* ═══════════ 6 · THE PRODUCT ═══════════ */}
      <ProductPanel screens={SCREENS} />

      {/* ═══════════ 7 · WHERE ZOHO BOOKINGS IS THE BETTER CHOICE ═══════════ */}
      <ZohoWins rival={Z.name} notYet={NOT_YET} items={ZOHO_WINS} />

      {/* ═══════════ 8 · SWITCH IN 3 STEPS ═══════════ */}
      <SwitchSteps steps={SWITCH} />

      {/* ═══════════ 9 · PLANS AND PRICES ═══════════ */}
      <PlanPrices ours={OUR_PLANS} rival={ZOHO_PLANS} fees={FEES_NOTE} checked={`${Z.name} prices checked in ${CHECKED_LABEL}, as published on its pricing page.`} />

      {/* ═══════════ 10 · TESTIMONIALS ═══════════ */}
      {QUOTES.length > 0 && <Testimonials quotes={QUOTES} />}

      {/* ═══════════ 11 · PROFESSIONS ═══════════ */}
      <Professions items={PROFESSIONS} />

      {/* ═══════════ 12 · FAQ ═══════════ */}
      <PageByline className="bg-cream" />
      <Faq items={FAQ} />

      {/* ═══════════ 13 · CLOSING CALL TO ACTION ═══════════ */}
      <ClosingCta line={`${FREE_PLAN.name} is ${FREE_MO} a month, with ${commission.free} commission on appointments. Sign in with Google, add your services and share your link.`} />

      {/* ═══════════ 14 · RELATED ═══════════ */}
      <MoreComparisons items={RELATED} />
    </div>
  );
}
