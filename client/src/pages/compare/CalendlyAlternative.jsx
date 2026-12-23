// /compare/calendly-alternative — Meeticulous vs Calendly, for hosts in India.
//
// HONESTY: every Calendly claim comes from data/competitors.js (COMPETITORS.calendly,
// checked against calendly.com/pricing). `null` there renders "Not listed", never
// "No". Meeticulous prices/commission come from data/plans.js. The ₹10 GST-inclusive
// booking fee, ~2% gateway pass-through, TDS 0.1% (plus 0.5% TCS if GST-registered) and the ₹978.80-on-₹1,000
// payout are the published /host-fees figures. Quotes are real (data/testimonials.js).
//
// Look: two products, two colours. Everything Calendly sits in Calendly's navy and
// blue (data-rival="calendly", styles/rival-tokens.css); everything Meeticulous, and
// the page itself, is Loop & Slot. Page mechanic: "Same booking, two checkouts"
// (Calendly free / Standard toggle vs Meeticulous). Global Navbar + Footer come from
// App.jsx. Artwork is the official design-system set, plus competitor favicons. The ee
// thread appears once (switch steps), the serif phrase once (h1). No scroll animations.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Landmark, Minus, Plus, Receipt, X } from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL } from '../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';
import '../../styles/rival-tokens.css';

const SLUG = 'calendly-alternative';
const C = COMPETITORS.calendly;

/* ─────────────────────────────  FACTS  ────────────────────────────── */

const inr = (n, dp = 0) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const COMMISSION = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };
const CAL_FREE = C.freePlan.replace(/^Yes:\s*/, ''); // "1 event type, 1 calendar"
const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

// /host-fees (pricing v2): client pays price + ₹10 booking fee, GST included
// (₹8.47 + ₹1.53 GST; none under ₹300); on
// Pro (0%) a ₹1,000 booking pays out ₹978.80 after ~2% gateway + TDS 0.1% (plus 0.5% TCS if GST-registered).
const BOOKING_FEE = 10;          // GST included
const BOOKING_FEE_TAXABLE = 8.47; // 10 / 1.18, GST backed out (pricingEngine.splitInclusiveFee)
const BOOKING_FEE_GST = 1.53;     // the remainder
const EXAMPLE_PRICE = 1000;
const EXAMPLE_TOTAL = EXAMPLE_PRICE + BOOKING_FEE;
const EXAMPLE_PAYOUT = '₹978.80';

const ROUTE_START = '/become-a-host';

const LINE = 'border-neutral-200';
const H2 = 'font-display text-[clamp(2.1rem,4.6vw,3.5rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-maroon';
const KICKER = 'text-[11px] font-semibold uppercase tracking-[0.14em]';
const SECTION = 'px-5 py-11 sm:px-8 sm:py-16 lg:py-28';
const DS = '/brand/ds';

// "$10 per seat / month (…)" → ["$10", "per seat / month (…)"], for the big price figure.
const [CAL_PRICE, CAL_PRICE_NOTE] = C.paidFrom.split(/\s(.+)/);
const TEXT_LINK = 'font-semibold text-maroon underline underline-offset-4';

// The two sides of every comparison on this page.
const SIDES = {
  cal: {
    attrs: { 'data-rival': 'calendly' },
    head: 'bg-[color:var(--rival-ink)] text-[color:var(--rival-on-ink)]',
    line: 'border-[color:var(--rival-line)]',
    tint: 'bg-[color:var(--rival-tint)]',
    title: 'text-[color:var(--rival-ink)]',
    body: 'text-[color:var(--rival-muted)]',
    icon: 'text-[color:var(--rival-accent)]',
    chosen: 'border-[color:var(--rival-accent)] bg-[color:var(--rival-tint)] text-[color:var(--rival-ink)]',
    figure: 'text-[color:var(--rival-ink)]',
  },
  mt: {
    attrs: {},
    head: 'bg-maroon text-white',
    line: 'border-pink-300',
    tint: 'bg-blush',
    title: 'text-ink',
    body: 'text-neutral-700',
    icon: 'text-maroon',
    chosen: 'border-maroon bg-blush text-maroon',
  },
};

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SEO_TITLE = 'Calendly Alternative for India (UPI + GST) | Meeticulous';
const SEO_DESC = 'Meeticulous is a Calendly alternative for India: clients pay by UPI or card when they book, and plans bill in rupees.';

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ below.
const SHORT_ANSWER = `Clients pay by UPI? Pick Meeticulous. Only need free scheduling, or clients pay by international card? Pick ${C.name}.`;

const PICK_CAL = [
  "You only need free scheduling",
  "Clients pay by international card or PayPal",
  "You book as a team",
];
const PICK_BAS = [
  "Clients pay by UPI when they book",
  "No payment gateway account to set up",
];

// [label, Calendly value (competitors.js), Meeticulous value (plans.js / host-fees)]
const ROWS = [
  ['Free plan', C.freePlan, `Yes: unlimited services & bookings, ${COMMISSION.free} commission`],
  ['Paid plan from', C.paidFrom, `${inr(PREMIUM_PLAN.monthly)} / month or ${inr(PREMIUM_PLAN.yearly)} / year (${PREMIUM_PLAN.name})`],
  ['Priced per', 'Seat', 'Account, one flat price'],
  ['Billing currency', C.currency, 'INR, GST included'],
  ['Commission on appointments', C.commission, `${COMMISSION.free} on ${FREE_PLAN.name}, ${COMMISSION.premium} on ${PREMIUM_PLAN.name}`],
  ['Taking payments', C.payments, 'UPI and cards through Razorpay, on both plans'],
  ['UPI at booking', C.upi, true],
  ['Fee your client pays', null, `${inr(BOOKING_FEE)}, GST included, per paid booking of ₹300+`],
  ['WhatsApp reminders', C.whatsapp, `Yes on ${PREMIUM_PLAN.name}; first 14 days of bookings on ${FREE_PLAN.name}, then email`],
];

const DIFFERENT = [
  { key: 'upi', title: 'UPI at checkout, on both plans', body: `Your client pays by UPI or card through Razorpay while booking, on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}. Calendly lists ${C.payments}, and UPI isn't one of them.` },
  { key: 'gst', title: 'Clear GST on fees', body: "Meeticulous issues a GST invoice for its own platform fee; you invoice your own service." },
  { key: 'payout', title: 'Paid out to your Indian bank', body: "Meeticulous collects the payment and settles it to your bank account after a one-time KYC. You don't need a payment gateway account of your own." },
  { key: 'whatsapp', title: 'Reminders on WhatsApp', body: `Clients get WhatsApp reminders on ${PREMIUM_PLAN.name}. On ${FREE_PLAN.name} they're included for your first 14 days of bookings, then reminders go by email. Calendly's pricing page doesn't list WhatsApp reminders.` },
];

const BETTER = [
  { title: 'You only need free scheduling', body: `Calendly's free plan (${CAL_FREE}) has no payment step and charges no commission. If you never charge for sessions, it may be all you need. Meeticulous's ${FREE_PLAN.name} plan allows 2 free (₹0) services.` },
  { title: 'Your clients pay by international card', body: "Calendly's paid plans take payment through Stripe or PayPal, which suits clients abroad who already pay that way." },
  { title: 'You book for a team', body: 'Calendly prices per seat and also lists a Teams plan for groups. Meeticulous is built for one host per account and has no multi-staff team accounts.' },
];

const STEPS = [
  { title: 'Sign in with Google', body: 'Create your host account with Google. Google Calendar and Meet work on both plans.' },
  { title: 'Add your services and availability', body: 'Set up each Calendly event type as a service, with its price and your weekly hours. Paid services start at ₹100.' },
  { title: 'Share your link', body: 'Put your Meeticulous link wherever your Calendly link was. Complete a one-time KYC to receive payouts.' },
];

const QUOTES = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh']
  .map((n) => TESTIMONIALS.find((t) => t.name === n))
  .filter(Boolean);

export const FAQ = [
  { q: 'Is Calendly free?', a: `Yes. Calendly has a free plan with ${CAL_FREE}, according to its pricing page (checked ${CHECKED_LABEL}). Taking payments isn't part of it: Calendly lists payments through Stripe or PayPal on paid plans. Meeticulous's ${FREE_PLAN.name} plan is also free, with unlimited services and bookings and UPI payments, and a ${COMMISSION.free} commission on paid bookings.` },
  { q: 'Does Calendly support UPI payments?', a: `No. Calendly's pricing page lists ${C.payments}, and UPI isn't one of the options. Meeticulous takes UPI and cards through Razorpay inside the booking flow on both of its plans, so your client pays when they book.` },
  { q: 'How much does Calendly cost in India?', a: `Calendly's paid plans start at ${C.paidFrom}, and it publishes prices in ${C.currency}, not rupees. There is also a free plan with ${CAL_FREE}. Meeticulous is priced in rupees with GST included: ${FREE_PLAN.name} is ₹0 and ${PREMIUM_PLAN.name} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year.` },
  { q: "What's the cheapest Calendly alternative for India?", a: `Meeticulous starts at ₹0 a month. Its ${FREE_PLAN.name} plan includes unlimited services and bookings plus UPI payments, with a ${COMMISSION.free} commission on paid bookings. ${PREMIUM_PLAN.name} costs ${inr(PREMIUM_PLAN.monthly)} a month and takes ${COMMISSION.premium} Meeticulous platform commission on appointments. On both plans your client pays a flat ${inr(BOOKING_FEE)} Platform Fee, GST included, on paid bookings of ₹300+.` },
  { q: 'Can I move from Calendly to Meeticulous?', a: 'Yes. Sign in with Google, set up each Calendly event type as a service with its price and your weekly availability, then share your new booking link wherever your Calendly link was. Paid services start at ₹100. To receive payments, complete a one-time KYC so payouts reach your Indian bank account.' },
  { q: 'Does Meeticulous send GST invoices?', a: `Meeticulous issues a GST invoice for its own platform fee; you invoice your own service. The ₹10 Platform Fee, GST included, applies to paid appointments of ₹300 or more, and your client gets the invoice for it. Meeticulous does not invoice your session for you. On ${FREE_PLAN.name} you also receive a tax invoice for the commission, so you can claim input credit.` },
  { q: 'Does Meeticulous take a commission?', a: `${FREE_PLAN.name} takes ${COMMISSION.free} per paid appointment and ${PREMIUM_PLAN.name} takes ${COMMISSION.premium} Meeticulous platform commission. On every paid booking the client pays a ${inr(BOOKING_FEE)} Platform Fee (GST included, appointments of ₹300+); the indicative gateway charge (~2%) and statutory TDS 0.1% (plus 0.5% TCS if GST-registered) apply separately. On ${inr(EXAMPLE_PRICE)} on ${PREMIUM_PLAN.name}, indicative payout is ${EXAMPLE_PAYOUT}.` },
  { q: 'Does Calendly send WhatsApp reminders?', a: `Calendly's pricing page doesn't list WhatsApp reminders (checked ${CHECKED_LABEL}). Meeticulous sends WhatsApp reminders on ${PREMIUM_PLAN.name}. On the free ${FREE_PLAN.name} plan they're included for your first 14 days of bookings, then reminders go by email. Booking confirmations go out by email and WhatsApp on both plans.` },
];

/* ─────────────────────────────  PIECES  ────────────────────────────── */

function Cell({ value, side }) {
  if (value === true) return <span className="inline-flex items-center gap-1.5 font-semibold"><Check size={16} className={side.icon} aria-hidden />Yes</span>;
  if (value === false) return <span className="inline-flex items-center gap-1.5 font-semibold"><X size={16} aria-hidden />No</span>;
  if (value == null) return <span>Not listed</span>;
  return <span>{value}</span>;
}

function CalendlyMark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white">
        <img src={favicon(C.domain)} alt="" width="16" height="16" loading="lazy" className="h-4 w-4" />
      </span>
      {C.name}
    </span>
  );
}

function StartFree({ onBrand = false }) {
  return <Link to={ROUTE_START} className={`mt-btn mt-btn--l hover:no-underline ${onBrand ? 'mt-btn--onbrand' : ''}`}>Start free</Link>;
}

/* Hero visual: a scoreboard. Each question sits on the seam, one answer either side. */
function Scoreboard() {
  const facts = [
    ['Billed in', C.currency, 'INR (₹)'],
    ['UPI at booking', C.upi ? 'Yes' : 'No', 'Yes'],
    ['Free plan', CAL_FREE, 'Unlimited bookings'],
    ['Commission on appointments', C.commission, `${COMMISSION.free} or ${COMMISSION.premium}`],
  ];
  const cell = 'flex items-center justify-center px-3 text-center text-base font-semibold leading-snug sm:px-5 sm:text-lg';
  return (
    <figure className="mx-auto w-full max-w-xl">
      <div className="overflow-hidden rounded-3xl bg-white">
        <div className="grid grid-cols-2">
          <p {...SIDES.cal.attrs} className={`${cell} min-h-[72px] ${SIDES.cal.head}`}><CalendlyMark /></p>
          <p className={`${cell} min-h-[72px] bg-white`}>
            <img src={`${DS}/01-logo/wordmark/mt-wordmark-full-color.svg`} alt="Meeticulous" width="150" height="32" className="h-auto w-[118px] sm:w-[150px]" />
          </p>
        </div>
        <dl>
          {facts.map(([label, calValue, mtValue]) => (
            <div key={label} className="relative grid min-h-[84px] grid-cols-2 sm:min-h-[104px]">
              <dt className="absolute inset-x-0 top-0 z-[1] flex -translate-y-1/2 justify-center">
                <span className="whitespace-nowrap rounded-full border-2 border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-ink">{label}</span>
              </dt>
              <dd {...SIDES.cal.attrs} className={`${cell} ${SIDES.cal.head}`}><span className="sr-only">Calendly: </span>{calValue}</dd>
              <dd className={`${cell} bg-white text-maroon`}><span className="sr-only">Meeticulous: </span>{mtValue}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption className="mt-4 text-center text-xs text-blush">From each pricing page, as published. Checked {CHECKED_LABEL}.</figcaption>
    </figure>
  );
}

/* Mechanic: one 30-minute booking, checked out on Calendly and on Meeticulous. */
function StepRow({ side, n, title, state = 'done', children }) {
  const mark = {
    done: <Check size={13} aria-hidden />,
    skip: <Minus size={13} aria-hidden />,
    pay: <span className="text-[11px] font-bold">{n}</span>,
  }[state];
  return (
    <li className={`flex gap-3 border-b-2 py-3 last:border-0 ${side.line}`}>
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${state === 'skip' ? `border-2 border-dashed ${side.line} ${side.body}` : side.head}`}>{mark}</span>
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold ${state === 'skip' ? side.body : side.title}`}>{title}</div>
        {children && <div className={`mt-1 text-[13px] ${side.body}`}>{children}</div>}
      </div>
    </li>
  );
}

function PayTiles({ side, options }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {options.map(([label, on]) => (
        <span key={label} className={`rounded-full border-2 px-3 py-1 text-xs font-semibold ${on ? side.chosen : `${side.line} ${side.body}`}`}>{label}</span>
      ))}
    </div>
  );
}

const CAL_PLANS = [
  { key: 'free', label: 'Calendly free plan' },
  { key: 'standard', label: 'Calendly Standard' },
];

function CheckoutCard({ side, name, above, id, children, outcome }) {
  return (
    <div {...side.attrs} className="flex flex-col">
      <div className="mb-3 flex min-h-[52px] items-center">{above}</div>
      <div id={id} className="flex flex-1 flex-col overflow-hidden rounded-3xl bg-white">
        <div className={`flex min-h-[60px] flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-5 py-3 sm:px-7 ${side.head}`}>
          <span className="text-base font-semibold">{name}</span>
          <span className="text-xs">30-min consultation · Thu, 4:30 PM</span>
        </div>
        <div className="flex-1 px-5 py-3 sm:px-7">{children}</div>
        {outcome}
      </div>
    </div>
  );
}

/* The foot of each checkout: the one result that matters, in big type. */
function Outcome({ side, label, value, children }) {
  return (
    <div className={`h-full px-5 py-5 sm:px-7 sm:py-6 ${side.tint}`}>
      <p className={`text-[13px] font-medium ${side.body}`}>{label}</p>
      <p className={`mt-1 font-display text-[clamp(1.75rem,3.4vw,2.5rem)] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${side.figure}`}>{value}</p>
      <p className={`mt-2.5 text-xs leading-relaxed ${side.body}`}>{children}</p>
    </div>
  );
}

function TwoCheckouts() {
  const [plan, setPlan] = useState('standard'); // deterministic first paint (prerender-safe)
  const { cal, mt } = SIDES;
  // Both panels share one grid cell, so switching never changes the card height.
  const panel = (key) => ({
    className: `[grid-area:1/1] transition-opacity duration-200 motion-reduce:transition-none ${plan === key ? 'opacity-100' : 'invisible opacity-0'}`,
    'aria-hidden': plan !== key,
  });
  return (
    <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-6">
      <CheckoutCard
        side={cal}
        id="cal-checkout"
        name={<CalendlyMark />}
        above={(
          <div role="group" aria-label="Which Calendly plan to show" className="flex w-full gap-1 rounded-full bg-white p-1">
            {CAL_PLANS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={plan === p.key}
                aria-controls="cal-checkout"
                onClick={() => setPlan(p.key)}
                className={`min-h-[44px] flex-1 rounded-full px-3 text-xs font-semibold transition duration-150 active:translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose sm:text-sm ${plan === p.key ? cal.head : `${cal.title} hover:bg-[color:var(--rival-tint)]`}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        outcome={(
          <div className="grid" aria-live="polite">
            <div {...panel('free')}>
              <Outcome side={cal} label="Payment when they book" value="None">Free plan: {CAL_FREE}.</Outcome>
            </div>
            <div {...panel('standard')}>
              <Outcome side={cal} label="UPI when they book" value="Not an option">Paid plans from {C.paidFrom}. Billed in {C.currency}.</Outcome>
            </div>
          </div>
        )}
      >
        <div className="grid" aria-live="polite">
          <div {...panel('free')}>
            <ol>
              <StepRow side={cal} title="Pick a time">Thu, 4:30 PM</StepRow>
              <StepRow side={cal} title="Your details">Name and contact details</StepRow>
              <StepRow side={cal} title="Payment" state="skip">No payment step. Calendly lists payments on paid plans only.</StepRow>
              <StepRow side={cal} title="Booking confirmed">Unpaid. Any fee has to be collected outside Calendly.</StepRow>
            </ol>
          </div>
          <div {...panel('standard')}>
            <ol>
              <StepRow side={cal} title="Pick a time">Thu, 4:30 PM</StepRow>
              <StepRow side={cal} title="Your details">Name and contact details</StepRow>
              <StepRow side={cal} n={3} title="Pay" state="pay">
                <PayTiles side={cal} options={[['Card via Stripe', true], ['PayPal', false]]} />
              </StepRow>
              <StepRow side={cal} title="Booking confirmed" />
            </ol>
          </div>
        </div>
      </CheckoutCard>

      <CheckoutCard
        side={mt}
        name="Meeticulous"
        above={<p className="px-2 text-sm font-semibold text-ink">On {FREE_PLAN.name} or {PREMIUM_PLAN.name}</p>}
        outcome={(
          <Outcome side={{ tint: 'bg-maroon-dark', body: 'text-blush', figure: 'text-white' }} label={`You receive, on ${PREMIUM_PLAN.name}`} value={EXAMPLE_PAYOUT}>
            Of the {inr(EXAMPLE_PRICE)}, after the ~2% gateway charge and TDS 0.1% (plus 0.5% TCS if GST-registered).
          </Outcome>
        )}
      >
        <ol>
          <StepRow side={mt} title="Pick a time">Thu, 4:30 PM</StepRow>
          <StepRow side={mt} title="Your details">Name and contact details</StepRow>
          <StepRow side={mt} n={3} title={`Pay ${inr(EXAMPLE_TOTAL, 2)}`} state="pay">
            <PayTiles side={mt} options={[['UPI', true], ['Card', false]]} />
          </StepRow>
          <StepRow side={mt} title="Payment confirmed">
            <Lines rows={[
              ['Session', inr(EXAMPLE_PRICE, 2)],
              ['Platform Fee (ex-GST)', inr(BOOKING_FEE_TAXABLE, 2)],
              ['GST on Platform Fee (18%, incl.)', inr(BOOKING_FEE_GST, 2)],
            ]} total={['Paid in total', inr(EXAMPLE_TOTAL, 2)]} />
          </StepRow>
        </ol>
      </CheckoutCard>
    </div>
  );
}

/* A small receipt: rows, then a ruled total. */
function Lines({ rows, total }) {
  return (
    <dl className="mt-1.5 space-y-1 rounded-md bg-cream p-3.5 text-xs text-neutral-700">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>
      ))}
      <div className={`flex justify-between gap-3 border-t-2 pt-1.5 font-semibold text-ink ${LINE}`}><dt>{total[0]}</dt><dd className="tabular-nums">{total[1]}</dd></div>
    </dl>
  );
}

function PriceFigure({ value, note }) {
  return (
    <>
      <span className="mt-4 block font-display text-[clamp(2.5rem,6vw,4rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{value}</span>
      <span className="mt-2 block text-xs leading-snug sm:text-[13px]">{note}</span>
    </>
  );
}

/* One table for every width. On a phone each row stacks: the label, then the two
   answers side by side, so nothing hides behind a sideways scroll. The explicit
   roles keep it a table for screen readers once `display` changes. */
function PriceTable() {
  const { cal, mt } = SIDES;
  const row = 'grid grid-cols-2 md:table-row';
  return (
    <div className={`mt-3 overflow-hidden rounded-3xl border-2 bg-white ${LINE}`}>
      <table role="table" className="block w-full border-collapse text-left text-sm md:table">
        <caption className="sr-only">Calendly compared with Meeticulous, checked {CHECKED_LABEL}</caption>
        <thead role="rowgroup" className="block md:table-header-group">
          <tr role="row" className={row}>
            <th role="columnheader" scope="col" className="sr-only md:not-sr-only md:w-[26%] md:p-4"><span className="sr-only">Feature</span></th>
            <th role="columnheader" scope="col" {...cal.attrs} className={`px-4 py-5 align-top font-normal md:w-[37%] md:p-6 ${cal.head}`}>
              <span className="block text-sm font-semibold sm:text-base"><CalendlyMark /></span>
              <PriceFigure value={CAL_PRICE} note={CAL_PRICE_NOTE} />
            </th>
            <th role="columnheader" scope="col" className={`px-4 py-5 align-top font-normal md:p-6 ${mt.head}`}>
              <span className="flex min-h-[24px] items-center text-sm font-semibold sm:text-base">Meeticulous</span>
              <PriceFigure value={inr(PREMIUM_PLAN.monthly)} note={`a month on ${PREMIUM_PLAN.name}, GST included`} />
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          {ROWS.map(([label, calValue, mtValue]) => (
            <tr role="row" key={label} className={`${row} align-top md:border-b-2 md:last:border-0 ${LINE}`}>
              <th role="rowheader" scope="row" className="col-span-2 px-4 pb-1.5 pt-3.5 font-semibold text-ink md:px-6 md:py-5">{label}</th>
              <td role="cell" {...cal.attrs} className={`px-4 py-3 md:px-6 md:py-5 ${cal.tint} ${cal.title}`}><Cell value={calValue} side={cal} /></td>
              <td role="cell" className={`px-4 py-3 font-medium md:px-6 md:py-5 ${mt.tint} ${mt.title}`}><Cell value={mtValue} side={mt} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* What's different: one small product moment per point, built from the facts above. */
const DIFFERENT_LOOK = {
  upi: { card: 'bg-maroon md:col-span-7', title: 'text-white', body: 'text-blush' },
  gst: { card: 'bg-blush md:col-span-5', title: 'text-ink', body: 'text-neutral-700' },
  payout: { card: 'bg-blush md:col-span-5', title: 'text-ink', body: 'text-neutral-700' },
  whatsapp: { card: 'bg-white md:col-span-7', title: 'text-ink', body: 'text-neutral-700' },
};

function DifferentVisual({ kind }) {
  if (kind === 'upi') return <img src={`${DS}/04-illustrations/mt-illo-payment-dark.svg`} alt="" width="240" height="160" loading="lazy" className="-ml-6 h-20 w-auto self-start sm:-ml-11 sm:h-36" />;
  if (kind === 'whatsapp') return <img src={`${DS}/04-illustrations/mt-illo-reminder-light.svg`} alt="" width="240" height="160" loading="lazy" className="-ml-6 h-20 w-auto self-start sm:-ml-11 sm:h-36" />;
  const chip = 'flex items-center gap-2 text-sm font-semibold text-ink';
  if (kind === 'gst') {
    return (
      <div className="w-full rounded-lg bg-white p-4">
        <p className={chip}><Receipt size={18} className="text-maroon" aria-hidden />Platform Fee invoice</p>
        <Lines rows={[['Fee', inr(BOOKING_FEE_TAXABLE, 2)], ['GST (18%)', inr(BOOKING_FEE_GST, 2)]]} total={['Total', inr(BOOKING_FEE, 2)]} />
      </div>
    );
  }
  return (
    <div className="w-full rounded-lg bg-white p-4">
      <p className={chip}><Landmark size={18} className="text-maroon" aria-hidden />Your bank account</p>
      <p className="mt-3 font-display text-4xl font-extrabold leading-none tracking-[-0.03em] tabular-nums text-maroon">{EXAMPLE_PAYOUT}</p>
      <p className="mt-2 text-xs text-muted">From a {inr(EXAMPLE_PRICE)} booking on {PREMIUM_PLAN.name}</p>
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function CalendlyAlternative() {
  const utm = useUtm();
  const canonical = `${SITE_URL}${C.path}`;
  const others = COMPETITOR_LIST.filter((c) => c.key !== 'calendly');

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overflow-x-clip bg-cream text-ink">
      <Seo
        title={SEO_TITLE}
        description={SEO_DESC}
        canonical={canonical}
        image={ogCard('lp-calendly-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: SEO_TITLE, description: SEO_DESC, breadcrumbName: 'Calendly Alternative', faqs: FAQ })}
      />

      {/* ═══════════ 1 · HERO ═══════════ */}
      <section className="relative overflow-hidden bg-maroon px-5 pb-16 pt-9 text-white sm:px-8 lg:pb-24 lg:pt-16">
        {/* Official loop pattern, tone on tone, faded out before it reaches the copy. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-repeat opacity-10 [background-size:150px] [mask-image:radial-gradient(110%_120%_at_100%_0%,black_0%,transparent_60%)]"
          style={{ backgroundImage: `url(${DS}/03-patterns/mt-pattern-loop-rose.svg)` }}
        />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-blush">
              <Link to="/" className="-my-3.5 inline-block py-3.5 text-blush hover:text-white">Home</Link>
              <span aria-hidden className="mx-2">›</span>
              <Link to="/compare" className="-my-3.5 inline-block py-3.5 text-blush hover:text-white">Compare</Link>
              <span aria-hidden className="mx-2">›</span>
              <span aria-current="page" className="text-white">Calendly</span>
            </nav>
            <h1 className="mt-5 font-display text-[clamp(2.7rem,6vw,4.75rem)] font-extrabold leading-[0.98] tracking-[-0.04em] text-white">
              Calendly alternative for India,{' '}
              <span className="whitespace-nowrap font-serif text-[1.08em] font-normal italic tracking-[-0.02em] text-pink">with UPI</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-blush lg:text-[17px]">
              Meeticulous is a Calendly alternative built for India. Clients pay by UPI or card when they book, and plans are billed in rupees. Calendly&rsquo;s free plan has no payment step, and its paid plans collect through Stripe or PayPal, priced in {C.currency}.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <StartFree onBrand />
              <a href="#side-by-side" className="mt-btn mt-btn--l [--_bd:var(--fg-on-brand-2)] hover:no-underline">Compare side by side</a>
            </div>
            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-blush">
              {[`${FREE_PLAN.name} plan is ₹0`, 'Sign in with Google', 'UPI + cards via Razorpay'].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5"><Check size={14} className="text-pink" aria-hidden />{t}</span>
              ))}
            </p>
          </div>
          <Scoreboard />
        </div>
      </section>

      {/* ═══════════ 2 · THE SHORT ANSWER ═══════════ */}
      <section id="short-answer" aria-labelledby="short-answer-title" className={SECTION}>
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr] lg:items-end lg:gap-16">
            <h2 id="short-answer-title" className={H2}>The short answer</h2>
            <p className="text-lg font-medium leading-relaxed text-ink sm:text-xl">{SHORT_ANSWER}</p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2 md:gap-6 lg:mt-14">
            {[[`Pick ${C.name} if…`, PICK_CAL, SIDES.cal], ['Pick Meeticulous if…', PICK_BAS, SIDES.mt]].map(([title, items, side]) => {
              const ours = side === SIDES.mt;
              return (
                <div key={title} {...side.attrs} className={`flex flex-col rounded-3xl p-6 sm:p-9 ${ours ? 'bg-maroon' : side.tint}`}>
                  <h3 className={`font-display text-[clamp(1.6rem,3vw,2.15rem)] font-extrabold leading-tight tracking-[-0.03em] ${ours ? 'text-white' : side.title}`}>{title}</h3>
                  <ul className={`mt-6 text-base font-medium sm:text-lg ${ours ? 'text-white' : side.title}`}>
                    {items.map((t) => (
                      <li key={t} className={`flex items-start gap-3 border-t-2 py-4 ${ours ? 'border-[color:var(--border-on-brand)]' : side.line}`}>
                        <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${ours ? 'bg-pink text-maroon-dark' : side.head}`}><Check size={14} strokeWidth={3} aria-hidden /></span>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════ 3 · SAME BOOKING, TWO CHECKOUTS ═══════════ */}
      <section aria-labelledby="checkouts-title" className={`relative overflow-hidden bg-blush ${SECTION}`}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-repeat opacity-70 [mask-image:radial-gradient(70%_60%_at_100%_0%,black_0%,transparent_75%)]"
          style={{ backgroundImage: `url(${DS}/03-patterns/mt-pattern-slots-on-blush.svg)` }}
        />
        <div className="relative mx-auto max-w-6xl">
          <p className={`${KICKER} text-maroon`}>Same booking, two checkouts</p>
          <h2 id="checkouts-title" className={`mt-3 max-w-3xl ${H2}`}>Can clients pay by UPI on Calendly?</h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-700 lg:text-[17px]">
            No, not with the options Calendly lists. On Calendly Standard your client pays through Stripe or PayPal, and on the free plan there&rsquo;s no payment step. On Meeticulous they pay by UPI or card while booking. Here&rsquo;s one 30-minute booking on each.
          </p>
          <TwoCheckouts />
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <StartFree />
              <p className="text-sm text-neutral-700">Take UPI on the {FREE_PLAN.name} plan, at ₹0 a month.</p>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-muted">Illustration of what a client sees. Calendly steps are based on its pricing page; amounts are an example.</p>
          </div>
        </div>
      </section>

      {/* ═══════════ 4 · SIDE BY SIDE ═══════════ */}
      <section id="side-by-side" aria-labelledby="table-title" className={`scroll-mt-16 ${SECTION}`}>
        <div className="mx-auto max-w-6xl">
          <h2 id="table-title" className={H2}>How much does Calendly cost in India?</h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-700">
            Calendly publishes its prices in {C.currency}. Paid plans start at {C.paidFrom}, and the free plan covers {CAL_FREE}. Here it is line by line against Meeticulous, which bills in rupees.
          </p>
          <p className="mt-8 text-[13px] text-muted">Last checked {CHECKED_LABEL}</p>
          <PriceTable />
          <p className="mt-5 max-w-3xl text-xs leading-relaxed text-muted">
            Checked against {C.name}&rsquo;s pricing page in {CHECKED_LABEL}. Prices as published, in their currency.
            {' '}&ldquo;Not listed&rdquo; means their pricing page doesn&rsquo;t say.{' '}
            <a href={C.source} target="_blank" rel="noopener noreferrer nofollow" className="text-muted underline underline-offset-2">View {C.name}&rsquo;s pricing page</a>.
            {' '}{C.name} is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with {C.name}.
            {' '}Meeticulous&rsquo;s plans are on our <Link to="/pricing" className="text-muted underline underline-offset-2">pricing page</Link>.
          </p>
        </div>
      </section>

      {/* ═══════════ 5 · WHAT'S DIFFERENT ═══════════ */}
      <section aria-labelledby="different-title" className="px-5 pb-11 sm:px-8 sm:pb-16 lg:pb-28">
        <div className="mx-auto max-w-6xl">
          <h2 id="different-title" className={`max-w-3xl ${H2}`}>What&rsquo;s different for hosts in India?</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-12 md:gap-6 lg:mt-14">
            {DIFFERENT.map((d) => {
              const look = DIFFERENT_LOOK[d.key];
              return (
                <li key={d.key} className={`flex flex-col justify-between gap-5 rounded-3xl p-6 sm:gap-8 sm:p-9 ${look.card}`}>
                  <DifferentVisual kind={d.key} />
                  <div>
                    <h3 className={`text-xl font-semibold leading-snug sm:text-2xl ${look.title}`}>{d.title}</h3>
                    <p className={`mt-2 max-w-xl text-[15px] leading-relaxed ${look.body}`}>{d.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-10 border-t-2 border-ink pt-8 lg:mt-14">
            <p className="text-lg font-semibold text-ink">Every fee, in plain numbers</p>
            <dl className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [inr(BOOKING_FEE), 'Clients pay this per paid appointment of ₹300+, GST included'],
                ['~2%', 'Gateway charge, passed through at cost'],
                ['0.1%', 'TDS, deducted on payout (plus 0.5% TCS if GST-registered)'],
                [EXAMPLE_PAYOUT, `What you receive on ${inr(EXAMPLE_PRICE)}, on ${PREMIUM_PLAN.name}`],
              ].map(([figure, text]) => (
                <div key={figure} className="flex flex-col-reverse justify-end gap-2">
                  <dt className="text-sm leading-relaxed text-neutral-700">{text}</dt>
                  <dd className="font-display text-[clamp(2.25rem,4vw,3rem)] font-extrabold leading-none tracking-[-0.035em] tabular-nums text-maroon">{figure}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-7 text-sm text-neutral-700">
              <Link to="/host-fees" className={TEXT_LINK}>See every host fee</Link> or read <Link to="/features/payments" className={TEXT_LINK}>how payments work</Link>.
            </p>
          </div>
        </div>
      </section>

      {/* ═══════════ 6 · WHERE CALENDLY IS THE BETTER CHOICE ═══════════ */}
      <section aria-labelledby="better-title" className={`bg-white ${SECTION}`}>
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 id="better-title" className={H2}>When is Calendly the better choice?</h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-neutral-700 lg:text-[17px]">No tool fits everyone. Calendly is the better pick when:</p>
          </div>
          <ul {...SIDES.cal.attrs} className={`rounded-3xl px-6 py-2 sm:px-9 sm:py-4 ${SIDES.cal.head}`}>
            {BETTER.map((b) => (
              <li key={b.title} className="border-b-2 border-[color:var(--rival-muted)] py-6 last:border-0 sm:py-7">
                <h3 className="text-xl font-semibold leading-snug text-[color:var(--rival-on-ink)]">{b.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[color:var(--rival-line)]">{b.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ═══════════ 7 · SWITCH IN 3 STEPS ═══════════ */}
      <section aria-labelledby="switch-title" className={`overflow-hidden ${SECTION}`}>
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="switch-title" className={`max-w-2xl ${H2}`}>How do you switch from Calendly?</h2>
            <StartFree />
          </div>
          {/* The page's one ee thread: it runs off both edges and the steps hang from it. */}
          <img src={`${DS}/02-ee/mt-ee-thread-maroon.svg`} alt="" width="820" height="101" loading="lazy" className="relative left-1/2 mt-4 h-auto w-screen min-w-[760px] max-w-none -translate-x-1/2 lg:-mt-2" />
          <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-5 rounded-3xl bg-white p-6 md:flex-col md:gap-8 md:p-8">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-maroon font-display text-2xl font-extrabold text-white md:h-[72px] md:w-[72px] md:text-3xl"><span className="sr-only">Step </span>{i + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold leading-snug text-ink">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-neutral-700">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════ 8 · TESTIMONIALS ═══════════ */}
      {QUOTES.length > 0 && (
        <section aria-labelledby="quotes-title" className={`bg-blush ${SECTION}`}>
          <div className="mx-auto max-w-6xl">
            <h2 id="quotes-title" className={`max-w-3xl ${H2}`}>What hosts say about getting paid</h2>
            <div className="mt-10 grid gap-4 md:gap-6 lg:mt-14 lg:grid-cols-[1.25fr_1fr] lg:grid-rows-2">
              {QUOTES.map((t, i) => (
                <figure key={t.name} className={`flex flex-col justify-between gap-7 rounded-3xl p-6 sm:p-9 ${i === 0 ? 'bg-maroon text-white lg:row-span-2' : 'bg-white text-ink'}`}>
                  <blockquote className={i === 0 ? 'font-display text-[clamp(1.6rem,3.4vw,2.6rem)] font-extrabold leading-[1.12] tracking-[-0.03em]' : 'text-lg font-medium leading-relaxed'}>&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="flex items-center gap-3.5">
                    <img src={t.avatar} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 rounded-full object-cover" />
                    <span>
                      <span className="block text-sm font-semibold">{t.name}</span>
                      <span className={`block text-[13px] ${i === 0 ? 'text-blush' : 'text-muted'}`}>{t.role}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════ 9 · FAQ ═══════════ */}
      <PageByline className="" />
      <section id="faq" aria-labelledby="faq-title" className={SECTION}>
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="faq-title" className={H2}>Calendly alternative questions</h2>
            <img src={`${DS}/04-illustrations/mt-illo-availability-light.svg`} alt="" width="240" height="160" loading="lazy" className="-ml-8 mt-8 hidden h-44 w-auto lg:block" />
          </div>
          <div className="space-y-3">
            {FAQ.map((f, i) => (
              <details key={f.q} className="group rounded-xl bg-white" open={i === 0}>
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-4 rounded-xl px-5 py-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose sm:px-7 sm:py-5 [&::-webkit-details-marker]:hidden">
                  <h3 className="flex-1 text-[17px] font-semibold leading-snug text-ink group-hover:text-maroon">{f.q}</h3>
                  <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blush text-maroon transition duration-200 group-open:rotate-45 group-open:bg-maroon group-open:text-white motion-reduce:transition-none"><Plus size={18} /></span>
                </summary>
                <p className="px-5 pb-6 text-[15px] leading-relaxed text-neutral-700 sm:px-7 sm:pr-20">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 10 · RELATED ═══════════ */}
      <section aria-labelledby="related-title" className="bg-white px-5 py-14 sm:px-8 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="related-title" className="font-display text-[clamp(1.6rem,3vw,2.25rem)] font-extrabold leading-tight tracking-[-0.03em] text-maroon">More comparisons</h2>
            <Link to="/compare" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-maroon hover:underline">
              All comparisons <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((c) => (
              <li key={c.key}>
                <Link to={c.path} className="group flex h-full min-h-[64px] items-center gap-3 rounded-lg bg-cream px-4 py-3 text-sm font-semibold leading-snug text-ink transition-colors duration-150 hover:bg-blush hover:text-maroon hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
                    <img src={favicon(c.domain)} alt="" width="18" height="18" loading="lazy" className="h-[18px] w-[18px]" />
                  </span>
                  <span className="flex-1">Meeticulous vs {c.name}</span>
                  <ArrowUpRight size={16} aria-hidden className="shrink-0 text-maroon" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
