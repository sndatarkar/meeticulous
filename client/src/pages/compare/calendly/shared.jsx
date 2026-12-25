// Facts, class names and small pieces shared by the sections of /compare/calendly-alternative.

import { Link } from 'react-router-dom';
import { COMPETITORS, CALENDLY_STANDARD } from '../../../data/competitors';
import { STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../../data/plans';
import { EXAMPLE_PAYOUTS } from '../../../lib/morPricing.js';

export const C = COMPETITORS.calendly;

/* ─────────────────────────────  FACTS  ────────────────────────────── */

export const inr = (n, dp = 0) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
export const COMMISSION = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };
export const CAL_FREE = C.freePlan.replace(/^Yes:\s*/, ''); // "1 event type, 1 calendar"
// Calendly Standard, per seat a month, in dollars and in rupees.
export const CAL_STANDARD_USD = `$${CALENDLY_STANDARD.yearly} per seat a month billed yearly, or $${CALENDLY_STANDARD.monthly} billed monthly`;
export const CAL_STANDARD_INR = [CALENDLY_STANDARD.yearly, CALENDLY_STANDARD.monthly].map((usd) => inr(Math.round(usd * CALENDLY_STANDARD.inrPerUsd))).join(' or ');
export const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

// /host-fees (pricing v2): client pays price + ₹10 booking fee, GST included
// (₹8.47 + ₹1.53 GST; none under ₹300); on
// Pro (0%) a ₹1,000 booking pays out ₹978.80 after ~2% gateway + TDS 0.1% (plus 0.5% TCS if GST-registered).
export const BOOKING_FEE = 10;          // GST included
export const BOOKING_FEE_TAXABLE = 8.47; // 10 / 1.18, GST backed out (pricingEngine.splitInclusiveFee)
export const BOOKING_FEE_GST = 1.53;     // the remainder
export const EXAMPLE_PRICE = 1000;
export const EXAMPLE_TOTAL = EXAMPLE_PRICE + BOOKING_FEE;
export const EXAMPLE_PAYOUT = EXAMPLE_PAYOUTS.pro;
export const EXAMPLE_PAYOUT_FREE = EXAMPLE_PAYOUTS.starter; // same booking on Starter, after its 9% commission (/host-fees 5.2)

const ROUTE_START = '/become-a-host';

export const LINE = 'border-neutral-200';
// Section heading.
export const TITLE = 'mb-0 font-display text-[clamp(2.25rem,4.8vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon';
export const SECTION = 'px-5 py-14 sm:px-8 sm:py-20 lg:py-28';
export const INSET = 'mx-2 rounded-3xl sm:mx-6';
export const DS = '/brand/ds';

// "$10 per seat / month (…)" → ["$10", "per seat / month (…)"], for the big price figure.
export const [CAL_PRICE, CAL_PRICE_NOTE] = C.paidFrom.split(/\s(.+)/);

// The two sides of every comparison on this page.
export const SIDES = {
  cal: {
    attrs: { 'data-rival': 'calendly' },
    head: 'bg-[color:var(--rival-ink)] text-[color:var(--rival-on-ink)]',
    line: 'border-[color:var(--rival-line)]',
    tint: 'bg-[color:var(--rival-tint)]',
    title: 'text-[color:var(--rival-ink)]',
    body: 'text-[color:var(--rival-muted)]',
    chosen: 'border-[color:var(--rival-accent)] bg-[color:var(--rival-tint)] text-[color:var(--rival-ink)]',
  },
  mt: {
    attrs: {},
    head: 'bg-maroon text-white',
    line: 'border-pink-300',
    tint: 'bg-blush',
    title: 'text-ink',
    body: 'text-neutral-700',
    chosen: 'border-maroon bg-blush text-maroon',
  },
};

export const FOCUS = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

export function CalendlyMark() {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white">
        <img src={favicon(C.domain)} alt="" width="16" height="16" loading="lazy" className="h-4 w-4" />
      </span>
      {C.name}
    </span>
  );
}

/* Our sign-up link, always in our own button. */
export function StartFree({ onBrand = false }) {
  return <Link to={ROUTE_START} className={`mt-btn mt-btn--l hover:no-underline ${onBrand ? 'mt-btn--onbrand' : 'hover:text-white'}`}>Start free</Link>;
}

/* A small receipt: rows, then a ruled total. */
export function Lines({ rows, total }) {
  return (
    <dl className="mt-1.5 space-y-1 rounded-md bg-cream p-3.5 text-xs text-neutral-700">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>
      ))}
      <div className={`flex justify-between gap-3 border-t-2 pt-1.5 font-semibold text-ink ${LINE}`}><dt>{total[0]}</dt><dd className="tabular-nums">{total[1]}</dd></div>
    </dl>
  );
}
