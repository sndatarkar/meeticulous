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
// App.jsx. No images except competitor favicons, no scroll animations.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, X, Minus, Plus, Receipt, Landmark, MessageCircle, IndianRupee } from 'lucide-react';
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
const H2 = 'font-display text-[clamp(1.85rem,4vw,2.75rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-maroon';
const KICKER = 'text-[11px] font-semibold uppercase tracking-[0.14em]';
const SECTION = 'px-5 py-14 sm:px-8 lg:py-24';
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
  { icon: IndianRupee, title: 'UPI at checkout, on both plans', body: `Your client pays by UPI or card through Razorpay while booking, on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}. Calendly lists ${C.payments}, and UPI isn't one of them.` },
  { icon: Receipt, title: 'Clear GST on fees', body: "Meeticulous issues a GST invoice for its own platform fee; you invoice your own service." },
  { icon: Landmark, title: 'Paid out to your Indian bank', body: "Meeticulous collects the payment and settles it to your bank account after a one-time KYC. You don't need a payment gateway account of your own." },
  { icon: MessageCircle, title: 'Reminders on WhatsApp', body: `Clients get WhatsApp reminders on ${PREMIUM_PLAN.name}. On ${FREE_PLAN.name} they're included for your first 14 days of bookings, then reminders go by email. Calendly's pricing page doesn't list WhatsApp reminders.` },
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

function StartFree() {
  return <Link to={ROUTE_START} className="mt-btn mt-btn--l hover:no-underline">Start free</Link>;
}

/* Hero visual: the four facts that decide it, one coloured column per product. */
function HeroFacts() {
  const facts = [
    ['Billed in', C.currency, 'INR (₹)'],
    ['UPI at booking', C.upi ? 'Yes' : 'No', 'Yes'],
    ['Free plan', CAL_FREE, 'Unlimited bookings'],
    ['Commission on appointments', C.commission, `${COMMISSION.free} or ${COMMISSION.premium}`],
  ];
  const columns = [[SIDES.cal, <CalendlyMark key="cal" />, 1], [SIDES.mt, 'Meeticulous', 2]];
  return (
    <figure className="mx-auto w-full max-w-lg">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {columns.map(([side, name, col]) => (
          <div key={col} {...side.attrs} className={`flex flex-col overflow-hidden rounded-xl ${side.tint}`}>
            <p className={`flex min-h-[52px] items-center px-4 text-sm font-semibold sm:px-5 sm:text-base ${side.head}`}>{name}</p>
            <dl className="grid flex-1 grid-rows-4 px-4 sm:px-5">
              {facts.map((f) => (
                <div key={f[0]} className={`border-b-2 py-3.5 last:border-0 ${side.line}`}>
                  <dt className={`text-xs ${side.body}`}>{f[0]}</dt>
                  <dd className={`mt-0.5 text-[15px] font-semibold leading-snug sm:text-base ${side.title}`}>{f[col]}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-xs text-muted">From each pricing page, as published. Checked {CHECKED_LABEL}.</figcaption>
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

function CheckoutCard({ side, name, above, id, children }) {
  return (
    <div {...side.attrs}>
      <div className="mb-3 flex min-h-[52px] items-center">{above}</div>
      <div id={id} className={`overflow-hidden rounded-xl border-2 bg-white ${side.line}`}>
        <div className={`flex min-h-[52px] flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-5 py-2.5 ${side.head}`}>
          <span className="text-base font-semibold">{name}</span>
          <span className="text-xs">30-min consultation · Thu, 4:30 PM</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function TwoCheckouts() {
  const [plan, setPlan] = useState('standard'); // deterministic first paint (prerender-safe)
  const { cal, mt } = SIDES;
  const note = (side) => `border-t-2 pb-2 pt-3 text-xs leading-relaxed ${side.line} ${side.body}`;
  return (
    <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-6 lg:mt-10">
      <CheckoutCard
        side={cal}
        id="cal-checkout"
        name={<CalendlyMark />}
        above={(
          <div role="group" aria-label="Which Calendly plan to show" className={`flex w-full gap-1 rounded-full border-2 bg-white p-0.5 ${cal.line}`}>
            {CAL_PLANS.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={plan === p.key}
                aria-controls="cal-checkout"
                onClick={() => setPlan(p.key)}
                className={`min-h-[44px] flex-1 rounded-full px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose sm:text-sm ${plan === p.key ? cal.head : `${cal.title} hover:bg-[color:var(--rival-tint)]`}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      >
        {/* Both panels share one grid cell, so switching never changes the card height. */}
        <div className="grid px-5 py-2" aria-live="polite">
          <div className={`[grid-area:1/1] ${plan === 'free' ? '' : 'invisible'}`} aria-hidden={plan !== 'free'}>
            <ol>
              <StepRow side={cal} title="Pick a time">Thu, 4:30 PM</StepRow>
              <StepRow side={cal} title="Your details">Name and contact details</StepRow>
              <StepRow side={cal} title="Payment" state="skip">No payment step. Calendly lists payments on paid plans only.</StepRow>
              <StepRow side={cal} title="Booking confirmed">Unpaid. Any fee has to be collected outside Calendly.</StepRow>
            </ol>
            <p className={note(cal)}>Free plan: {CAL_FREE}.</p>
          </div>
          <div className={`[grid-area:1/1] ${plan === 'standard' ? '' : 'invisible'}`} aria-hidden={plan !== 'standard'}>
            <ol>
              <StepRow side={cal} title="Pick a time">Thu, 4:30 PM</StepRow>
              <StepRow side={cal} title="Your details">Name and contact details</StepRow>
              <StepRow side={cal} n={3} title="Pay" state="pay">
                <PayTiles side={cal} options={[['Card via Stripe', true], ['PayPal', false]]} />
                <div className="mt-2 text-xs">UPI: not an option</div>
              </StepRow>
              <StepRow side={cal} title="Booking confirmed" />
            </ol>
            <p className={note(cal)}>Paid plans from {C.paidFrom}. Billed in {C.currency}.</p>
          </div>
        </div>
      </CheckoutCard>

      <CheckoutCard
        side={mt}
        name="Meeticulous"
        above={<p className="text-sm font-semibold text-ink">On {FREE_PLAN.name} or {PREMIUM_PLAN.name}</p>}
      >
        <div className="px-5 py-2">
          <ol>
            <StepRow side={mt} title="Pick a time">Thu, 4:30 PM</StepRow>
            <StepRow side={mt} title="Your details">Name and contact details</StepRow>
            <StepRow side={mt} n={3} title={`Pay ${inr(EXAMPLE_TOTAL, 2)}`} state="pay">
              <PayTiles side={mt} options={[['UPI', true], ['Card', false]]} />
              <div className="mt-2 text-xs">{inr(EXAMPLE_PRICE)} session + {inr(BOOKING_FEE, 2)} Platform Fee, GST included</div>
            </StepRow>
            <StepRow side={mt} title="Payment confirmed">
              <div className="mt-1 rounded-md bg-cream p-3 text-xs">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-ink"><Receipt size={14} aria-hidden /> Payment summary</div>
                <div className="flex justify-between gap-3"><span>Session</span><span className="tabular-nums">{inr(EXAMPLE_PRICE, 2)}</span></div>
                <div className="flex justify-between gap-3"><span>Platform Fee (ex-GST)</span><span className="tabular-nums">{inr(BOOKING_FEE_TAXABLE, 2)}</span></div>
                <div className="flex justify-between gap-3"><span>GST on Platform Fee (18%, incl.)</span><span className="tabular-nums">{inr(BOOKING_FEE_GST, 2)}</span></div>
                <div className={`mt-1 flex justify-between gap-3 border-t-2 pt-1 font-semibold text-ink ${LINE}`}><span>Paid in total</span><span className="tabular-nums">{inr(EXAMPLE_TOTAL, 2)}</span></div>
              </div>
            </StepRow>
          </ol>
          <p className={note(mt)}>
            On {PREMIUM_PLAN.name} you receive {EXAMPLE_PAYOUT} of the {inr(EXAMPLE_PRICE)}, after the ~2% gateway charge and TDS 0.1% (plus 0.5% TCS if GST-registered).
          </p>
        </div>
      </CheckoutCard>
    </div>
  );
}

/* One table for every width. On a phone each row stacks: the label, then the two
   answers side by side, so nothing hides behind a sideways scroll. The explicit
   roles keep it a table for screen readers once `display` changes. */
function PriceTable() {
  const { cal, mt } = SIDES;
  const row = 'grid grid-cols-2 md:table-row';
  return (
    <div className={`mt-3 overflow-hidden rounded-xl border-2 bg-white ${LINE}`}>
      <table role="table" className="block w-full border-collapse text-left text-sm md:table">
        <caption className="sr-only">Calendly compared with Meeticulous, checked {CHECKED_LABEL}</caption>
        <thead role="rowgroup" className="block md:table-header-group">
          <tr role="row" className={row}>
            <th role="columnheader" scope="col" className="sr-only md:not-sr-only md:w-[26%] md:p-4"><span className="sr-only">Feature</span></th>
            <th role="columnheader" scope="col" {...cal.attrs} className={`px-4 py-3.5 text-base font-semibold md:w-[37%] ${cal.head}`}><CalendlyMark /></th>
            <th role="columnheader" scope="col" className={`px-4 py-3.5 text-base font-semibold ${mt.head}`}>Meeticulous</th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="block md:table-row-group">
          {ROWS.map(([label, calValue, mtValue]) => (
            <tr role="row" key={label} className={`${row} align-top md:border-b-2 md:last:border-0 ${LINE}`}>
              <th role="rowheader" scope="row" className="col-span-2 px-4 pb-1.5 pt-3.5 font-semibold text-ink md:p-4">{label}</th>
              <td role="cell" {...cal.attrs} className={`px-4 py-3 md:p-4 ${cal.tint} ${cal.title}`}><Cell value={calValue} side={cal} /></td>
              <td role="cell" className={`px-4 py-3 md:p-4 ${mt.tint} ${mt.title}`}><Cell value={mtValue} side={mt} /></td>
            </tr>
          ))}
        </tbody>
      </table>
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
      <section className="px-5 pb-14 pt-8 sm:px-8 lg:pb-20 lg:pt-14">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-muted">
              <Link to="/" className="text-muted hover:text-maroon">Home</Link>
              <span aria-hidden className="mx-2">›</span>
              <Link to="/compare" className="text-muted hover:text-maroon">Compare</Link>
              <span aria-hidden className="mx-2">›</span>
              <span aria-current="page" className="text-ink">Calendly</span>
            </nav>
            <h1 className="mt-4 font-display text-[clamp(2.35rem,5vw,3.75rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-maroon">
              Calendly alternative for India, with UPI
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-700 lg:text-[17px]">
              Meeticulous is a Calendly alternative built for India. Clients pay by UPI or card when they book, and plans are billed in rupees. Calendly&rsquo;s free plan has no payment step, and its paid plans collect through Stripe or PayPal, priced in {C.currency}.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <StartFree />
              <a href="#side-by-side" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">Compare side by side</a>
            </div>
            <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-neutral-700">
              {[`${FREE_PLAN.name} plan is ₹0`, 'Sign in with Google', 'UPI + cards via Razorpay'].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5"><Check size={14} className="text-maroon" aria-hidden />{t}</span>
              ))}
            </p>
          </div>
          <HeroFacts />
        </div>
      </section>

      {/* ═══════════ 2 · THE SHORT ANSWER ═══════════ */}
      <section id="short-answer" aria-labelledby="short-answer-title" className={`bg-white ${SECTION}`}>
        <div className="mx-auto max-w-5xl">
          <h2 id="short-answer-title" className={H2}>The short answer</h2>
          <p className="mt-4 max-w-3xl text-lg font-semibold leading-snug text-ink sm:text-xl">{SHORT_ANSWER}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2 md:gap-6">
            {[[`Pick ${C.name} if…`, PICK_CAL, SIDES.cal], ['Pick Meeticulous if…', PICK_BAS, SIDES.mt]].map(([title, items, side]) => (
              <div key={title} {...side.attrs} className={`rounded-xl p-6 sm:p-8 ${side.tint}`}>
                <h3 className={`text-lg font-semibold ${side.title}`}>{title}</h3>
                <ul className={`mt-4 space-y-2.5 text-[15px] ${side.title}`}>
                  {items.map((t) => (
                    <li key={t} className="flex gap-2.5"><Check size={18} className={`mt-0.5 shrink-0 ${side.icon}`} aria-hidden />{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 3 · SAME BOOKING, TWO CHECKOUTS ═══════════ */}
      <section aria-labelledby="checkouts-title" className={SECTION}>
        <div className="mx-auto max-w-5xl">
          <p className={`${KICKER} text-muted`}>Same booking, two checkouts</p>
          <h2 id="checkouts-title" className={`mt-3 ${H2}`}>Can clients pay by UPI on Calendly?</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-700">
            No, not with the options Calendly lists. On Calendly Standard your client pays through Stripe or PayPal, and on the free plan there&rsquo;s no payment step. On Meeticulous they pay by UPI or card while booking. Here&rsquo;s one 30-minute booking on each.
          </p>
          <TwoCheckouts />
          <p className="mt-5 text-xs text-muted">Illustration of what a client sees. Calendly steps are based on its pricing page; amounts are an example.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <StartFree />
            <p className="text-sm text-neutral-700">Take UPI on the {FREE_PLAN.name} plan, at ₹0 a month.</p>
          </div>
        </div>
      </section>

      {/* ═══════════ 4 · SIDE BY SIDE ═══════════ */}
      <section id="side-by-side" aria-labelledby="table-title" className={`scroll-mt-20 bg-white ${SECTION}`}>
        <div className="mx-auto max-w-5xl">
          <h2 id="table-title" className={H2}>How much does Calendly cost in India?</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-700">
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
      <section aria-labelledby="different-title" className={SECTION}>
        <div className="mx-auto max-w-5xl">
          <h2 id="different-title" className={H2}>What&rsquo;s different for hosts in India?</h2>
          <ul className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2 lg:mt-10 lg:gap-y-10">
            {DIFFERENT.map((d) => (
              <li key={d.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush text-maroon"><d.icon size={20} aria-hidden /></span>
                <div>
                  <h3 className="text-lg font-semibold leading-snug text-ink">{d.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-700">{d.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className={`mt-10 max-w-3xl border-t-2 pt-6 text-sm leading-relaxed text-neutral-700 ${LINE}`}>
            <span className="font-semibold text-ink">Every fee, in plain numbers:</span> clients pay {inr(BOOKING_FEE)} per paid appointment of ₹300+, GST included, the gateway charge (about 2%) is passed through at cost, and TDS 0.1% (plus 0.5% TCS if GST-registered) is deducted on payout. On {inr(EXAMPLE_PRICE)} on {PREMIUM_PLAN.name} you receive {EXAMPLE_PAYOUT}.
            {' '}<Link to="/host-fees" className={TEXT_LINK}>See every host fee</Link> or read <Link to="/features/payments" className={TEXT_LINK}>how payments work</Link>.
          </p>
        </div>
      </section>

      {/* ═══════════ 6 · WHERE CALENDLY IS THE BETTER CHOICE ═══════════ */}
      <section aria-labelledby="better-title" className={`bg-white ${SECTION}`}>
        <div className="mx-auto max-w-5xl">
          <h2 id="better-title" className={H2}>When is Calendly the better choice?</h2>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-700">No tool fits everyone. Calendly is the better pick when:</p>
          <div {...SIDES.cal.attrs} className={`mt-8 grid rounded-xl px-6 md:grid-cols-3 md:gap-8 md:p-8 ${SIDES.cal.tint}`}>
            {BETTER.map((b) => (
              <div key={b.title} className={`border-b-2 py-5 last:border-0 md:border-0 md:py-0 ${SIDES.cal.line}`}>
                <h3 className={`text-lg font-semibold leading-snug ${SIDES.cal.title}`}>{b.title}</h3>
                <p className={`mt-2 text-[15px] leading-relaxed ${SIDES.cal.body}`}>{b.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 7 · SWITCH IN 3 STEPS ═══════════ */}
      <section aria-labelledby="switch-title" className={SECTION}>
        <div className="mx-auto max-w-5xl">
          <h2 id="switch-title" className={H2}>How do you switch from Calendly?</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3 lg:mt-10">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-maroon pt-4">
                <span className="text-sm font-semibold tabular-nums text-maroon">Step {i + 1}</span>
                <h3 className="mt-1.5 text-lg font-semibold leading-snug text-ink">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-700">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 lg:mt-10"><StartFree /></div>
        </div>
      </section>

      {/* ═══════════ 8 · TESTIMONIALS ═══════════ */}
      {QUOTES.length > 0 && (
        <section aria-labelledby="quotes-title" className={`bg-white ${SECTION}`}>
          <div className="mx-auto max-w-5xl">
            <h2 id="quotes-title" className={H2}>What hosts say about getting paid</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6 lg:mt-10">
              {QUOTES.map((t) => (
                <figure key={t.name} className="flex flex-col rounded-xl bg-cream p-6">
                  <blockquote className="flex-1 text-base font-medium leading-relaxed text-ink">&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-blush text-sm font-semibold text-maroon">
                      {t.name.replace(/^(Ar|Dr)\.\s*/, '').charAt(0)}
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-ink">{t.name}</span>
                      <span className="block text-xs text-muted">{t.role}</span>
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
        <div className="mx-auto max-w-3xl">
          <h2 id="faq-title" className={H2}>Calendly alternative questions</h2>
          <div className={`mt-8 border-t-2 ${LINE}`}>
            {FAQ.map((f, i) => (
              <details key={f.q} className={`group border-b-2 ${LINE}`} open={i === 0}>
                <summary className="flex min-h-[44px] cursor-pointer list-none items-start gap-4 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose [&::-webkit-details-marker]:hidden">
                  <h3 className="flex-1 text-[17px] font-semibold leading-snug text-ink">{f.q}</h3>
                  <Plus size={20} aria-hidden className="mt-0.5 shrink-0 text-maroon transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none" />
                </summary>
                <p className="pb-5 pr-9 text-[15px] leading-relaxed text-neutral-700">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════ 10 · RELATED ═══════════ */}
      <section aria-labelledby="related-title" className="bg-white px-5 py-12 sm:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <h2 id="related-title" className="font-display text-2xl font-extrabold tracking-[-0.025em] text-maroon">More comparisons</h2>
          <ul className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((c) => (
              <li key={c.key}>
                <Link to={c.path} className={`flex min-h-[48px] items-center gap-2.5 border-b-2 py-2 text-sm font-semibold text-ink hover:text-maroon hover:no-underline ${LINE}`}>
                  <img src={favicon(c.domain)} alt="" width="16" height="16" loading="lazy" className="h-4 w-4" />
                  Meeticulous vs {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/compare" className={`flex min-h-[48px] items-center gap-2 border-b-2 py-2 text-sm font-semibold text-maroon hover:no-underline ${LINE}`}>
                All comparisons <ArrowRight size={16} aria-hidden />
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
