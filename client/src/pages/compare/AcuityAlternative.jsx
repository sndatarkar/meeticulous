// /compare/acuity-alternative: Acuity Scheduling vs Meeticulous (Dec 2026 redesign).
//
// Shared /compare/* order: hero · short answer · side-by-side table · what's
// different · where Acuity is the better choice · first-year cost · switch in 3
// steps · testimonials · FAQ · final call to action · related comparisons.
//
// Look: two products, two colours. Everything Acuity sits in Acuity's slate and pastels
// (data-rival="acuity", styles/rival-tokens.css); everything Meeticulous, and the page
// itself, is Loop & Slot. Mechanics unique to this page: the hero's booking page with a
// card cropped at each edge, and the first-year cost drawn as twelve month slots (Monthly / Yearly).
//
// HONESTY: Acuity facts come ONLY from data/competitors.js (null renders "Not
// listed", never "No"). Meeticulous facts come ONLY from data/plans.js plus the
// verified /host-fees numbers. Prices stay in each product's own currency; we
// never convert USD to ₹. Testimonials are the real, consented quotes.
//
// PERF: no images except favicons, avatars, the ee thread, two illustrations, the brand icon and one mascot, no motion libraries, no reveal-on-scroll.
// The global Navbar (56px on phones, 58px from lg) + Footer come from App.jsx.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bell, Check, ChevronRight, Landmark, Plus, Smartphone, X } from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL, NOT_YET, STRIPE_INDIA, SELL_MORE } from '../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, PREMIUM_ANNUAL_SAVING, PREMIUM_YEARLY_PER_MONTH, STARTER_COMMISSION_PCT, STARTER_COMMISSION_RATE, PRO_COMMISSION_PCT, REMINDER_TIMES } from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';
import '../../styles/rival-tokens.css';
import '../../styles/acuity-nav.css';
import { EXAMPLE_PAYOUTS } from '../../lib/morPricing.js';

const SLUG = 'acuity-alternative';
const ACU = COMPETITORS.acuity;
const FREE = FREE_PLAN.name;
const PREM = PREMIUM_PLAN.name;
const COMMISSION = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const usd = (n) => `$${n.toLocaleString('en-US')}`;

// Acuity's cheapest plan, parsed from competitors.js so a re-check there flows
// here: paidFrom = '$16 / month (Starter, billed yearly; $20 monthly)'.
const m = ACU.paidFrom.match(/\$(\d+).*?\((\w+).*?\$(\d+)/) || [];
export const ACUITY_PRICE = { plan: m[2], yearlyPerMonth: Number(m[1]), monthly: Number(m[3]) };
const { plan: ACU_PLAN, yearlyPerMonth: ACU_YR, monthly: ACU_MO } = ACUITY_PRICE;
const ACU_TRIAL = ACU.trial.replace(/ days?$/, '-day');                  // '7 days' → '7-day'
const ACU_PAYMENTS = ACU.payments.replace(/, (?=[^,]+$)/, ' and ');     // '…, PayPal and Venmo'

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const H2 = 'font-display text-[clamp(2.1rem,4.6vw,3.5rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-pal-ink';
const SECTION = 'px-5 py-14 sm:px-8 sm:py-20 lg:py-28';
const TEXT_LINK = 'font-semibold text-pal-ink underline underline-offset-4';
const FOCUS = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-pal-ink';
const CRUMB = `inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-pal-body hover:text-pal-ink ${FOCUS}`;
const DS = '/brand/ds';

const HERO_SUB = "Meeticulous is an Acuity Scheduling alternative built for India. Clients pay by UPI or card at booking, and you're billed in rupees with GST included.";
const HERO_FACTS = [
  `Meeticulous ${FREE} is free (${COMMISSION.free} per paid booking).`,
  `Meeticulous ${PREM} is ${inr(PREMIUM_PLAN.monthly)} a month with ${COMMISSION.premium} commission on appointments.`,
  `Acuity has no free plan and starts at ${usd(ACU_YR)} a month, billed yearly in USD.`,
];

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ below.
const SHORT_ANSWER = ['Want a free plan and UPI payments? Pick Meeticulous.', `Clients mostly pay by US card, PayPal or Venmo? Pick ${ACU.name}.`];

const PICK_ACUITY = [
  "Clients pay by US card, PayPal or Venmo",
  "You want SMS reminders",
  "Paying in USD suits you",
];
const PICK_MT = [
  "Clients pay by UPI",
  "You want a free plan to start",
  SELL_MORE,
];

// Table rows: [label, Meeticulous, Acuity]. Acuity cells are competitors.js
// fields verbatim; true/false/null render as Yes / No / Not listed.
const ROWS = [
  ['Free plan', `Yes: ${FREE}, unlimited paid services and bookings`, ACU.freePlan],
  ['Paid plan from', `${inr(PREMIUM_PLAN.monthly)} / month (${PREM}; ${inr(PREMIUM_PLAN.yearly)} / year)`, ACU.paidFrom],
  ['Billing currency', 'INR, GST included', ACU.currency],
  ['Commission on appointments', `${COMMISSION.free} on ${FREE}, ${COMMISSION.premium} on ${PREM}`, ACU.commission],
  ['Taking payments', 'UPI and cards through Razorpay, settled to your Indian bank', ACU.payments],
  ['UPI at booking', true, ACU.upi],
  ['WhatsApp reminders', `On ${PREM}; first 14 days of bookings on ${FREE}`, ACU.whatsapp],
  ['SMS reminders', 'Reminders go by WhatsApp and email', ACU.sms],
  ['Free trial', `Not needed: ${FREE} is free`, ACU.trial],
];

const DIFFS = [
  { Visual: FreePlanVisual, title: 'A free plan to start on', body: `${FREE} costs ${inr(FREE_PLAN.monthly)} a month, with unlimited paid services and bookings. You pay ${COMMISSION.free} only when a paid booking comes in. Acuity has no free plan; it has a ${ACU_TRIAL} trial.` },
  { Visual: UpiVisual, title: 'UPI at booking, no gateway account needed', body: `Clients pay by UPI or card through Razorpay, on both plans. Meeticulous collects the money and settles it to your Indian bank account after a one-time KYC. Acuity takes ${ACU_PAYMENTS}, not UPI. ${STRIPE_INDIA}`, link: { to: '/features/payments', label: 'How Meeticulous payments work' } },
  { Visual: RupeeVisual, title: 'Rupee prices, GST included', body: `${PREM} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year with GST included. Acuity bills in USD with taxes extra.`, link: { to: '/pricing', label: 'See Meeticulous pricing' } },
  { Visual: WhatsAppVisual, title: 'WhatsApp reminders', body: `${PREM} sends reminders on WhatsApp. On ${FREE} you get them for your first 14 days of bookings, then by email. Acuity's pricing page doesn't list WhatsApp reminders.` },
];

const WINS = [
  { title: 'Your clients are in the US', body: `Acuity takes payments through ${ACU_PAYMENTS} on every plan. If most of your clients pay by US card or Venmo, that checkout fits them better than a UPI-first one.` },
  { title: 'You want SMS reminders', body: `Acuity lists SMS reminders on the ${ACU.sms}. Meeticulous's reminders go by WhatsApp and email instead.` },
  { title: 'You want to trial paid features first', body: `Acuity gives a ${ACU_TRIAL} free trial, so you can try its paid features before the first charge. On Meeticulous you would start on the free ${FREE} plan instead.` },
];

const STEPS = [
  { title: 'Sign in with Google', body: 'Hosts sign in with their Google account, so there is no new password to create.' },
  { title: 'Add your services and availability', body: 'Set your prices (₹100 or more for a paid service) and your weekly hours. Google Calendar and Meet connect on both plans.' },
  { title: 'Share your link', body: 'Swap your Acuity link for your Meeticulous link on WhatsApp, Instagram or your website. Finish a one-time KYC to receive payouts.' },
];

const PICKED = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh'];
const QUOTES = PICKED.map((n) => TESTIMONIALS.find((t) => t.name === n)).filter(Boolean);

// One array feeds the visible FAQ AND the FAQPage JSON-LD. Answers are strings.
export const FAQ = [
  { q: 'Is Acuity Scheduling free?', a: `No. Acuity Scheduling has no free plan; it offers a ${ACU_TRIAL} free trial. Its cheapest plan, ${ACU_PLAN}, costs ${usd(ACU_YR)} a month billed yearly or ${usd(ACU_MO)} billed monthly, in US dollars with taxes extra. Meeticulous's ${FREE} plan is free, with unlimited paid services and bookings and a ${COMMISSION.free} commission on each paid booking, payment charge and tax included.` },
  { q: 'How much does Acuity Scheduling cost in India?', a: `Acuity Scheduling lists its prices in US dollars, with taxes extra: ${ACU_PLAN} is ${usd(ACU_YR)} a month billed yearly (${usd(ACU_YR * 12)} a year) or ${usd(ACU_MO)} month to month. We don't convert that to rupees because exchange rates change. Meeticulous bills in rupees with GST included: ${FREE} is ${inr(FREE_PLAN.monthly)} and ${PREM} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year.` },
  { q: 'Does Acuity Scheduling support UPI?', a: `No. Acuity Scheduling takes payments through ${ACU_PAYMENTS}, and UPI isn't one of them. On Meeticulous, clients pay by UPI or card through Razorpay when they book, on both plans. Meeticulous collects the payment and settles it to your Indian bank account after a one-time KYC, so you don't need a payment gateway account of your own.` },
  { q: 'Does Acuity Scheduling send WhatsApp reminders?', a: `Acuity's pricing page doesn't list WhatsApp reminders. It lists SMS reminders on the ${ACU.sms}. Meeticulous sends WhatsApp reminders on ${PREM}. On the free ${FREE} plan you get them for your first 14 days of bookings, then reminders go by email.` },
  { q: 'Is there a free alternative to Acuity Scheduling?', a: `Yes. Meeticulous's ${FREE} plan costs ${inr(FREE_PLAN.monthly)} a month, with unlimited paid services and bookings, UPI and card payments, and Google Calendar and Meet. You pay a ${COMMISSION.free} commission only on paid bookings, and it covers the payment charge, GST, TDS and TCS. Above about ${PRICES.breakEvenYearly} a month in bookings, ${PREM} at ${inr(PREMIUM_PLAN.yearly)} a year costs you less.` },
  { q: 'How much does Meeticulous cost?', a: `${FREE} is free, with a ${COMMISSION.free} commission on each paid booking, payment charge and tax included. ${PREM} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year, GST included, with ${COMMISSION.premium} Meeticulous platform commission on appointments. On both plans your client pays a flat ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+). On ₹1,000 you get ${PRICES.starterOn1000} on ${FREE}, and ${EXAMPLE_PAYOUTS.pro} on ${PREM} after the payment charge and TDS, with your PAN on file.` },
  { q: 'Can I move from Acuity Scheduling to Meeticulous?', a: 'Yes. Sign in with Google, add your services and weekly availability, and share your new booking link with clients wherever you used your Acuity link. Google Calendar and Meet work on both plans. To receive payouts, complete a one-time KYC so Meeticulous can settle payments to your Indian bank account. Keep Acuity until your existing appointments are done.' },
];

const RELATED = COMPETITOR_LIST.filter((c) => c.key !== 'acuity');
const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

/* ─────────────────────────────  PIECES  ────────────────────────────── */

// The two sides of every comparison on this page. Both wear Acuity's palette, so ours is the
// strong slate with dusty pink and theirs the light blue-grey with pale blue.
const SIDES = {
  acu: {
    attrs: { 'data-rival': 'acuity' },
    head: 'bg-[color:var(--rival-line)] text-[color:var(--rival-ink)]',
    fill: 'bg-[color:var(--rival-muted)] text-white',
    line: 'border-[color:var(--rival-line)]',
    tint: 'bg-[color:var(--rival-tint)]',
    title: 'text-[color:var(--rival-ink)]',
    body: 'text-[color:var(--rival-muted)]',
  },
  mt: {
    attrs: {},
    head: 'bg-pal-ink text-white',
    fill: 'bg-pal-ink text-white',
    line: 'border-pal-mist',
    tint: 'bg-pal-blush',
    title: 'text-pal-ink',
    body: 'text-pal-body',
  },
};
// Acuity's three pastels, one per "better choice" card.
const ACU_GROUNDS = ['bg-[color:var(--rival-tint)]', 'bg-[color:var(--rival-tint-2)]', 'bg-[color:var(--rival-tint-3)]'];

function Cell({ value }) {
  if (value === true) return <span className="inline-flex items-center gap-1.5 font-semibold"><Check size={16} aria-hidden />Yes</span>;
  if (value === false) return <span className="inline-flex items-center gap-1.5 font-semibold"><X size={16} aria-hidden />No</span>;
  if (value == null) return <span>Not listed</span>;
  return <span>{value}</span>;
}

function AcuityMark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white">
        <img src={favicon(ACU.domain)} alt="" width="16" height="16" loading="lazy" className="h-4 w-4" />
      </span>
      {ACU.name}
    </span>
  );
}

function StartFree({ onBrand }) {
  return <Link to="/become-a-host" className={`mt-btn mt-btn--l hover:no-underline ${onBrand ? 'mt-btn--onbrand' : ''}`}>Start free</Link>;
}

/* Hero visual: a Meeticulous booking page in the middle, Acuity's version of the same
   appointment and our reminder on either side. From xl the side cards run off the
   viewport; their words stay in a fixed column by the centre card, so only blank card
   is cropped. The fee is under ₹300 because the ₹10 Platform Fee starts there. */
const EXAMPLE_FEE = 250;
const SLOTS = [['9:00', 'busy'], ['9:45', 'open'], ['10:30', 'booked'], ['11:15', 'open'], ['12:00', 'open'], ['12:45', 'busy']];

function BookingCard() {
  const { mt } = SIDES;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white sm:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
      <div className={`flex items-end justify-between gap-4 px-5 py-5 sm:px-8 ${mt.head}`}>
        <div>
          <p className="text-sm font-medium">Your Meeticulous booking page</p>
          <p className="mt-2 text-xl font-semibold leading-tight sm:text-2xl">Follow-up consultation</p>
          <p className="mt-1 text-sm">45 min · Google Meet</p>
        </div>
        <p className="text-2xl font-semibold leading-tight tabular-nums sm:text-3xl">{inr(EXAMPLE_FEE)}</p>
      </div>
      <div className="grid gap-6 px-5 py-6 sm:grid-cols-[3fr_2fr] sm:gap-8 sm:px-8">
        <div>
          <p className={`text-sm ${mt.body}`}>Thursday</p>
          <ul className="mt-3 grid grid-cols-3 gap-2.5">
            {SLOTS.map(([time, state]) => (
              <li key={time} className={`mt-slot mt-slot--compact mt-slot--${state} tabular-nums`}>
                <span className="text-sm">{time}<span className="sr-only"> {state}</span></span>
                {state === 'booked' && <span aria-hidden className="mt-slot__dot" />}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className={`text-sm ${mt.body}`}>Ways to pay at booking</p>
          <ul className="mt-3 grid grid-cols-2 gap-2.5 text-sm font-semibold sm:grid-cols-1">
            <li className="flex min-h-[56px] items-center justify-between rounded-md border-2 border-pal-ink bg-pal-blush px-4 text-pal-ink">UPI<Check size={20} aria-hidden /></li>
            <li className={`flex min-h-[56px] items-center rounded-md border-2 px-4 ${mt.line} ${mt.title}`}>Card</li>
          </ul>
        </div>
      </div>
      <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t-2 border-dashed px-5 py-5 sm:px-8 ${mt.line}`}>
        <p className={`flex items-center gap-2 text-lg font-semibold ${mt.title}`}>Paid by UPI<span aria-hidden className="h-2.5 w-2.5 rounded-full bg-pal-clay" /></p>
        <p className={`text-sm ${mt.body}`}>Billed to you in ₹, GST included</p>
      </div>
    </div>
  );
}

function AcuityCard() {
  const { acu } = SIDES;
  const column = 'px-5 sm:px-6 xl:ml-auto xl:w-[16.5rem] xl:pr-4';
  return (
    <div {...acu.attrs} className="relative overflow-hidden rounded-2xl bg-white xl:-ml-8 xl:col-start-1 xl:row-start-1">
      <div className={`py-5 ${acu.head}`}>
        <div className={column}>
          <p className="text-sm font-semibold"><AcuityMark /></p>
          <p className="mt-3 text-lg font-semibold leading-tight">Follow-up consultation</p>
          <p className="mt-1 text-sm">Thu, 10:30 AM · 45 min</p>
        </div>
      </div>
      <div className={`py-5 ${column}`}>
        <p className={`text-sm ${acu.body}`}>Ways to pay at booking</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {ACU.payments.split(', ').map((label) => (
            <li key={label} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${acu.tint} ${acu.title}`}>{label}</li>
          ))}
        </ul>
      </div>
      <div className={`border-t-2 border-dashed py-4 ${acu.line}`}>
        <div className={column}>
          <p className={`text-lg font-semibold ${acu.title}`}>No UPI</p>
          <p className={`text-sm ${acu.body}`}>Billed to you in {ACU.currency}</p>
        </div>
      </div>
    </div>
  );
}

function ReminderCard() {
  return (
    <div className="relative hidden rounded-2xl bg-white p-6 sm:block xl:-mr-8 xl:col-start-3 xl:row-start-1">
      <div className="flex h-full flex-col xl:w-56">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-pal-blush text-pal-ink"><Bell size={20} aria-hidden /></span>
        <p className="mt-4 text-sm font-semibold text-pal-ink">Reminder from Meeticulous</p>
        <p className="mt-1 text-lg font-semibold leading-tight text-pal-ink">Follow-up consultation</p>
        <p className="mb-4 mt-1 text-sm text-pal-body">Thu, 10:30 AM · Google Meet</p>
        <p className="mt-auto border-t-2 border-pal-mist pt-4 text-sm text-pal-body">Reminders go by WhatsApp and email</p>
      </div>
    </div>
  );
}

function HeroStage() {
  return (
    <figure className="mt-10 text-left">
      <div className="mx-auto grid max-w-2xl grid-cols-1 gap-x-5 px-5 sm:grid-cols-2 sm:px-8 xl:max-w-none xl:grid-cols-[minmax(0,1fr)_44rem_minmax(0,1fr)] xl:items-end xl:gap-x-6 xl:px-0">
        <BookingCard />
        {/* The page's one ee thread. Below xl it joins the rows; from xl it leaves the
            booking page, loops above the reminder and runs off the right edge. */}
        <img src={`${DS}/02-ee/mt-ee-thread-white.svg`} alt="" width="820" height="101" className="pointer-events-none my-3 h-auto w-[104vw] min-w-[760px] max-w-none justify-self-center sm:col-span-2 xl:col-span-1 xl:col-start-3 xl:row-start-1 xl:my-0 xl:w-[1200px] xl:self-start" />
        <AcuityCard />
        <ReminderCard />
      </div>
      <figcaption className="mt-5 px-5 text-center text-xs text-pal-body">Illustration of the same appointment on each product.</figcaption>
    </figure>
  );
}

// Short answer: a picture tile on the left, the title and three reasons on the right.
function PickCard({ title, items, side, children }) {
  return (
    <div {...side.attrs} className={`flex items-start gap-3 rounded-2xl p-5 lg:gap-6 lg:p-6 ${side.tint}`}>
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-white lg:h-28 lg:w-28 lg:rounded-lg">{children}</div>
      <div className="min-w-0">
        <h3 className={`mb-0 text-lg font-semibold leading-snug lg:text-xl ${side.title}`}>{title}</h3>
        <ul className={`mt-3 space-y-2 text-[15px] leading-normal ${side.body}`}>
          {items.map((t) => (
            <li key={t} className="flex items-start gap-2"><Check size={16} className={`mt-1 shrink-0 ${side.title}`} aria-hidden />{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* "What's different" visuals. Pictures of what the card already says, so they are hidden
   from screen readers. The example booking is the hero's. */
function FreePlanVisual() {
  return (
    <div className="rounded-lg bg-white p-6 sm:p-7">
      <p className="text-sm text-pal-body">Meeticulous {FREE} plan</p>
      <p className="mt-1 font-display text-6xl font-extrabold leading-none tracking-[-0.04em] text-pal-ink">
        {inr(FREE_PLAN.monthly)}<span className="ml-2 font-sans text-sm font-medium tracking-normal text-pal-body">/ month</span>
      </p>
      <p className="mt-6 border-t-2 border-dashed border-pal-mist pt-4 text-sm text-pal-body">Commission</p>
      <p className="mt-2 flex justify-between gap-4 text-[15px] font-medium text-pal-ink">No paid booking<span className="font-semibold tabular-nums">{inr(0)}</span></p>
      <p className="mt-2 flex justify-between gap-4 text-[15px] font-medium text-pal-ink">
        One {inr(EXAMPLE_FEE)} booking<span className="font-semibold tabular-nums">₹{(EXAMPLE_FEE * STARTER_COMMISSION_RATE).toFixed(2)}</span>
      </p>
    </div>
  );
}

function UpiVisual() {
  const stop = 'flex min-h-[64px] items-center gap-4 rounded-lg px-5 text-[15px] font-semibold';
  const link = 'ml-[1.8rem] h-4 w-0.5 bg-pal-mist';
  return (
    <div>
      <p className={`bg-white text-pal-ink ${stop}`}><Smartphone size={20} className="text-pal-ink" />Client pays by UPI<span className="ml-auto h-2.5 w-2.5 rounded-full bg-pal-clay" /></p>
      <div className={link} />
      <p className={`bg-pal-ink text-white ${stop}`}><img src={`${DS}/04-illustrations/mt-camcal-white.svg`} alt="" width="24" height="24" loading="lazy" className="-mx-0.5 h-6 w-6" />Meeticulous collects it</p>
      <div className={link} />
      <p className={`bg-white text-pal-ink ${stop}`}><Landmark size={20} className="text-pal-ink" />Your Indian bank</p>
    </div>
  );
}

function RupeeVisual() {
  return (
    <div className="flex flex-col rounded-lg bg-white p-6 sm:px-7">
      <p className="flex justify-between gap-4 text-[15px] font-medium text-pal-ink">{PREM}, one month<span className="font-semibold tabular-nums">{inr(PREMIUM_PLAN.monthly)}</span></p>
      <p className="mt-2 flex justify-between gap-4 text-[15px] font-medium text-pal-ink">GST<span className="font-semibold">Included</span></p>
      <div className="min-h-5 flex-1" />
      <p className="flex items-end justify-between gap-4 border-t-2 border-dashed border-pal-mist pt-5 text-sm text-pal-body">
        You pay<span className="font-display text-6xl font-extrabold leading-none tracking-[-0.04em] text-pal-ink">{inr(PREMIUM_PLAN.monthly)}</span>
      </p>
    </div>
  );
}

const [DAY_BEFORE, HOUR_BEFORE] = REMINDER_TIMES.replace(' before', '').split(' and ').map((t) => `${t} before`);

function WhatsAppVisual() {
  return (
    <div className="rounded-lg bg-white p-5 sm:p-6">
      <p className="flex items-center gap-3 text-[15px] font-semibold text-pal-ink">
        <img src={`${DS}/04-illustrations/mt-illo-reminder-dark.svg`} alt="" width="240" height="160" loading="lazy" className="h-12 w-12 rounded-md bg-pal-ink object-cover" />
        Meeticulous on WhatsApp
      </p>
      {[[DAY_BEFORE, 'Your consultation is tomorrow at 10:30 AM.'], [HOUR_BEFORE, 'Your consultation is today at 10:30 AM.']].map(([when, text]) => (
        <div key={when} className="mt-4">
          <p className="text-xs text-pal-body">{when}</p>
          <p className="mt-1.5 w-fit rounded-md rounded-tl-sm bg-pal-blush px-4 py-3 text-[15px] leading-snug text-pal-ink">{text}</p>
        </div>
      ))}
    </div>
  );
}

/* One table for every width, open on the page ground. From md, border-spacing (not a
   spacer cell) parts the columns, so each side reads as one tall panel. On a phone each
   row stacks: the label, then the two answers side by side, so nothing hides behind a
   sideways scroll, and the column names stay under the navbar. The explicit roles keep it
   a table once `display` changes. */
function PriceTable() {
  const { acu, mt } = SIDES;
  const row = 'grid grid-cols-2 gap-x-2 md:table-row';
  const head = 'flex items-center px-4 py-2.5 text-base font-semibold max-md:rounded-md md:table-cell md:w-[37%] md:rounded-t-2xl md:px-6 md:py-6 lg:px-8 lg:text-xl';
  const rule = 'md:border-b md:group-last:border-b-0'; // not border-t: hairlines vanish on the rounded last row
  const cell = `px-4 py-3 max-md:rounded-md md:px-6 md:py-5 md:group-last:rounded-b-2xl lg:px-8 ${rule}`;
  return (
    <table role="table" className="mt-2 block w-full border-separate border-spacing-0 text-left text-sm md:mt-8 md:table md:border-spacing-x-3 lg:mt-12 lg:border-spacing-x-5 lg:text-base">
      <caption className="sr-only">Plans, prices and payments: Acuity Scheduling compared with Meeticulous ({CHECKED_LABEL}).</caption>
      {/* Starts 16px behind the navbar (56px on phones, 58px from lg), so no row shows at its rounded corners. */}
      <thead role="rowgroup" className="block max-md:sticky max-md:top-10 max-md:z-10 max-md:bg-pal-paper max-md:pb-2 max-md:pt-6 md:table-header-group">
        <tr role="row" className={row}>
          <th role="columnheader" scope="col" className="sr-only md:not-sr-only md:w-[26%]"><span className="sr-only">Feature</span></th>
          <th role="columnheader" scope="col" {...acu.attrs} className={`${head} ${acu.head}`}><AcuityMark /></th>
          <th role="columnheader" scope="col" className={`${head} ${mt.head}`}>Meeticulous</th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block md:table-row-group">
        {ROWS.map(([label, ours, theirs]) => (
          <tr role="row" key={label} className={`group align-top ${row}`}>
            <th role="rowheader" scope="row" className={`col-span-2 pb-2 pt-5 font-semibold text-pal-ink md:border-pal-mist md:py-5 ${rule}`}>{label}</th>
            <td role="cell" {...acu.attrs} className={`${cell} ${acu.line} ${acu.tint} ${acu.title}`}><Cell value={theirs} /></td>
            <td role="cell" className={`font-medium ${cell} ${mt.line} ${mt.tint} ${mt.title}`}><Cell value={ours} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* "What the first year costs": published prices × 12, no conversion. `charge` is the
   amount in each filled month: every month, only the first, or never. Both products have
   a plan called Starter, so every card says whose it is. Plan features are picked by a
   word in them, not by position, so reordering plans.js cannot swap one for another. */
const pick = (plan, words) => words.map((w) => plan.features.find((f) => f.includes(w))).filter(Boolean);

function yearRows(yearly) {
  const acuMonth = yearly ? ACU_YR : ACU_MO;
  return [
    {
      side: SIDES.acu,
      name: `${ACU.name} ${ACU_PLAN}`,
      charge: usd(yearly ? ACU_YR * 12 : ACU_MO),
      total: usd(acuMonth * 12),
      math: `${usd(acuMonth)} × 12 = ${usd(acuMonth * 12)}`,
      note: `Billed ${yearly ? 'yearly' : 'monthly'} in ${ACU.currency}. No free plan; ${ACU_TRIAL} trial.`,
      facts: [`Commission: ${ACU.commission.toLowerCase()}`, `Payments through ${ACU_PAYMENTS}`],
    },
    {
      side: SIDES.mt,
      name: `Meeticulous ${FREE}`,
      charge: null,
      total: inr(FREE_PLAN.monthly * 12),
      math: `${inr(FREE_PLAN.monthly)} × 12 = ${inr(FREE_PLAN.monthly * 12)}`,
      note: `No subscription. ${COMMISSION.free} commission on each paid booking instead.`,
      facts: pick(FREE_PLAN, ['Unlimited paid services', 'Booking page', '1-hour', 'WhatsApp']),
    },
    {
      side: SIDES.mt,
      name: `Meeticulous ${PREM}`,
      top: true,
      charge: inr(yearly ? PREMIUM_PLAN.yearly : PREMIUM_PLAN.monthly),
      total: inr(yearly ? PREMIUM_PLAN.yearly : PREMIUM_PLAN.monthly * 12),
      math: yearly
        ? `${inr(PREMIUM_PLAN.yearly)} once a year (about ${inr(PREMIUM_YEARLY_PER_MONTH)} a month)`
        : `${inr(PREMIUM_PLAN.monthly)} × 12 = ${inr(PREMIUM_PLAN.monthly * 12)}`,
      note: `Billed ${yearly ? 'yearly' : 'monthly'} in ₹, GST included. ${COMMISSION.premium} commission on appointments.`,
      factsTitle: `Everything in Meeticulous ${FREE}, plus:`,
      facts: pick(PREMIUM_PLAN, ['WhatsApp', 'reschedule', 'CRM', 'rebook', 'Creator Intelligence', 'Booking caps']),
    },
  ];
}

// Twelve slots = twelve months. A filled slot is a month you are charged.
function YearSlots({ side, charge, yearly }) {
  return (
    <ol aria-hidden className="mt-6 grid grid-cols-4 gap-2">
      {Array.from({ length: 12 }, (_, i) => {
        const charged = charge && (!yearly || i === 0);
        const look = charged ? `border-transparent font-semibold ${side.fill}` : `${side.line} ${side.body} ${charge ? side.tint : ''}`;
        return <li key={i} className={`flex h-12 items-center justify-center rounded-md border-2 text-xs tabular-nums transition-colors duration-200 motion-reduce:transition-none ${look}`}>{charged ? charge : i + 1}</li>;
      })}
    </ol>
  );
}

function FirstYearCost() {
  const [yearly, setYearly] = useState(true); // deterministic: Acuity's headline price is yearly
  const toggle = (on, label) => (
    <button
      type="button"
      aria-pressed={yearly === on}
      onClick={() => setYearly(on)}
      className={`min-h-[44px] rounded-full px-6 text-sm font-semibold transition duration-150 active:translate-y-px ${FOCUS} ${yearly === on ? 'bg-pal-ink text-white' : 'text-pal-ink hover:bg-pal-sky'}`}
    >
      {label}
    </button>
  );
  return (
    <>
      <div className="mt-8 flex flex-col items-center gap-4 text-center">
        <div role="group" aria-label="Billing period" className="inline-flex gap-1 rounded-full bg-white p-1">
          {toggle(false, 'Monthly')}
          {toggle(true, 'Yearly')}
        </div>
        <p className="text-balance text-sm text-pal-body">Twelve slots are twelve months. A filled slot is a charge.</p>
      </div>
      {/* From lg the cards stand on one line and step up, as their lists get longer. */}
      <ul className="mx-auto mt-8 grid max-w-xl gap-4 lg:max-w-none lg:grid-cols-3 lg:items-end lg:gap-6">
        {yearRows(yearly).map(({ side, ...r }) => (
          <li key={r.name} {...side.attrs} className={`rounded-2xl border-[3px] bg-white p-5 sm:p-7 lg:p-6 xl:p-8 ${r.top ? 'border-pal-ink' : 'border-transparent'}`}>
            <h3 className={`mb-0 text-lg font-semibold leading-snug ${side.title}`}>{r.name}</h3>
            <p className={`mt-3 font-display text-6xl font-extrabold leading-none tracking-[-0.04em] tabular-nums ${side === SIDES.acu ? side.title : 'text-pal-ink'}`}>
              {r.total}<span className={`ml-2 font-sans text-sm font-medium tracking-normal ${side.body}`}>/ year</span>
            </p>
            <YearSlots side={side} charge={r.charge} yearly={yearly} />
            <p className={`mt-5 text-sm font-semibold tabular-nums lg:min-h-12 xl:min-h-0 xl:text-[15px] ${side.title}`}>{r.math}</p>
            <p className={`mt-1.5 text-sm leading-relaxed ${side.body}`}>{r.note}</p>
            <div className={`mt-5 border-t-2 pt-5 text-sm leading-normal ${side.line} ${side.body}`}>
              {r.factsTitle && <p className={`mb-3 font-semibold ${side.title}`}>{r.factsTitle}</p>}
              <ul className="space-y-2">
                {r.facts.map((f) => (
                  <li key={f} className="flex items-start gap-2"><Check size={16} className={`mt-0.5 shrink-0 ${side.title}`} aria-hidden />{f}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-8 max-w-4xl text-sm leading-relaxed text-pal-body lg:text-center">
        Paying yearly instead of monthly saves {usd((ACU_MO - ACU_YR) * 12)} on Acuity {ACU_PLAN} and {inr(PREMIUM_ANNUAL_SAVING)} on {PREM}.
        These are subscription prices only, as each product publishes them. We don&rsquo;t convert dollars to rupees, because exchange rates change.
        On Meeticulous, your client also pays a flat {PRICES.platformFee} Platform Fee (GST included, appointments of {PRICES.feeFloor}+) on each paid booking. Our {PRICES.starterCut} on {FREE} covers the payment charge, GST, TDS and TCS. On {PREM}, you pay only the payment charge of {PRICES.gatewayFull} and TDS of {PRICES.tds} (plus {PRICES.tcs} TCS if GST-registered).{' '}
        <Link to="/host-fees" className={`-my-3 inline-block rounded-md py-3 ${TEXT_LINK} ${FOCUS}`}>See every Meeticulous fee</Link>
      </p>
    </>
  );
}

/* Host quotes: one large card in the middle, a smaller neighbour cropped at each side.
   All three share one grid cell, so the tallest sets the height and it never jumps. */
const QUOTE_GROUNDS = ['bg-pal-lilac', 'bg-pal-sage', 'bg-pal-clay'];
const QUOTE_PLACES = {
  '-1': '-translate-x-[95%] scale-[0.85]',
  0: 'z-10',
  1: 'translate-x-[95%] scale-[0.85]',
};

function HostQuotes() {
  const n = QUOTES.length;
  const [{ at, step }, setView] = useState({ at: 0, step: 0 });
  const move = (by) => setView({ at: (at + by + n) % n, step: by });
  const place = (i) => (n === 1 ? 0 : ((i - at + n + 1) % n) - 1); // -1 left, 0 centre, 1 right

  return (
    <div role="group" aria-roledescription="carousel" aria-label="Host quotes">
      <ul className="mx-auto mt-10 grid max-w-[58rem] sm:w-[86%] lg:mt-12">
        {QUOTES.map((t, i) => (
          <li
            key={t.name}
            aria-current={place(i) === 0 ? 'true' : undefined}
            // The card that wraps round to the far side jumps there instead of crossing the middle one.
            className={`col-start-1 row-start-1 flex rounded-2xl ${QUOTE_GROUNDS[i]} ${QUOTE_PLACES[place(i)]} ${step !== 0 && place(i) === step ? '' : 'motion-safe:transition-transform motion-safe:duration-[var(--dur-slow)] motion-safe:ease-[var(--ease-out)]'}`}
          >
            <figure className="flex w-full flex-col items-center justify-center px-6 py-10 text-center sm:px-12 sm:py-14 lg:min-h-[30rem] lg:px-20">
              <img src={t.avatar} alt="" width="96" height="96" loading="lazy" className="h-20 w-20 rounded-full object-cover lg:h-24 lg:w-24" />
              <figcaption className="mt-4">
                <span className="block text-lg font-semibold text-pal-ink">{t.name}</span>
                <span className="block text-sm text-pal-body">{t.role}</span>
              </figcaption>
              <blockquote className="mt-6 text-balance text-[clamp(1.375rem,2.8vw,2.25rem)] font-medium leading-snug text-pal-ink lg:mt-8">&ldquo;{t.quote}&rdquo;</blockquote>
            </figure>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center justify-center gap-2">
        <button type="button" aria-label="Previous quote" onClick={() => move(-1)} className="mt-btn mt-btn--secondary mt-iconbtn"><ArrowLeft size={20} aria-hidden /></button>
        {QUOTES.map((t, i) => (
          <button key={t.name} type="button" aria-label={`Show quote ${i + 1} of ${n}, ${t.name}`} aria-current={i === at ? 'true' : undefined} onClick={() => move(place(i))} className={`group flex h-11 w-11 items-center justify-center rounded-full ${FOCUS}`}>
            <span className={`h-3 rounded-full border-2 border-pal-ink ${i === at ? 'w-7 bg-pal-ink' : 'w-3 group-hover:bg-pal-mist'}`} />
          </button>
        ))}
        <button type="button" aria-label="Next quote" onClick={() => move(1)} className="mt-btn mt-btn--secondary mt-iconbtn"><ArrowRight size={20} aria-hidden /></button>
      </div>
      <p className="sr-only" aria-live="polite">{`Quote ${at + 1} of ${n}: ${QUOTES[at].name}, ${QUOTES[at].role}`}</p>
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

const TITLE = 'Acuity Scheduling Alternative for India (UPI) | Meeticulous';
const DESCRIPTION = 'Acuity Scheduling has no free plan and bills in USD. Meeticulous is free to start, takes UPI at booking and bills in rupees with GST included. Compare both.';

export default function AcuityAlternative() {
  const utm = useUtm();
  const canonical = `${SITE_URL}${ACU.path}`;

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div data-palette="acuity" className="overflow-x-clip bg-pal-paper text-pal-ink">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        canonical={canonical}
        image={ogCard('lp-acuity-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: TITLE, description: DESCRIPTION, breadcrumbName: 'Acuity Alternative', faqs: FAQ })}
      />

      {/* ═══════════ 1 · HERO ═══════════ */}
      <section className="bg-pal-blush pb-14 pt-4 text-center lg:pb-20 lg:pt-8">
        <div className="px-5 sm:px-8">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center justify-center gap-1 text-xs text-pal-body">
              <li><Link to="/" className={CRUMB}>Home</Link></li>
              <li aria-hidden><ChevronRight size={13} /></li>
              <li><Link to="/compare" className={CRUMB}>Compare</Link></li>
              <li aria-hidden><ChevronRight size={13} /></li>
              <li aria-current="page" className="font-semibold text-pal-ink">Acuity Alternative</li>
            </ol>
          </nav>
          <h1 className="mx-auto mt-2 max-w-4xl font-display text-[clamp(2.6rem,6.4vw,5rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-pal-ink">
            Acuity Scheduling alternative{' '}
            <span className="whitespace-nowrap font-serif text-[1.08em] font-normal italic tracking-[-0.02em]">for India</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-pal-body lg:text-[17px]">{HERO_SUB}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <StartFree />
            <a href="#side-by-side" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">See the comparison</a>
          </div>
        </div>
        <HeroStage />
        <ul className="mx-auto mt-8 grid max-w-5xl gap-3 px-5 text-sm font-medium leading-relaxed text-pal-ink sm:px-8 md:grid-cols-3 md:gap-8">
          {HERO_FACTS.map((fact) => <li key={fact}>{fact}</li>)}
        </ul>
      </section>

      {/* ═══════════ 2 · THE SHORT ANSWER ═══════════ */}
      <section id="short-answer" aria-labelledby="short-answer-title" className={`scroll-mt-20 bg-white ${SECTION}`}>
        <h2 id="short-answer-title" className={`text-center ${H2}`}>The short answer</h2>
        <p className="mx-auto mt-5 max-w-2xl text-balance text-center text-lg leading-relaxed text-pal-body">
          {SHORT_ANSWER[0]} <span className="block">{SHORT_ANSWER[1]}</span>
        </p>
        <div className="mx-auto mt-8 grid max-w-xl gap-4 md:max-w-[58rem] md:grid-cols-2 lg:mt-12 lg:gap-6">
          <PickCard title={`Pick ${ACU.name} if…`} items={PICK_ACUITY} side={SIDES.acu}>
            <img src={favicon(ACU.domain)} alt="" width="64" height="64" loading="lazy" className="h-7 w-7 lg:h-12 lg:w-12" />
          </PickCard>
          <PickCard title="Pick Meeticulous if…" items={PICK_MT} side={SIDES.mt}>
            {/* object-cover trims only the drawing's empty side margins. */}
            <img src={`${DS}/04-illustrations/mt-illo-availability-dark.svg`} alt="" width="240" height="160" loading="lazy" className="h-full w-full rounded-md bg-pal-ink lg:rounded-lg object-cover" />
          </PickCard>
        </div>
      </section>

      {/* ═══════════ 3 · SIDE BY SIDE ═══════════ */}
      <section id="side-by-side" aria-labelledby="table-title" className={`scroll-mt-16 ${SECTION}`}>
        <div className="mx-auto max-w-[75rem]">
          <h2 id="table-title" className={`mx-auto max-w-4xl text-balance text-center ${H2}`}>Acuity Scheduling vs Meeticulous, side by side</h2>
          <p className="mt-5 text-center text-base leading-relaxed text-pal-body lg:text-[17px]">Last checked {CHECKED_LABEL}. Acuity&rsquo;s prices are in US dollars and Meeticulous&rsquo;s in rupees, as each publishes them.</p>
          <PriceTable />
          <div className="mx-auto mt-8 max-w-3xl text-center text-pal-body">
            <p className="text-sm leading-relaxed">
              Checked against{' '}
              {/* The padding makes a 44px target without moving the line. */}
              <a href={ACU.source} target="_blank" rel="noopener noreferrer nofollow" className={`-my-3 inline-block rounded-md py-3 ${TEXT_LINK} ${FOCUS}`}>Acuity Scheduling&rsquo;s pricing page</a>.
              {' '}&ldquo;Not listed&rdquo; means that page doesn&rsquo;t say.
            </p>
            <p className="mt-4 text-xs">Acuity Scheduling is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with Acuity Scheduling.</p>
          </div>
        </div>
      </section>

      {/* ═══════════ 4 · WHAT'S DIFFERENT ═══════════ */}
      <section aria-labelledby="different-title" className={`bg-white ${SECTION}`}>
        <div className="mx-auto max-w-[58rem]">
          <h2 id="different-title" className={`text-balance text-center ${H2}`}>What&rsquo;s different for a business in India?</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:mt-12">
            {DIFFS.map(({ Visual, ...d }, i) => {
              const full = i % 3 === 0; // first and last run the full width, text beside the visual
              return (
                <article key={d.title} className={`flex flex-col gap-7 rounded-2xl bg-pal-fog p-5 sm:p-8 lg:p-10 ${full ? 'md:col-span-2 md:grid md:grid-cols-2 md:items-center md:gap-10' : ''}`}>
                  <div aria-hidden className={full ? 'md:order-last' : 'md:grid md:min-h-56'}><Visual /></div>
                  <div>
                    <h3 className="mb-0 text-xl font-semibold leading-snug text-pal-ink sm:text-2xl">{d.title}</h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-pal-body">{d.body}</p>
                    {d.link && (
                      <Link to={d.link.to} className={`mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-sm font-semibold text-pal-ink hover:underline ${FOCUS}`}>
                        {d.link.label} <ArrowRight size={16} aria-hidden />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-5 text-center text-xs text-pal-body">Illustrations, using an example {inr(EXAMPLE_FEE)} consultation.</p>
        </div>
      </section>

      {/* ═══════════ 5 · WHERE ACUITY IS THE BETTER CHOICE ═══════════ */}
      <section aria-labelledby="better-title" className={SECTION}>
        <div className="mx-auto max-w-6xl">
          <h2 id="better-title" className={`mx-auto max-w-4xl text-balance text-center ${H2}`}>When is Acuity Scheduling the better choice?</h2>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-center text-base leading-relaxed text-pal-body lg:text-[17px]">{NOT_YET} Acuity is also a good fit when:</p>
          <ul {...SIDES.acu.attrs} className="mt-8 grid gap-4 md:grid-cols-3 lg:mt-12 lg:gap-5">
            {WINS.map((w, i) => (
              <li key={w.title} className={`rounded-2xl p-6 lg:p-8 ${ACU_GROUNDS[i]}`}>
                <h3 className={`mb-0 text-xl font-semibold leading-snug ${SIDES.acu.title}`}>{w.title}</h3>
                <p className={`mt-3 text-[15px] leading-relaxed ${SIDES.acu.body}`}>{w.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ═══════════ 6 · WHAT THE FIRST YEAR COSTS ═══════════ */}
      <section id="first-year" aria-labelledby="cost-title" className={`scroll-mt-20 bg-pal-sky ${SECTION}`}>
        <div className="mx-auto max-w-[84.75rem]">
          <h2 id="cost-title" className={`mx-auto max-w-4xl text-balance text-center ${H2}`}>How much does Acuity Scheduling cost in India?</h2>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-center text-base leading-relaxed text-pal-body lg:text-[17px]">
            What the first year costs on each product&rsquo;s entry plans, at the prices they publish. Acuity in US dollars, Meeticulous in rupees, side by side.
          </p>
          <FirstYearCost />
          <div className="mt-8 text-center"><StartFree /></div>
        </div>
      </section>

      {/* ═══════════ 7 · SWITCH IN 3 STEPS ═══════════ */}
      <section aria-labelledby="switch-title" className="bg-white px-3 py-14 sm:px-8 sm:py-20 lg:py-28">
        <div className="mx-auto grid max-w-[84.75rem] gap-10 rounded-3xl bg-pal-ink px-5 py-10 text-white sm:p-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:p-16">
          <div className="flex flex-col items-start">
            <h2 id="switch-title" className={`mb-0 ${H2} !text-white`}>How do I switch from Acuity?</h2>
            <div className="mt-7"><StartFree onBrand /></div>
            {/* object-cover trims only the file's empty side margins, and a stray mark in one. */}
            <img src="/about/mascot-ankur.png" alt="" width="400" height="400" loading="lazy" className="mt-auto hidden h-44 w-[6.5rem] object-cover lg:block" />
          </div>
          <ol className="grid gap-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-2xl bg-pal-deep p-5 sm:gap-6 sm:p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-pal-blush font-display text-2xl font-extrabold text-pal-ink"><span className="sr-only">Step </span>{i + 1}</span>
                <div>
                  <h3 className="mb-0 text-lg font-semibold leading-snug !text-inherit lg:text-xl">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-pal-sky">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════ 8 · TESTIMONIALS ═══════════ */}
      {/* No top padding: the white ground carries on from the panel above. */}
      {QUOTES.length > 0 && (
        <section aria-labelledby="quotes-title" className="bg-white px-5 pb-14 sm:px-8 sm:pb-20 lg:pb-28">
          <h2 id="quotes-title" className={`text-center ${H2}`}>What hosts say</h2>
          <HostQuotes />
        </section>
      )}

      {/* ═══════════ 9 · FAQ ═══════════ */}
      <PageByline className="" />
      <section id="faq" aria-labelledby="faq-title" className={`scroll-mt-20 ${SECTION}`}>
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[9fr_10fr] lg:items-start lg:gap-20">
          <div className="lg:sticky lg:top-24">
            <h2 id="faq-title" className={`text-balance ${H2}`}>Acuity Scheduling questions, answered</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-pal-body lg:mt-6">
              Decided already? Here is{' '}
              <Link to="/blog/get-started-with-meeticulous" className={`-my-3 inline-block rounded-md py-3 ${TEXT_LINK} ${FOCUS}`}>how to get set up on Meeticulous</Link>.
            </p>
          </div>
          <div className="divide-y divide-pal-mist border-y border-pal-mist">
            {FAQ.map((f) => (
              <details key={f.q} name="faq" className="group">
                <summary className={`flex cursor-pointer list-none items-center gap-4 rounded-md py-5 sm:py-6 lg:py-8 ${FOCUS} [&::-webkit-details-marker]:hidden`}>
                  <h3 className="mb-0 flex-1 text-lg font-semibold leading-snug text-pal-ink group-hover:underline lg:text-[22px]">{f.q}</h3>
                  <Plus size={24} aria-hidden className="shrink-0 text-pal-ink transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
                </summary>
                <p className="pb-6 pr-10 text-[15px] leading-relaxed text-pal-body lg:pb-8 lg:text-base lg:leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 10 · FINAL CALL TO ACTION ═══════════ */}
      {/* No top padding: the same ground carries on from the FAQ above. */}
      <section id="get-started" aria-labelledby="get-started-title" className="px-3 pb-14 sm:px-8 sm:pb-20 lg:pb-28">
        <div className="mx-auto flex max-w-[84.75rem] flex-col items-center rounded-3xl bg-pal-ink px-5 py-14 text-center text-white sm:p-16 lg:py-20">
          <h2 id="get-started-title" className={`mb-0 max-w-3xl text-balance ${H2} !text-white`}>Ready to take bookings in rupees?</h2>
          <p className="mt-5 max-w-xl text-balance text-base leading-relaxed text-pal-sky lg:text-[17px]">Meeticulous {FREE} is free, with a {COMMISSION.free} commission on each paid booking.</p>
          <div className="mt-8"><StartFree onBrand /></div>
        </div>
      </section>

      {/* ═══════════ 11 · RELATED ═══════════ */}
      <section aria-labelledby="related-title" className="bg-white px-5 py-14 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <h2 id="related-title" className="text-balance text-center font-display text-[clamp(1.6rem,3vw,2.25rem)] font-extrabold leading-tight tracking-[-0.03em] text-pal-ink">Compare other booking tools</h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...RELATED, { key: 'all', path: '/compare', label: 'All booking tool comparisons' }].map((c) => (
              <li key={c.key}>
                <Link to={c.path} className={`flex h-full min-h-[64px] items-center gap-3 rounded-lg bg-pal-fog px-4 py-3 text-sm font-semibold leading-snug text-pal-ink transition-colors duration-150 hover:bg-pal-sky hover:no-underline ${FOCUS}`}>
                  {c.domain && <img src={favicon(c.domain)} alt="" width="20" height="20" loading="lazy" className="h-5 w-5 shrink-0" />}
                  <span className="flex-1">{c.label || `Meeticulous vs ${c.name}`}</span>
                  <ArrowRight size={16} className="shrink-0 text-pal-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
