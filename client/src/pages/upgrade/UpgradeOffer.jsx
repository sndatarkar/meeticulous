// The upgrade page a Starter host sees: one offer, its price and its button, first.
//
//  • Phone: headline → price card → benefits → differences. Once the main button
//    scrolls away, the same action is pinned above the tab bar.
//  • Desktop (lg+): the case on the left, the price card on the right, both above the fold.
//
// Quiet on purpose (founder, 2026-12-15): the button is the only maroon fill above the fold.
// Headline and price are ink, the toggle is neutral, and nothing is said twice. Terms and the
// plan-by-plan detail live in the table below.
//
// Presentational: UpgradePlan owns the plans, the billing step and Razorpay. Paying and
// gifted hosts never see this; they get the billing view inside Settings.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Minus } from 'lucide-react';
import { Button, buttonClasses, cn } from '../../components/dashboard/ui';
import PlanComparison from '../../components/pricing/PlanComparison';
import { FOUNDING, PLAN_MATRIX, aboutRupees } from '../../data/plans';
import { PinnedBar } from '../grow/GrowShell';
import { BackToSettings } from '../settings/SettingsShell';
import { PLAN_DIFFERENCES, breakEven, chargeFor, offerFor } from './offerModel';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const focus = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

const Cell = ({ value }) => {
  if (value === true) return <Check className="mx-auto h-[18px] w-[18px] text-maroon" strokeWidth={2.4} aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto h-4 w-4 text-faint" strokeWidth={2} aria-label="Not included" />;
  return <>{value?.v || value}</>;
};

/** True until the element scrolls out of view. Starts true, so the pinned bar never flashes in. */
const useOnScreen = (ref, ready) => {
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!ready || !ref.current || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, ready]);
  return on;
};

// `renew`: a host whose Pro lapsed. Same offer and checkout; the buttons say "Renew Pro".
export default function UpgradeOffer({ plan, loading, founding, cadence, onCadence, src, busy, onUpgrade, renew = false }) {
  const verb = renew ? 'Renew Pro' : 'Get Pro';
  const { headline, benefits } = offerFor(src);
  const ctaRef = useRef(null);
  const ready = !loading && !!plan;
  const ctaVisible = useOnScreen(ctaRef, ready);

  const annual = cadence === 'annual';
  const standard = chargeFor(plan, cadence);
  const charge = chargeFor(plan, cadence, !!founding);
  const discounted = charge < standard;
  const unit = annual ? 'year' : 'month';

  // The full table quotes the standard yearly price; say the founding one while it is open.
  const matrix = founding
    ? PLAN_MATRIX.map((g) => ({ ...g, rows: g.rows.map((r) => (r.label === 'Yearly price' ? { ...r, premium: `${inr(FOUNDING.yearly)} founding price` } : r)) }))
    : PLAN_MATRIX;

  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-5 lg:gap-6">
      <div className="lg:hidden"><BackToSettings /></div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-6">
        <header className="lg:pt-6">
          <h1 className="mb-0 text-balance font-display text-[26px] font-bold leading-[1.1] tracking-[-0.03em] text-ink lg:text-[34px]">{headline}</h1>
          {ready && (
            <p className="mb-0 mt-3 text-[14px] text-muted lg:text-[15px]">
              Pays for itself at about {aboutRupees(breakEven(charge, cadence))} a month in paid appointments, after the payment charge and tax you pay on Pro.
            </p>
          )}
        </header>

        <section aria-label="Pro price" className="rounded-xl bg-white p-5 lg:row-span-2 lg:self-start lg:p-6">
          {loading ? (
            <div aria-busy="true" aria-label="Loading the price" className="h-[208px] animate-pulse rounded-md bg-cream" />
          ) : !plan ? (
            <div className="py-6 text-center">
              <p className="mb-4 text-[14px] text-ink">The price didn&rsquo;t load. Check your connection and try again.</p>
              <Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="mb-0 text-[15px] font-semibold text-ink">Pro</h2>
                <div role="group" aria-label="Billing period" className="inline-flex rounded-sm bg-cream p-1">
                  {[['monthly', 'Monthly'], ['annual', 'Yearly']].map(([c, label]) => (
                    <button key={c} type="button" onClick={() => onCadence(c)} aria-pressed={cadence === c}
                      className={cn('min-h-[40px] rounded-sm px-3.5 text-[13px] font-medium transition-colors lg:min-h-[32px]', focus,
                        cadence === c ? 'bg-white text-ink' : 'text-muted hover:text-ink')}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mb-0 mt-5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-[40px] font-bold leading-none tracking-[-0.04em] text-ink">{inr(charge)}</span>
                <span className="text-[14px] text-muted">/ {unit}, GST included</span>
              </p>
              {discounted && (
                <p className="mb-0 mt-2 text-[13px] text-muted">
                  Founding price for the first {founding.limit} hosts, locked for life. Then {inr(standard)}.
                </p>
              )}

              <div ref={ctaRef} className="mt-5">
                <Button full size="lg" className="h-12 text-[15px]" disabled={busy} onClick={() => onUpgrade('card')}>
                  {busy ? 'Opening payment…' : <>{verb} for {inr(charge)} <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" /></>}
                </Button>
              </div>
              <p className="mb-0 mt-3 text-center text-[12.5px] text-muted">
                Renews every {unit}. Cancel anytime.
              </p>
            </>
          )}
        </section>

        <section aria-label="What Pro adds">
          <ul className="mb-0 list-none space-y-3 p-0">
            {benefits.map(({ key, title }) => (
              <li key={key} className="flex items-center gap-2.5 text-[14.5px] text-ink lg:text-[15px]">
                <Check className="h-4 w-4 shrink-0 text-muted" strokeWidth={2.2} aria-hidden="true" /> {title}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="upgrade-diff" className="mt-3 overflow-hidden rounded-xl bg-white lg:mt-12">
        <table className="w-full table-fixed border-collapse text-[13px] text-ink lg:text-[14px]">
          <caption id="upgrade-diff" className="px-4 pb-2 pt-5 text-left font-display text-[18px] font-bold tracking-[-0.02em] text-ink lg:px-6 lg:text-[20px]">What changes on Pro</caption>
          <thead>
            <tr className="text-[13px]">
              <th scope="col" className="w-[46%] px-4 py-2 lg:px-6"><span className="sr-only">Feature</span></th>
              <th scope="col" className="px-2 py-2 text-center font-medium text-muted">Starter<span className="block text-[12px] font-normal">Your plan</span></th>
              <th scope="col" className="bg-pink-50 px-2 py-2 text-center font-semibold text-maroon">Pro</th>
            </tr>
          </thead>
          <tbody>
            {PLAN_DIFFERENCES.map((r) => (
              <tr key={r.label} className="border-t border-neutral-200/70">
                <th scope="row" className="px-4 py-3 text-left font-normal lg:px-6">{r.label}</th>
                <td className="px-2 py-3 text-center text-muted"><Cell value={r.free} /></td>
                <td className="bg-pink-50 px-2 py-3 text-center font-medium"><Cell value={r.premium} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <details className="group border-t border-neutral-200/70">
          <summary className={cn('flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 text-[14px] font-semibold text-maroon transition-colors hover:bg-pink-50 focus-visible:ring-inset lg:px-6 [&::-webkit-details-marker]:hidden', focus)}>
            See the full comparison
            <ChevronDown className="h-5 w-5 transition-transform duration-150 ease-out group-open:rotate-180 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
          </summary>
          <div className="px-2 pb-4 lg:px-4"><PlanComparison matrix={matrix} /></div>
        </details>
      </section>

      <PinnedBar show={ready && !ctaVisible}>
        <div className="flex items-center justify-between gap-3">
          <p className="mb-0 min-w-0 text-[13px] leading-tight text-muted">
            <span className="block font-display text-[18px] font-extrabold tracking-[-0.02em] text-ink">{inr(charge)}</span>
            Pro, per {unit}
          </p>
          <button type="button" disabled={busy} onClick={() => onUpgrade('pinned')} className={buttonClasses({ size: 'lg', className: 'shrink-0' })}>
            {busy ? 'Opening payment…' : verb}
          </button>
        </div>
      </PinnedBar>
      {/* Room for the pinned bar, so it never covers the last row. */}
      <div aria-hidden="true" className="h-14 lg:hidden" />
    </div>
  );
}
