// Shared pieces for the two "sell to your audience" feature pages
// (/features/courses, /features/memberships). Each page keeps its own hero demo
// and sections; these are the parts that must say the same thing on both:
// the plan maths (goods commission from data/plans.js), the testimonial grid,
// the FAQ shell and the closing call to action. Tokens only (BRAND_RULES):
// maroon / pink / blush / cream / ink classes, radius scale, no shadows.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, Minus, Plus } from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import FeatureFaq from '../../components/features/FeatureFaq';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
} from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';

export const START = '/become-a-host';
export const glass = 'border border-white/10 bg-white/5';
export const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const round2 = (n) => Math.round(n * 100) / 100;

/** What the host keeps from `sales` at an all-in goods commission. */
export const keepOnPlan = (sales, pct) => round2(sales * (1 - pct / 100));

// onBrand: the kit's white button for maroon grounds (hero); default for light ones.
export function PrimaryCta({ to = START, onBrand = false, children }) {
  return (
    <Link to={to} className={`mt-btn ${onBrand ? 'mt-btn--onbrand' : ''} hover:no-underline`}>
      {children}
    </Link>
  );
}

/** Stepper + two plan cards: what each plan keeps from a month of sales. */
export function PlanKeep({ unitPrice, unitLabel, countLabel, start = 10, max = 200 }) {
  const [n, setN] = useState(start);
  const sales = n * unitPrice;
  const card = (name, note, pct, dark) => (
    <div className={`rounded-xl p-6 sm:p-7 ${dark ? 'bg-maroon-800 text-white' : 'border border-maroon-100 bg-white text-ink'}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-bold">{name}</h3>
        <span className={`text-xs ${dark ? 'text-white/75' : 'text-faint'}`}>{note}</span>
      </div>
      <p className="mt-5 font-display text-3xl font-extrabold tabular-nums">{inr(Math.round(keepOnPlan(sales, pct)))}</p>
      <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-white/80' : 'text-ink/75'}`}>
        You keep {100 - pct}% of {inr(sales)}: {pct}% commission, everything included.
      </p>
    </div>
  );
  return (
    <div className="mt-12">
      <div className="mx-auto flex max-w-md items-center justify-between gap-4 rounded-md border border-maroon-100 bg-white px-5 py-4">
        <span className="text-sm text-ink/75" id={`${unitLabel}-count`}>{countLabel} at {inr(unitPrice)}</span>
        <div className="flex items-center gap-3" role="group" aria-labelledby={`${unitLabel}-count`}>
          <button type="button" aria-label={`Fewer ${unitLabel}`} disabled={n <= 1} onClick={() => setN((v) => Math.max(1, v - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-maroon-200 text-maroon transition-transform active:scale-95 disabled:opacity-40">
            <Minus size={15} aria-hidden />
          </button>
          <output aria-live="polite" className="w-10 text-center font-display text-3xl font-extrabold tabular-nums text-maroon">{n}</output>
          <button type="button" aria-label={`More ${unitLabel}`} disabled={n >= max} onClick={() => setN((v) => Math.min(max, v + 1))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-maroon-200 text-maroon transition-transform active:scale-95 disabled:opacity-40">
            <Plus size={15} aria-hidden />
          </button>
        </div>
      </div>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {card(FREE_PLAN.name, '₹0 / month', STARTER_GOODS_COMMISSION_PCT, false)}
        {card(PREMIUM_PLAN.name, `${inr(PREMIUM_PLAN.monthly)} / month or ${inr(PREMIUM_PLAN.yearly)} / year`, PRO_GOODS_COMMISSION_PCT, true)}
      </div>
      <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-relaxed text-ink/75">
        Buyers pay exactly your price, with no Platform Fee. The gateway fee and TDS/TCS are included in the commission; your invoice shows the full breakdown.
        {' '}<Link to="/pricing" className="font-semibold text-maroon underline underline-offset-4">Compare plans</Link>
      </p>
    </div>
  );
}

/** Real, consented host quotes only (data/testimonials.js). */
export function QuoteGrid({ names, heading }) {
  const quotes = names.map((n) => TESTIMONIALS.find((t) => t.name === n)).filter(Boolean);
  if (!quotes.length) return null;
  return (
    <section className="bg-maroon-dark px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <Reveal as="h2" className="font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-white">
          {heading}
        </Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {quotes.map((t, i) => (
            <Reveal as="figure" key={t.name} delay={i * 0.06} className={`flex flex-col justify-between rounded-xl p-7 ${glass}`}>
              <blockquote className="text-[15px] leading-relaxed text-white/90">&ldquo;{t.quote}&rdquo;</blockquote>
              <figcaption className="mt-7 flex items-center gap-3 border-t border-white/10 pt-5">
                <img src={t.avatar} alt="" loading="lazy" width="40" height="40" className="h-10 w-10 rounded-full object-cover" />
                <div>
                  <div className="text-sm font-semibold text-white">{t.name}</div>
                  <div className="text-xs text-white/75">{t.role}</div>
                </div>
              </figcaption>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ heading, items }) {
  return (
    <section id="faq" className="bg-maroon-800 px-5 py-20 sm:px-8 lg:py-28">
      <FeatureFaq
        heading={<Reveal as="h2" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">{heading}</Reveal>}
        items={items}
        itemClassName={`rounded-md ${glass}`}
        openItemClassName="border-pink-300/40"
        summaryClassName="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-[16px] font-bold text-white"
        answerClassName="px-5 pb-5 text-[15px] leading-relaxed text-white/80"
        renderSummary={(f, i, open) => (
          <>
            {f.q}
            <ChevronDown size={18} className={`shrink-0 text-pink-300 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
          </>
        )}
      />
    </section>
  );
}

export function FinalCta({ title, body, related }) {
  return (
    <section className="bg-cream px-5 py-20 text-center sm:px-8 lg:py-24">
      <div className="mx-auto max-w-2xl">
        <h2 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">{title}</h2>
        <p className="mt-5 text-base leading-relaxed text-ink/75">{body}</p>
        <div className="mt-8 flex justify-center"><PrimaryCta>Start free <ArrowRight size={16} aria-hidden /></PrimaryCta></div>
        <ul className="mt-10 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm">
          {related.map(([to, label]) => (
            <li key={to}><Link to={to} className="font-semibold text-maroon underline underline-offset-4">{label}</Link></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
