// /compare/calendly-alternative — Meeticulous vs Calendly, for hosts in India.
//
// HONESTY: every Calendly claim comes from data/competitors.js (COMPETITORS.calendly,
// checked against calendly.com/pricing). `null` there renders "Not listed", never
// "No". Meeticulous prices/commission come from data/plans.js. The ₹10 GST-inclusive
// booking fee, ~2% gateway pass-through, TDS 0.1% (plus 0.5% TCS if GST-registered) and the ₹978.80-on-₹1,000
// payout are the published /host-fees figures. Quotes are real (data/testimonials.js).
//
// Look: the page wears Calendly's layout and ground (data-look="calendly": off-white,
// navy type, gradient panels; founder request 2026-12-23). Calendly's side of a comparison
// uses data-rival="calendly"; Meeticulous's product always stays maroon + blush, so ours is
// the side that stands out. All drawn here: no Calendly artwork, logo or copy. Global
// Navbar + Footer come from App.jsx. The serif phrase appears once (h1). No scroll animations.
//
// Calendly-style pieces: HeroSwitcher (icon tabs over a white card), FeatureExplorer (list
// beside a gradient panel) and LinkedSteps (cards joined by a bridge).

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, ChevronLeft, ChevronRight, ChevronsLeftRight, CreditCard, Gift, IndianRupee, Landmark, Link2, Minus, Plus, ReceiptIndianRupee, Smartphone, Users, X } from 'lucide-react';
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
const INK = 'text-[color:var(--look-ink)]';
const MUTED = 'text-[color:var(--look-muted)]';
const RULE = 'border-[color:var(--look-line)]';
const PANEL = 'bg-[color:var(--look-panel)]';
// Not `font-sans`: index.css sends h1/h2.font-sans back to the maroon display face.
const HEAD = '[font-family:var(--font-body)] font-medium tracking-[-0.035em]';
const H2 = `${HEAD} text-[clamp(2.1rem,4.6vw,3.5rem)] leading-[1.1] ${INK}`;
// Redesigned sections (docs/compare-calendly-redesign.md) use the brand heading.
const TITLE = 'mb-0 font-display text-[clamp(2.25rem,4.8vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon';
const LEAD = `text-base leading-relaxed lg:text-lg ${MUTED}`;
const KICKER = `text-xs font-semibold uppercase tracking-[0.1em] ${INK}`;
const SECTION = 'px-5 py-14 sm:px-8 sm:py-20 lg:py-28';
const INSET = 'mx-2 rounded-3xl sm:mx-6';
const DS = '/brand/ds';

// "$10 per seat / month (…)" → ["$10", "per seat / month (…)"], for the big price figure.
const [CAL_PRICE, CAL_PRICE_NOTE] = C.paidFrom.split(/\s(.+)/);
const TEXT_LINK = `font-semibold underline underline-offset-4 ${INK}`;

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
    bar: 'bg-[color:var(--rival-accent)]',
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
    bar: 'bg-maroon',
  },
};

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SEO_TITLE = 'Calendly Alternative for India (UPI + GST) | Meeticulous';
const SEO_DESC = 'Meeticulous is a Calendly alternative for India: clients pay by UPI or card when they book, and plans bill in rupees.';

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ below.
const SHORT_ANSWER = `Clients pay by UPI? Pick Meeticulous. Only need free scheduling, or clients pay by international card? Pick ${C.name}.`;

// [icon, reason]
const PICK_CAL = [
  [CalendarDays, 'You only need free scheduling'],
  [CreditCard, 'Clients pay by international card or PayPal'],
  [Users, 'You book as a team'],
];
const PICK_BAS = [
  [Smartphone, 'Clients pay by UPI when they book'],
  [Landmark, 'No payment gateway account to set up'],
  [IndianRupee, 'You want a plan billed in rupees'],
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
  if (typeof value === 'boolean') {
    const Icon = value ? Check : X;
    return (
      <span className="inline-flex items-center gap-2 font-semibold">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${side.head}`}><Icon size={14} strokeWidth={3} aria-hidden /></span>
        {value ? 'Yes' : 'No'}
      </span>
    );
  }
  return <span>{value ?? 'Not listed'}</span>;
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

const BTN = 'inline-flex min-h-[52px] items-center justify-center rounded-md px-6 text-base font-medium transition duration-150 hover:no-underline active:translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

function StartFree({ onBrand = false }) {
  if (onBrand) return <Link to={ROUTE_START} className="mt-btn mt-btn--l mt-btn--onbrand hover:no-underline">Start free</Link>;
  return <Link to={ROUTE_START} className={`${BTN} bg-[color:var(--look-ink)] text-white hover:bg-[color:var(--look-ink-hover)] hover:text-white`}>Start free</Link>;
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

/* Hero visual: a before/after divider. Left, taking UPI by hand around a Calendly link
   (Calendly lists Stripe or PayPal, not UPI); right, the same booking on Meeticulous.
   Drag anywhere, or use the arrow keys on the handle. */
// [label, left %, top %, tilt, look]
const BY_HAND = [
  ['Calendly link', 6, 17, '-rotate-3', 'solid'],
  ['UPI ID on chat', 14, 30, 'rotate-2', 'loose'],
  ['Payment screenshot', 4, 43, '-rotate-2', 'loose'],
  ['Did they pay?', 13, 58, '-rotate-3', 'note'],
  ['Stripe or PayPal', 58, 19, 'rotate-3', 'solid'],
  ['Fee sheet', 73, 32, '-rotate-2', 'solid'],
  ['Bank app check', 56, 45, 'rotate-2', 'loose'],
  ['Follow-ups', 64, 59, '-rotate-2', 'loose'],
];
const NODE_LOOK = {
  solid: 'border-[color:var(--rival-muted)] bg-[color:var(--rival-ink)] text-[color:var(--rival-on-ink)]',
  loose: 'border-dashed border-[color:var(--rival-accent)] bg-[color:var(--rival-ink)] text-[color:var(--rival-on-ink)]',
  note: 'border-marigold bg-marigold text-ink',
};
const ONE_LINK = ['UPI and cards', 'WhatsApp reminders', 'Google Meet link', 'Bank payout'];
const SPLIT_MIN = 0;
const SPLIT_MAX = 100;

function BeforeAfter() {
  const [split, setSplit] = useState(50); // deterministic first paint (prerender-safe)
  const box = useRef(null);
  const move = (value) => setSplit(Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, value)));
  const follow = (e) => {
    const { left, width } = box.current.getBoundingClientRect();
    if (width) move(((e.clientX - left) / width) * 100);
  };
  const onKeyDown = (e) => {
    const next = { ArrowLeft: split - 5, ArrowDown: split - 5, ArrowRight: split + 5, ArrowUp: split + 5, Home: SPLIT_MIN, End: SPLIT_MAX }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    move(next);
  };
  const pill = 'absolute top-4 whitespace-nowrap rounded-full border-2 px-3 py-1.5 text-xs font-semibold sm:top-5 sm:px-4 sm:text-sm';
  const foot = 'absolute bottom-0 border-t-2 py-3.5';
  const figureText = 'font-display text-[clamp(1.6rem,3vw,2rem)] font-extrabold leading-none tracking-[-0.03em] tabular-nums';
  return (
    <figure className="w-full">
      <div
        ref={box}
        className="relative h-[510px] cursor-ew-resize touch-pan-y select-none overflow-hidden rounded-3xl bg-blush sm:h-[448px]"
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); follow(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) follow(e); }}
      >
        {/* After: Meeticulous, underneath and always complete. */}
        <div className="absolute inset-0">
          <p className={`${pill} right-4 border-maroon text-maroon sm:right-5`}>With Meeticulous</p>
          <div className="absolute left-[6%] top-[17%] w-[36%]">
            <p className="text-xs font-semibold text-maroon sm:text-sm">Pick a time</p>
            <ul className="mt-3 space-y-2">
              {['10:00 AM', '11:30 AM', '2:00 PM', '4:30 PM'].map((t) => (
                <li key={t} className={`flex min-h-[44px] items-center justify-between rounded-md px-3 text-xs font-semibold tabular-nums sm:px-4 sm:text-sm ${t === '4:30 PM' ? 'bg-maroon text-white' : 'bg-white text-maroon'}`}>
                  {t}{t === '4:30 PM' && <span className="h-2.5 w-2.5 rounded-full bg-pink" aria-hidden />}
                </li>
              ))}
            </ul>
          </div>
          <div className="absolute right-0 top-[13%] w-1/2 pl-8 sm:top-[15%] pr-3 sm:pl-10 sm:pr-5">
            <div className="rounded-xl bg-white p-3 sm:px-4">
              <p className="flex flex-wrap items-center justify-between gap-1.5 text-sm font-semibold text-ink sm:text-base">One link<span className="mt-badge mt-badge--success"><Check size={12} aria-hidden />Paid</span></p>
              <p className="mt-1 text-xs text-neutral-700 sm:text-sm">{inr(EXAMPLE_PRICE)} session, by UPI</p>
            </div>
            <div aria-hidden className="mx-auto h-4 w-0.5 bg-maroon" />
            <ul className="space-y-1.5">
              {ONE_LINK.map((t) => (
                <li key={t} className="flex min-h-[40px] items-center justify-between gap-2 rounded-md bg-white px-3 text-xs font-semibold leading-tight text-ink sm:px-4 sm:text-sm">
                  {t}
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-maroon text-white"><Check size={12} strokeWidth={3} aria-hidden /></span>
                </li>
              ))}
            </ul>
          </div>
          <div className={`${foot} inset-x-0 border-pink-300 pl-[calc(50%+2rem)] pr-3 sm:pl-[calc(50%+2.5rem)] sm:pr-5`}>
            <p className={`${figureText} text-maroon`}>{EXAMPLE_PAYOUT}</p>
            <p className="mt-1.5 text-xs leading-snug text-neutral-700">to you from {inr(EXAMPLE_PRICE)}, on {PREMIUM_PLAN.name}</p>
          </div>
        </div>

        {/* Before: Calendly's side, on top and clipped at the divider. */}
        <div {...SIDES.cal.attrs} className={`absolute inset-0 ${SIDES.cal.head}`} style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none">
            <g className="stroke-[color:var(--rival-muted)]" strokeWidth="2">
              {['M18 20 C40 12 50 26 70 22', 'M28 33 C50 48 60 20 82 35', 'M20 46 C45 60 55 40 70 48', 'M80 35 C98 45 90 55 78 62'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
            </g>
            <g className="stroke-[color:var(--rival-accent)]" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round">
              {['M16 20 C6 32 40 26 26 33', 'M30 33 C44 40 8 38 20 46', 'M18 46 C2 56 36 52 26 61', 'M32 61 C52 72 58 54 76 62', 'M34 33 C54 40 40 52 66 47'].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />)}
            </g>
          </svg>
          <p className={`${pill} left-4 border-[color:var(--rival-muted)] sm:left-5`}>UPI with Calendly</p>
          <ul>
            {BY_HAND.map(([label, x, y, tilt, look]) => (
              <li key={label} className={`absolute whitespace-nowrap rounded-md border-2 px-2.5 py-2 text-xs font-semibold sm:px-4 sm:py-2.5 sm:text-sm ${tilt} ${NODE_LOOK[look]}`} style={{ left: `${x}%`, top: `${y}%` }}>{label}</li>
            ))}
          </ul>
          <div className={`${foot} inset-x-0 border-[color:var(--rival-muted)] pl-4 pr-[calc(50%+2rem)] sm:pl-5`}>
            <p className={figureText}>No UPI</p>
            <p className="mt-1.5 text-xs leading-snug text-[color:var(--rival-line)]">It lists Stripe or PayPal, on paid plans</p>
          </div>
        </div>

        {/* The line runs edge to edge; the handle stops just inside so it can always be grabbed. */}
        <div aria-hidden className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white" style={{ left: `${split}%` }} />
        <div className="absolute inset-y-0 w-0" style={{ left: `clamp(2rem, ${split}%, calc(100% - 2rem))` }}>
          <div
            role="slider"
            tabIndex={0}
            aria-label="Compare Calendly and Meeticulous"
            aria-valuemin={SPLIT_MIN}
            aria-valuemax={SPLIT_MAX}
            aria-valuenow={Math.round(split)}
            aria-valuetext={`${Math.round(split)}% Calendly, ${100 - Math.round(split)}% Meeticulous`}
            onKeyDown={onKeyDown}
            className={`absolute left-1/2 top-[71%] flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-maroon bg-white text-maroon sm:h-14 sm:w-14 ${FOCUS}`}
          >
            <ChevronsLeftRight size={24} aria-hidden />
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-neutral-700">Drag to compare. Example of collecting UPI yourself around a Calendly link.</figcaption>
    </figure>
  );
}

/* Two answers to one question, Calendly's and ours. */
function Versus({ cal, mt }) {
  return (
    <div className="flex h-full flex-col justify-center gap-3 rounded-3xl bg-blush p-3 sm:p-8">
      {[[SIDES.cal, <CalendlyMark key="c" />, cal], [SIDES.mt, 'Meeticulous', mt]].map(([side, name, [figure, note]]) => {
        const ours = side === SIDES.mt;
        return (
          <div key={ours ? 'mt' : 'cal'} {...side.attrs} className={`rounded-2xl p-5 sm:px-7 sm:py-6 ${ours ? 'bg-maroon text-white' : `bg-white ${side.title}`}`}>
            <p className="text-sm font-semibold">{name}</p>
            <p className="mt-2.5 font-display text-[clamp(1.9rem,4vw,2.9rem)] font-extrabold leading-none tracking-[-0.035em] tabular-nums">{figure}</p>
            <p className={`mt-2.5 text-sm leading-relaxed ${ours ? 'text-blush' : side.body}`}>{note}</p>
          </div>
        );
      })}
    </div>
  );
}

/* Hero switcher: icon tabs joined to one white card. Every card stays in the HTML. */
const HERO_TABS = [
  { key: 'upi', icon: Smartphone, label: 'Payments', title: 'UPI, without the chasing', body: `Clients pay while they book. Calendly's free plan has no payment step, and its paid plans collect through Stripe or PayPal, priced in ${C.currency}.`, link: ['#checkouts', 'See both checkouts'] },
  { key: 'price', icon: IndianRupee, label: 'Pricing', title: 'One flat price, in rupees', body: `${PREMIUM_PLAN.name} is priced per account with GST included. Calendly is priced per seat, in ${C.currency}.`, link: ['#side-by-side', 'See every price'] },
  { key: 'free', icon: Gift, label: 'Free plan', title: 'A free plan that gets you paid', body: `${FREE_PLAN.name} costs ₹0 a month and takes UPI too. Commission applies only to paid bookings.`, link: ['#side-by-side', 'See both free plans'] },
];

function HeroVisual({ kind }) {
  if (kind === 'price') {
    return <Versus cal={[CAL_PRICE, CAL_PRICE_NOTE]} mt={[inr(PREMIUM_PLAN.monthly), `a month on ${PREMIUM_PLAN.name}, GST included`]} />;
  }
  if (kind === 'free') {
    return <Versus cal={['No payments', `Free plan: ${CAL_FREE}`]} mt={['UPI included', `Unlimited services and bookings, ${COMMISSION.free} commission on paid ones`]} />;
  }
  return <BeforeAfter />;
}

function HeroSwitcher() {
  const [at, setAt] = useState(0); // deterministic first paint (prerender-safe)
  const step = (d) => setAt((i) => (i + d + HERO_TABS.length) % HERO_TABS.length);
  const arrow = `mb-4 flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors duration-150 hover:bg-white/20 ${FOCUS}`;
  return (
    <div className="mx-auto mt-10 max-w-5xl lg:mt-12">
      <div className="flex items-center justify-center gap-1">
        <button type="button" aria-label="Previous" onClick={() => step(-1)} className={arrow}><ChevronLeft size={24} aria-hidden /></button>
        <div role="group" aria-label="Why hosts switch" className="flex gap-2">
          {HERO_TABS.map((t, i) => {
            const on = i === at;
            const Icon = t.icon;
            return (
              <button key={t.key} type="button" aria-label={t.label} aria-pressed={on} aria-controls={`hero-${t.key}`} onClick={() => setAt(i)} className={`relative mb-4 flex h-14 w-14 items-center justify-center rounded-lg border-4 transition-colors duration-200 motion-reduce:transition-none ${FOCUS} ${on ? 'border-white bg-pink text-maroon-dark' : 'border-white/40 bg-white/20 text-white hover:bg-white/30'}`}>
                <Icon size={24} aria-hidden />
                {/* The flared neck that joins the open tab to the card. */}
                {on && <svg aria-hidden viewBox="0 0 32 18" className="absolute left-1/2 top-full mt-[3px] h-[18px] w-8 -translate-x-1/2 fill-white"><path d="M10 0h12c0 9 2 15 10 18H0C8 15 10 9 10 0Z" /></svg>}
              </button>
            );
          })}
        </div>
        <button type="button" aria-label="Next" onClick={() => step(1)} className={arrow}><ChevronRight size={24} aria-hidden /></button>
      </div>
      <div className="relative rounded-3xl bg-white p-2 text-left sm:p-8 lg:p-10">
        {HERO_TABS.map((t, i) => {
          const Icon = t.icon;
          const [href, linkText] = t.link;
          return (
            <div key={t.key} id={`hero-${t.key}`} hidden={i !== at}>
              <div className="grid gap-6 sm:gap-8 lg:min-h-[476px] lg:grid-cols-[320px_1fr] lg:gap-12">
                <div className="px-4 pt-6 sm:p-0 lg:self-center">
                  <p className="flex items-center gap-2 text-base font-medium text-ink">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blush text-maroon"><Icon size={16} aria-hidden /></span>{t.label}
                  </p>
                  <h2 className="mb-0 mt-4 font-display text-[clamp(1.75rem,3vw,2.35rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-maroon">{t.title}</h2>
                  <p className="mt-4 text-base leading-relaxed text-neutral-700">{t.body}</p>
                  <a href={href} className="group mt-4 inline-flex min-h-[44px] items-center gap-2 border-b-2 border-maroon text-[15px] font-semibold text-maroon hover:no-underline">{linkText} <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" /></a>
                </div>
                <HeroVisual kind={t.key} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* The short answer: two cards joined by a bridge. Reasons on top, a product moment below. */
function PickCard({ side, title, reasons, children }) {
  return (
    <div {...side.attrs} className="relative flex w-full flex-col overflow-hidden rounded-3xl bg-white">
      <div className="flex-1 p-6 sm:p-8">
        <h3 className={`mb-0 font-display text-[clamp(1.6rem,2.6vw,2rem)] font-extrabold leading-tight tracking-[-0.03em] ${side.pick}`}>{title}</h3>
        <ul className="mt-6">
          {reasons.map(([Icon, text], i) => (
            <li key={text} className={`relative flex items-start gap-3.5 text-base font-medium leading-snug ${side.title} ${i < reasons.length - 1 ? 'pb-5' : ''}`}>
              {i < reasons.length - 1 && <span aria-hidden className={`absolute bottom-0 left-[15px] top-8 border-l-2 ${side.line}`} />}
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${side.head}`}><Icon size={16} aria-hidden /></span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ul>
      </div>
      {children}
    </div>
  );
}

function ShortAnswerCards() {
  const { cal, mt } = SIDES;
  const art = 'flex min-h-[264px] items-center justify-center p-5 sm:p-8';
  const slot = 'flex min-h-[48px] items-center justify-center rounded-md px-3 text-sm font-semibold tabular-nums';
  return (
    <div className="relative mt-10 grid gap-6 md:grid-cols-[1.12fr_1fr] lg:mt-14">
      <PickCard side={{ ...mt, pick: 'text-maroon' }} title="Pick Meeticulous if…" reasons={PICK_BAS}>
        <div className={`${art} [background:var(--look-blossom)]`}>
          <div className="w-full max-w-sm rounded-3xl bg-white/40 p-2">
            <div className="space-y-2 rounded-2xl bg-white p-4 sm:p-5">
              <p className={`${slot} bg-blush text-maroon`}>11:30 AM</p>
              <div className="grid grid-cols-2 gap-2">
                <p className={`${slot} border-2 border-maroon bg-blush text-maroon`}>4:30 PM</p>
                <p className={`${slot} bg-maroon text-white`}>Pay by UPI</p>
              </div>
              <p className={`${slot} bg-blush text-maroon`}>6:00 PM</p>
            </div>
          </div>
        </div>
      </PickCard>
      <div className="relative flex">
        {/* The bridge: down from the first card on a phone, across on wider screens. */}
        <span aria-hidden className="absolute -top-6 left-1/2 h-6 w-4 -translate-x-1/2 bg-white md:-left-6 md:top-12 md:h-4 md:w-6 md:translate-x-0" />
      <PickCard side={{ ...cal, pick: cal.title }} title={`Pick ${C.name} if…`} reasons={PICK_CAL}>
        <div className={`${art} ${cal.tint}`}>
          <dl className="w-full max-w-sm rounded-2xl bg-white px-5 py-2">
            {[['Free plan', CAL_FREE], ['Paid plans take', 'Stripe or PayPal'], ['Priced per', 'Seat']].map(([k, v]) => (
              <div key={k} className={`flex min-h-[52px] flex-wrap items-center justify-between gap-x-3 border-b-2 py-2 text-sm last:border-0 ${cal.line}`}>
                <dt className={cal.body}>{k}</dt><dd className={`font-semibold ${cal.title}`}>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </PickCard>
      </div>
    </div>
  );
}

/* Switch steps: cards joined by a bridge, each with its own small product moment. */
function StepVisual({ n }) {
  const chip = 'flex min-h-[52px] items-center gap-3 rounded-md px-4 text-sm font-semibold';
  if (n === 0) {
    return (
      <div className="w-full space-y-2 rounded-2xl bg-white p-4">
        <p className={`${chip} border-2 ${RULE} ${INK}`}><img src={favicon('google.com')} alt="" width="20" height="20" loading="lazy" className="h-5 w-5" />Continue with Google</p>
        <p className={`${chip} bg-blush text-maroon`}><CalendarDays size={20} aria-hidden />Calendar and Meet</p>
      </div>
    );
  }
  if (n === 1) {
    return (
      <div className="w-full overflow-hidden rounded-2xl bg-white">
        <div aria-hidden className="h-2 bg-maroon" />
        <div className="p-4">
          <p className="text-base font-semibold text-ink">30-min consultation</p>
          <p className="mt-1 text-sm text-neutral-700">One-on-one, weekly hours</p>
          <p className="mt-3 inline-flex rounded-full bg-blush px-3 py-1.5 text-sm font-semibold text-maroon">{inr(EXAMPLE_PRICE)}, by UPI or card</p>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full space-y-2 rounded-2xl bg-white p-4">
      <p className={`${chip} bg-maroon text-white`}><Link2 size={20} aria-hidden />Your booking link</p>
      <p className={`${chip} bg-blush text-maroon`}><Landmark size={20} aria-hidden />Payouts to your bank</p>
    </div>
  );
}

function LinkedSteps() {
  return (
    <ol className="mt-10 grid gap-6 md:grid-cols-3 lg:mt-14">
      {STEPS.map((s, i) => (
        <li key={s.title} className="relative flex flex-col rounded-3xl bg-white">
          {i > 0 && <span aria-hidden className="absolute -top-6 left-1/2 h-6 w-4 -translate-x-1/2 bg-white md:-left-6 md:top-14 md:h-4 md:w-6 md:translate-x-0" />}
          <div className="flex-1 p-6 sm:p-7">
            <p className={`text-sm font-medium ${MUTED}`}>Step {i + 1}</p>
            <h3 className={`mt-2 ${HEAD} text-2xl leading-tight ${INK}`}>{s.title}</h3>
            <p className={`mt-3 text-[15px] leading-relaxed ${MUTED}`}>{s.body}</p>
          </div>
          <div className="flex min-h-[210px] items-center rounded-3xl p-5 [background:var(--look-glow)] sm:p-6"><StepVisual n={i} /></div>
        </li>
      ))}
    </ol>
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
      <p className={`mt-1 font-sans text-[clamp(1.75rem,3.4vw,2.5rem)] font-medium leading-none tracking-[-0.035em] tabular-nums ${side.figure}`}>{value}</p>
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

/* A column's cap: name, then the entry price. */
function ColumnHead({ side, name, value, note, className }) {
  return (
    <th role="columnheader" scope="col" {...side.attrs} className={`rounded-2xl px-4 py-5 text-left align-top font-normal md:rounded-3xl md:p-7 ${className}`}>
      <span className="flex min-h-[24px] items-center text-sm font-semibold sm:text-base">{name}</span>
      <span className="mt-3 block font-display text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{value}</span>
      <span className="mt-2 block text-xs leading-snug sm:text-sm">{note}</span>
    </th>
  );
}

// ROWS in reading order, split under two headings.
const ROW_GROUPS = [
  { title: 'Plans and price', icon: IndianRupee, rows: ROWS.slice(0, 4) },
  { title: 'Payments and reminders', icon: Smartphone, rows: ROWS.slice(4) },
];

/* One open table for every width: a label column and two tinted answer columns.
   On a phone each row stacks, the label over the two named answers, so nothing
   hides behind a sideways scroll. The explicit roles keep it a table for screen
   readers once `display` changes. */
function PriceTable() {
  const { cal, mt } = SIDES;
  const cols = 'grid grid-cols-2 gap-x-2 md:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-x-4';
  const cell = 'rounded-md px-4 py-3 leading-relaxed md:bg-transparent md:px-7 md:py-5';
  const who = 'mb-1 block text-xs font-semibold md:hidden';
  return (
    <div className="relative mt-10 lg:mt-14">
      {/* The answer columns run unbroken behind the rows on wider screens. */}
      <div aria-hidden className={`absolute inset-0 max-md:hidden ${cols}`}>
        <div className="col-start-2 rounded-3xl bg-[color:var(--rival-tint)]" {...cal.attrs} />
        <div className="rounded-3xl bg-blush" />
      </div>
      <table role="table" className="relative block w-full text-left text-sm md:text-[15px]">
        <caption className="sr-only">Calendly compared with Meeticulous, checked {CHECKED_LABEL}</caption>
        <thead role="rowgroup" className="block">
          <tr role="row" className={cols}>
            <th role="columnheader" scope="col" className="sr-only md:not-sr-only"><span className="sr-only">Feature</span></th>
            <ColumnHead side={cal} name={<CalendlyMark />} value={CAL_PRICE} note={CAL_PRICE_NOTE} className={`${cal.tint} ${cal.title}`} />
            <ColumnHead side={mt} name="Meeticulous" value={inr(PREMIUM_PLAN.monthly)} note={`a month on ${PREMIUM_PLAN.name}, GST included`} className={mt.head} />
          </tr>
        </thead>
        {ROW_GROUPS.map(({ title, icon: Icon, rows }) => (
          <tbody role="rowgroup" key={title} className="block md:last:pb-3">
            <tr role="row" className="block border-b-2 border-pink-300">
              <th role="rowheader" scope="rowgroup" className="flex items-center gap-3 pb-4 pt-10 font-display text-xl font-extrabold tracking-[-0.02em] text-maroon md:w-[25%] md:pt-9">
                <Icon size={22} aria-hidden className="shrink-0" />{title}
              </th>
            </tr>
            {rows.map(([label, calValue, mtValue]) => (
              <tr role="row" key={label} className={`${cols} border-b-2 border-pink-300 py-4 last:border-0 md:py-0`}>
                <th role="rowheader" scope="row" className="col-span-2 pb-3 text-base font-semibold text-ink md:col-span-1 md:py-5 md:text-[15px]">{label}</th>
                <td role="cell" {...cal.attrs} className={`${cell} ${cal.tint} ${cal.title}`}><span aria-hidden className={who}>{C.name}</span><Cell value={calValue} side={cal} /></td>
                <td role="cell" className={`${cell} bg-blush font-medium text-ink`}><span aria-hidden className={`${who} text-maroon`}>Meeticulous</span><Cell value={mtValue} side={mt} /></td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function FeatureVisual({ kind }) {
  const card = 'w-full rounded-2xl bg-white p-5 sm:p-7';
  const chip = 'flex items-center gap-2 text-sm font-semibold text-ink';
  if (kind === 'upi') {
    return (
      <div className={card}>
        <p className="text-sm text-neutral-700">Your client pays</p>
        <p className="mt-1 font-sans text-4xl font-medium leading-none tracking-[-0.03em] tabular-nums text-maroon">{inr(EXAMPLE_TOTAL, 2)}</p>
        <ul className="mt-5 space-y-2">
          {[['UPI', true], ['Card', false]].map(([label, on]) => (
            <li key={label} className={`flex min-h-[48px] items-center justify-between rounded-md border-2 px-4 text-sm font-semibold ${on ? 'border-maroon bg-blush text-maroon' : `${LINE} text-ink`}`}>
              {label}
              <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-full ${on ? 'bg-maroon text-white' : `border-2 ${LINE}`}`}>{on && <Check size={12} strokeWidth={3} />}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (kind === 'gst') {
    return (
      <div className={card}>
        <p className={chip}><ReceiptIndianRupee size={20} className="text-maroon" aria-hidden />Platform Fee invoice</p>
        <Lines rows={[['Fee', inr(BOOKING_FEE_TAXABLE, 2)], ['GST (18%)', inr(BOOKING_FEE_GST, 2)]]} total={['Total', inr(BOOKING_FEE, 2)]} />
      </div>
    );
  }
  if (kind === 'payout') {
    return (
      <div className={card}>
        <p className={chip}><Landmark size={20} className="text-maroon" aria-hidden />Your bank account</p>
        <p className="mt-4 font-sans text-5xl font-medium leading-none tracking-[-0.03em] tabular-nums text-maroon">{EXAMPLE_PAYOUT}</p>
        <p className="mt-3 text-[13px] text-neutral-700">From a {inr(EXAMPLE_PRICE)} booking on {PREMIUM_PLAN.name}</p>
      </div>
    );
  }
  return (
    <div className={card}>
      <p className={chip}><Bell size={20} className="text-maroon" aria-hidden />Booking reminder</p>
      <p className="mt-3 rounded-md bg-cream p-4 text-sm leading-relaxed text-ink">Your 30-min consultation is on Thu 18 at 4:30 PM.</p>
      <p className="mt-3 text-[13px] text-neutral-700">Example of a reminder on WhatsApp</p>
    </div>
  );
}

const FEATURE_ICON = { upi: Smartphone, gst: ReceiptIndianRupee, payout: Landmark, whatsapp: Bell };

function FeatureExplorer() {
  const [open, setOpen] = useState(DIFFERENT[0].key); // deterministic first paint (prerender-safe)
  return (
    <ul className="relative mt-8 lg:mt-12 lg:min-h-[580px]">
      {DIFFERENT.map((d) => {
        const on = open === d.key;
        const Icon = FEATURE_ICON[d.key];
        return (
          <li key={d.key} className={`border-t-2 lg:w-[44%] ${RULE}`}>
            <h3 className="mb-0">
              <button type="button" aria-expanded={on} aria-controls={`different-${d.key}`} onClick={() => setOpen(d.key)} className={`flex min-h-[76px] w-full items-center gap-3.5 rounded-md py-5 text-left text-lg font-medium leading-snug transition-colors duration-150 sm:text-xl ${FOCUS} ${on ? INK : `${MUTED} hover:text-[color:var(--look-ink)]`}`}>
                <Icon size={24} aria-hidden className={`shrink-0 ${on ? 'text-maroon' : ''}`} />
                <span className="flex-1">{d.title}</span>
                <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${on ? 'bg-maroon text-white' : `${PANEL} ${INK}`}`}><ArrowRight size={18} className={`transition-transform duration-200 motion-reduce:transition-none ${on ? 'rotate-90 lg:rotate-0' : ''}`} /></span>
              </button>
            </h3>
            <div id={`different-${d.key}`} hidden={!on} className="pb-7">
              <p className={`text-base leading-relaxed ${MUTED}`}>{d.body}</p>
              <div className="mt-6 flex min-h-[340px] items-center justify-center rounded-3xl p-5 [background:var(--look-panel-sky)] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:w-1/2 lg:p-10">
                <div className="w-full max-w-sm rounded-3xl bg-white/30 p-2"><FeatureVisual kind={d.key} /></div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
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
    <div data-look="calendly" className="overflow-x-clip bg-[color:var(--look-page)] text-ink">
      <Seo
        title={SEO_TITLE}
        description={SEO_DESC}
        canonical={canonical}
        image={ogCard('lp-calendly-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: SEO_TITLE, description: SEO_DESC, breadcrumbName: 'Calendly Alternative', faqs: FAQ })}
      />

      {/* ═══════════ 1 · HERO ═══════════ */}
      <section className={`relative overflow-hidden px-2 pt-7 text-center text-white [background:var(--look-dusk)] sm:px-8 lg:pt-10 ${INSET}`}>
        {/* Official loop pattern, tone on tone, faded out before it reaches the copy. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-repeat opacity-10 [background-size:150px] [mask-image:radial-gradient(60%_70%_at_50%_40%,transparent_55%,black_100%)]"
          style={{ backgroundImage: `url(${DS}/03-patterns/mt-pattern-loop-rose.svg)` }}
        />
        <div className="relative">
          <nav aria-label="Breadcrumb" className="text-xs text-blush">
            <Link to="/" className="-my-3.5 inline-block py-3.5 text-blush hover:text-white">Home</Link>
            <span aria-hidden className="mx-2">›</span>
            <Link to="/compare" className="-my-3.5 inline-block py-3.5 text-blush hover:text-white">Compare</Link>
            <span aria-hidden className="mx-2">›</span>
            <span aria-current="page" className="text-white">Calendly</span>
          </nav>
          <h1 className="mx-auto mb-0 mt-8 max-w-[720px] px-2 font-display text-[clamp(2.6rem,6.2vw,4.75rem)] font-extrabold leading-[1.02] tracking-[-0.04em] text-white lg:mt-12">
            Calendly alternative for India,{' '}
            <span className="whitespace-nowrap font-serif text-[1.08em] font-normal italic tracking-[-0.02em]">with UPI</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[600px] px-3 text-base leading-relaxed text-white [text-wrap:balance] lg:text-lg lg:leading-relaxed">
            Meeticulous is a Calendly alternative built for India. Clients pay by UPI or card when they book, and plans are billed in rupees.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <StartFree onBrand />
            <a href="#side-by-side" className="mt-btn mt-btn--l [--_bd:var(--fg-on-brand-2)] hover:no-underline">Compare side by side</a>
          </div>
          <p className="mt-5 text-[13px] font-medium text-white">{FREE_PLAN.name} plan is ₹0 • Sign in with Google</p>
          <HeroSwitcher />
        </div>
        {/* The page's one ee thread, at its drawn size; the plain lines carry it to both edges. */}
        <div aria-hidden className="relative h-24 sm:h-36">
          <div className="absolute left-1/2 top-1/2 w-[600px] -translate-x-1/2 -translate-y-1/2 sm:w-[820px]">
            <svg viewBox="0 3 100 101" preserveAspectRatio="none" className="absolute right-[97%] top-0 h-full w-screen stroke-white"><path d="M0 63H100" strokeWidth="19" /></svg>
            <img src={`${DS}/02-ee/mt-ee-thread-white.svg`} alt="" width="820" height="101" className="relative block h-auto w-full max-w-none" />
            <svg viewBox="0 3 100 101" preserveAspectRatio="none" className="absolute left-[97%] top-0 h-full w-screen stroke-white"><path d="M0 63H100" strokeWidth="19" /></svg>
          </div>
        </div>
      </section>

      {/* ═══════════ 2 · THE SHORT ANSWER ═══════════ */}
      <section id="short-answer" aria-labelledby="short-answer-title" className={`my-6 scroll-mt-20 bg-blush px-3 py-14 sm:px-8 sm:py-20 lg:my-12 lg:py-24 ${INSET}`}>
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-[640px] px-2 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-maroon">Meeticulous or {C.name}?</p>
            <h2 id="short-answer-title" className={`mt-4 ${TITLE}`}>The short answer</h2>
            <p className="mt-5 text-base leading-relaxed text-neutral-700 [text-wrap:balance] lg:text-lg lg:leading-relaxed">{SHORT_ANSWER}</p>
          </div>
          <ShortAnswerCards />
        </div>
      </section>

      {/* ═══════════ 3 · SAME BOOKING, TWO CHECKOUTS ═══════════ */}
      <section id="checkouts" aria-labelledby="checkouts-title" className={`scroll-mt-20 px-3 py-14 sm:px-8 sm:py-20 lg:py-24 ${PANEL} ${INSET}`}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <p className={KICKER}>Same booking, two checkouts</p>
            <h2 id="checkouts-title" className={`mt-4 ${H2}`}>Can clients pay by UPI on Calendly?</h2>
            <p className={`mt-5 ${LEAD}`}>
              No, not with the options Calendly lists. On Calendly Standard your client pays through Stripe or PayPal, and on the free plan there&rsquo;s no payment step. On Meeticulous they pay by UPI or card while booking. Here&rsquo;s one 30-minute booking on each.
            </p>
          </div>
          <TwoCheckouts />
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <StartFree />
              <p className={`text-sm ${MUTED}`}>Take UPI on the {FREE_PLAN.name} plan, at ₹0 a month.</p>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[color:var(--look-muted)]">Illustration of what a client sees. Calendly steps are based on its pricing page; amounts are an example.</p>
          </div>
        </div>
      </section>

      {/* ═══════════ 4 · WHAT'S DIFFERENT ═══════════ */}
      <section aria-labelledby="different-title" className={SECTION}>
        <div className="mx-auto max-w-6xl">
          <h2 id="different-title" className={`max-w-3xl ${H2}`}>What&rsquo;s different for hosts in India?</h2>
          <FeatureExplorer />
          <div className={`mt-10 rounded-3xl p-6 sm:p-10 lg:mt-16 ${PANEL}`}>
            <p className={`text-xl font-medium ${INK}`}>Every fee, in plain numbers</p>
            <dl className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [inr(BOOKING_FEE), 'Clients pay this per paid appointment of ₹300+, GST included'],
                ['~2%', 'Gateway charge, passed through at cost'],
                ['0.1%', 'TDS, deducted on payout (plus 0.5% TCS if GST-registered)'],
                [EXAMPLE_PAYOUT, `What you receive on ${inr(EXAMPLE_PRICE)}, on ${PREMIUM_PLAN.name}`],
              ].map(([figure, text]) => (
                <div key={figure} className="flex flex-col-reverse justify-end gap-2">
                  <dt className={`text-sm leading-relaxed ${MUTED}`}>{text}</dt>
                  <dd className="font-sans text-[clamp(2.1rem,3.6vw,2.75rem)] font-medium leading-none tracking-[-0.035em] tabular-nums text-maroon">{figure}</dd>
                </div>
              ))}
            </dl>
            <p className={`mt-7 text-sm ${MUTED}`}>
              <Link to="/host-fees" className={TEXT_LINK}>See every host fee</Link> or read <Link to="/features/payments" className={TEXT_LINK}>how payments work</Link>.
            </p>
          </div>
        </div>
      </section>

      {/* ═══════════ 5 · SIDE BY SIDE ═══════════ */}
      <section id="side-by-side" aria-labelledby="table-title" className={`scroll-mt-16 ${SECTION}`}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 id="table-title" className={TITLE}>How much does Calendly cost in India?</h2>
            <p className="mt-5 text-base leading-relaxed text-neutral-700 lg:text-lg lg:leading-relaxed">
              Calendly publishes its prices in {C.currency}. Paid plans start at {C.paidFrom}, and the free plan covers {CAL_FREE}. Here it is line by line against Meeticulous, which bills in rupees.
            </p>
            <p className="mt-5 inline-block rounded-full bg-blush px-4 py-2 text-[13px] font-medium text-maroon">Last checked {CHECKED_LABEL}</p>
          </div>
          <PriceTable />
          <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-relaxed text-muted">
            Checked against {C.name}&rsquo;s pricing page in {CHECKED_LABEL}. Prices as published, in their currency.
            {' '}&ldquo;Not listed&rdquo; means their pricing page doesn&rsquo;t say.{' '}
            <a href={C.source} target="_blank" rel="noopener noreferrer nofollow" className="text-muted underline underline-offset-2">View {C.name}&rsquo;s pricing page</a>.
            {' '}{C.name} is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with {C.name}.
            {' '}Meeticulous&rsquo;s plans are on our <Link to="/pricing" className="text-muted underline underline-offset-2">pricing page</Link>.
          </p>
        </div>
      </section>

      {/* ═══════════ 6 · WHERE CALENDLY IS THE BETTER CHOICE ═══════════ */}
      <section aria-labelledby="better-title" className="px-5 pb-14 sm:px-8 sm:pb-20 lg:pb-28">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="better-title" className={H2}>When is Calendly the better choice?</h2>
            <p className={`mt-5 ${LEAD}`}>No tool fits everyone. Calendly is the better pick when:</p>
          </div>
          {/* Laid out like a row of Calendly event types. */}
          <ul {...SIDES.cal.attrs} className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6 lg:mt-14">
            {BETTER.map((b) => (
              <li key={b.title} className={`overflow-hidden rounded-xl border-2 bg-white ${SIDES.cal.line}`}>
                <div aria-hidden className={`h-2 ${SIDES.cal.bar}`} />
                <div className="p-5 sm:p-7">
                  <h3 className={`text-xl font-semibold leading-snug ${SIDES.cal.title}`}>{b.title}</h3>
                  <p className={`mt-3 text-[15px] leading-relaxed ${SIDES.cal.body}`}>{b.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ═══════════ 7 · SWITCH IN 3 STEPS ═══════════ */}
      <section aria-labelledby="switch-title" className={`px-3 py-14 sm:px-8 sm:py-20 lg:py-24 ${PANEL} ${INSET}`}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="switch-title" className={H2}>How do you switch from Calendly?</h2>
            <div className="mt-8"><StartFree /></div>
          </div>
          <LinkedSteps />
        </div>
      </section>

      {/* ═══════════ 8 · TESTIMONIALS ═══════════ */}
      {QUOTES.length > 0 && (
        <section aria-labelledby="quotes-title" className="mt-14 px-5 py-14 [background:var(--look-dawn)] sm:mt-20 sm:px-8 sm:py-20 lg:mt-28 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 id="quotes-title" className={`mx-auto max-w-3xl text-center ${HEAD} text-[clamp(2.1rem,4.6vw,3.5rem)] leading-[1.1] text-white`}>What hosts say about getting paid</h2>
            <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-6 lg:mt-14">
              {QUOTES.map((t) => (
                <figure key={t.name} className="flex flex-col justify-between gap-8 rounded-3xl bg-white p-6 sm:p-8">
                  <blockquote className={`text-lg font-medium leading-relaxed ${INK}`}>&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="flex items-center gap-3.5">
                    <img src={t.avatar} alt="" width="48" height="48" loading="lazy" className="h-12 w-12 rounded-full object-cover" />
                    <span>
                      <span className={`block text-sm font-semibold ${INK}`}>{t.name}</span>
                      <span className={`block text-[13px] ${MUTED}`}>{t.role}</span>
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
          </div>
          <div>
            {FAQ.map((f, i) => (
              <details key={f.q} className={`group border-t-2 last:border-b-2 ${RULE}`} open={i === 0}>
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-4 rounded-md py-5 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose [&::-webkit-details-marker]:hidden">
                  <h3 className="mb-0 flex-1 text-lg font-medium leading-snug text-[color:var(--look-ink)]">{f.q}</h3>
                  <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--look-panel)] text-[color:var(--look-ink)] transition duration-200 group-open:rotate-45 group-open:bg-[color:var(--look-ink)] group-open:text-white motion-reduce:transition-none"><Plus size={18} /></span>
                </summary>
                <p className="pb-6 text-base leading-relaxed text-[color:var(--look-muted)] sm:pr-16">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 10 · RELATED ═══════════ */}
      <section aria-labelledby="related-title" className={`mb-6 px-5 py-14 sm:px-8 lg:py-20 ${PANEL} ${INSET}`}>
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="related-title" className={`${HEAD} text-[clamp(1.6rem,3vw,2.25rem)] leading-tight ${INK}`}>More comparisons</h2>
            <Link to="/compare" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[color:var(--look-ink)] hover:underline">
              All comparisons <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((c) => (
              <li key={c.key}>
                <Link to={c.path} className="group flex h-full min-h-[64px] items-center gap-3 rounded-lg bg-white px-4 py-3 text-sm font-semibold leading-snug text-ink transition-colors duration-150 hover:bg-blush hover:text-maroon hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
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
