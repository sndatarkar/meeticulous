// /compare/calendly-alternative — Meeticulous vs Calendly, for hosts in India.
//
// HONESTY: every Calendly claim comes from data/competitors.js (COMPETITORS.calendly,
// checked against calendly.com/pricing). `null` there renders "Not listed", never
// "No". Meeticulous prices/commission come from data/plans.js. The ₹10 GST-inclusive
// booking fee, the payment charge, TDS and TCS (inside Starter's commission, separate on Pro appointments) and the payout-on-₹1,000
// payout are the published /host-fees figures. Quotes are real (data/testimonials.js).
//
// Look: Calendly's layout and rhythm in Meeticulous colours, type and artwork (founder brief
// 2026-12-23, docs/compare-calendly-redesign.md). Calendly's side of a comparison
// uses data-rival="calendly"; Meeticulous's product always stays maroon + blush, so ours is
// the side that stands out. All drawn here: no Calendly artwork, logo or copy. Global
// Navbar + Footer come from App.jsx. The serif phrase appears once (h1). No scroll animations.
//
// Hero, short answer and table live here; every other section is its own file in
// ./calendly/, on the shared facts and class names in ./calendly/shared.jsx.

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, ChevronsLeftRight, CreditCard, IndianRupee, Landmark, ShoppingBag, Smartphone, Users, X } from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import { CHECKED_LABEL, SELL_MORE, CALENDLY_STANDARD } from '../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN } from '../../data/plans';
import Checkouts from './calendly/Checkouts';
import WhatsDifferent from './calendly/WhatsDifferent';
import Fees from './calendly/Fees';
import BetterChoice from './calendly/BetterChoice';
import SwitchSteps from './calendly/SwitchSteps';
import Testimonials from './calendly/Testimonials';
import Faq, { FAQ } from './calendly/Faq';
import MoreComparisons from './calendly/MoreComparisons';
import FinalCta from './calendly/FinalCta';
import { GiftBox, PaidPhone, RupeeTag } from './calendly/HeroIcons';
import { C, inr, COMMISSION, CAL_FREE, CAL_STANDARD_USD, CAL_STANDARD_INR, BOOKING_FEE, EXAMPLE_PRICE, EXAMPLE_PAYOUT, TITLE, SECTION, INSET, DS, CAL_PRICE, CAL_PRICE_NOTE, SIDES, FOCUS, CalendlyMark, StartFree } from './calendly/shared';
import '../../styles/rival-tokens.css';

export { FAQ };

const SLUG = 'calendly-alternative';

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const SEO_TITLE = 'Calendly Alternative for India (UPI + GST) | Meeticulous';
const SEO_DESC = 'Meeticulous is a Calendly alternative for India: clients pay by UPI or card when they book, plans are billed in rupees, and it is free to start.';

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
  [ShoppingBag, SELL_MORE],
];

// [label, Calendly value (competitors.js), Meeticulous value (plans.js / host-fees)]
const ROWS = [
  ['Free plan', C.freePlan, `Yes: unlimited paid services & bookings, ${COMMISSION.free} commission on appointments, payment charge and tax included`],
  ['Paid plan from', C.paidFrom, `${inr(PREMIUM_PLAN.monthly)} / month or ${inr(PREMIUM_PLAN.yearly)} / year (${PREMIUM_PLAN.name})`],
  ['Priced per', 'Seat', 'Account, one flat price'],
  ['Billing currency', C.currency, 'INR, GST included'],
  ['Commission on appointments', C.commission, `${COMMISSION.free} on ${FREE_PLAN.name}, ${COMMISSION.premium} on ${PREMIUM_PLAN.name}`],
  ['Taking payments', C.payments, 'UPI and cards through Razorpay, on both plans'],
  ['UPI at booking', C.upi, true],
  ['Fee your client pays', null, `${inr(BOOKING_FEE)}, GST included, on appointments of ${PRICES.feeFloor} or more`],
  ['WhatsApp reminders', C.whatsapp, `Yes on ${PREMIUM_PLAN.name}; first 14 days of bookings on ${FREE_PLAN.name}, then email`],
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
            <p className="mt-1.5 text-xs leading-snug text-neutral-700">indicative payout from {inr(EXAMPLE_PRICE)}, on {PREMIUM_PLAN.name}</p>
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
  { key: 'upi', icon: PaidPhone, label: 'Payments', title: 'UPI, without the chasing', body: `Clients pay while they book. Calendly's free plan has no payment step, and its paid plans collect through Stripe or PayPal, priced in ${C.currency}.`, link: ['#checkouts', 'See both checkouts'] },
  { key: 'price', icon: RupeeTag, label: 'Pricing', title: 'One flat price, in rupees', body: `${PREMIUM_PLAN.name} is priced per account with GST included. Calendly is priced per seat, in ${C.currency}.`, link: ['#side-by-side', 'See every price'] },
  { key: 'free', icon: GiftBox, label: 'Free plan', title: 'A free plan that gets you paid', body: `${FREE_PLAN.name} costs ₹0 a month and takes UPI too. Commission applies only to paid bookings.`, link: ['#side-by-side', 'See both free plans'] },
];

function HeroVisual({ kind }) {
  if (kind === 'price') {
    return <Versus cal={[CAL_PRICE, CAL_PRICE_NOTE]} mt={[inr(PREMIUM_PLAN.monthly), `a month on ${PREMIUM_PLAN.name}, GST included`]} />;
  }
  if (kind === 'free') {
    return <Versus cal={['No payments', `Free plan: ${CAL_FREE}`]} mt={['UPI included', `Unlimited paid services and bookings, ${COMMISSION.free} commission on appointments`]} />;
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
                <Icon size={28} detail={on ? 'var(--mt-white)' : 'var(--maroon-200)'} />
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
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blush text-maroon"><Icon size={20} /></span>{t.label}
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
              <span className="pt-1 [text-wrap:pretty]">{text}</span>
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

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function CalendlyAlternative() {
  const utm = useUtm();
  const canonical = `${SITE_URL}${C.path}`;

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
            <span className="whitespace-nowrap">with UPI</span>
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
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-maroon">Meeticulous vs {C.name}</p>
            <h2 id="short-answer-title" className={`mt-4 ${TITLE}`}>The short answer</h2>
            <p className="mt-5 text-base leading-relaxed text-neutral-700 [text-wrap:balance] lg:text-lg lg:leading-relaxed">{SHORT_ANSWER}</p>
          </div>
          <ShortAnswerCards />
        </div>
      </section>

      <Checkouts />
      <WhatsDifferent />

      {/* ═══════════ 5 · SIDE BY SIDE ═══════════ */}
      <section id="side-by-side" aria-labelledby="table-title" className={`scroll-mt-16 ${SECTION}`}>
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 id="table-title" className={TITLE}>How much does Calendly cost in India?</h2>
            <p className="mt-5 text-base leading-relaxed text-neutral-700 lg:text-lg lg:leading-relaxed">
              Calendly&rsquo;s free plan covers {CAL_FREE}. Standard, its first paid plan, is {CAL_STANDARD_USD}: about {CAL_STANDARD_INR}, before tax and card charges. Here it is line by line against Meeticulous, which bills in rupees.
            </p>
            <p className="mt-5 inline-block rounded-full bg-blush px-4 py-2 text-[13px] font-medium text-maroon">Last checked {CHECKED_LABEL}</p>
          </div>
          <PriceTable />
          <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-relaxed text-muted">
            Checked against {C.name}&rsquo;s pricing page in {CHECKED_LABEL}. Prices as published, in their currency. Rupee figures use the ECB rate of {CALENDLY_STANDARD.rateDate} (US$1 = ₹{CALENDLY_STANDARD.inrPerUsd}).
            {' '}&ldquo;Not listed&rdquo; means their pricing page doesn&rsquo;t say.{' '}
            <a href={C.source} target="_blank" rel="noopener noreferrer nofollow" className="text-muted underline underline-offset-2">View {C.name}&rsquo;s pricing page</a>.
            {' '}{C.name} is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with {C.name}.
            {' '}Meeticulous&rsquo;s plans are on our <Link to="/pricing" className="text-muted underline underline-offset-2">pricing page</Link>.
          </p>
        </div>
      </section>

      <Fees />
      <BetterChoice />
      <SwitchSteps />
      <Testimonials />
      <PageByline className="" />
      <Faq />
      <MoreComparisons />
      <FinalCta />
    </div>
  );
}
