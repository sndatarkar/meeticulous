// The upgrade page a Starter host sees: one offer, its price and its button, first.
//
//  • Phone: headline → price card → benefits → differences. Once the main button
//    scrolls away, the same action is pinned above the tab bar.
//  • Desktop (lg+): the case on the left, the price card on the right, both above the fold.
//
// Presentational: UpgradePlan owns the plans, the billing step and Razorpay. Paying and
// gifted hosts never see this; they get the billing view inside Settings.
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Minus } from 'lucide-react';
import { Button, buttonClasses, cn } from '../../components/dashboard/ui';
import PlanComparison from '../../components/pricing/PlanComparison';
import { FOUNDING, PLAN_MATRIX } from '../../data/plans';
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

export default function UpgradeOffer({ plan, loading, founding, cadence, onCadence, src, busy, onUpgrade }) {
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
        <header className="lg:pt-4">
          <p className="mb-0 text-[13px] text-muted lg:text-[14px]">You&rsquo;re on Starter, free forever.</p>
          <h1 className="mb-0 mt-1 text-balance font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.035em] text-maroon lg:text-[40px]">{headline}</h1>
        </header>

        <section aria-label="Pro price" className="rounded-xl bg-white p-5 ring-2 ring-inset ring-maroon lg:row-span-2 lg:self-start lg:p-6">
          {loading ? (
            <div aria-busy="true" aria-label="Loading the price" className="h-[292px] animate-pulse rounded-md bg-cream" />
          ) : !plan ? (
            <div className="py-6 text-center">
              <p className="mb-4 text-[14px] text-ink">The price didn&rsquo;t load. Check your connection and try again.</p>
              <Button variant="secondary" onClick={() => window.location.reload()}>Try again</Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="mb-0 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">Pro</h2>
                <div role="group" aria-label="Billing period" className="inline-flex rounded-sm bg-cream p-1">
                  {[['monthly', 'Monthly'], ['annual', 'Yearly']].map(([c, label]) => (
                    <button key={c} type="button" onClick={() => onCadence(c)} aria-pressed={cadence === c}
                      className={cn('min-h-[40px] rounded-sm px-4 text-[13.5px] font-semibold transition-colors', focus,
                        cadence === c ? 'bg-maroon text-white' : 'text-muted hover:bg-blush hover:text-maroon')}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="mb-0 mt-4 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-[44px] font-extrabold leading-none tracking-[-0.04em] text-ink">{inr(charge)}</span>
                <span className="text-[14px] text-muted">/ {unit}</span>
                {discounted && <span className="text-[16px] text-muted"><span className="sr-only">Standard price </span><s>{inr(standard)}</s></span>}
              </p>
              <p className="mb-0 mt-2 text-[13.5px] text-muted">
                {annual ? `About ${inr(Math.round(charge / 12))} a month, billed yearly. ` : 'Billed monthly. '}GST included.
              </p>
              {annual && founding && (
                <p className="mb-0 mt-3 rounded-sm bg-blush px-3 py-2 text-[13px] font-medium text-maroon">
                  Founding price, locked for life. {founding.left} of {founding.limit} spots left, then {inr(standard)} a year.
                </p>
              )}

              <div ref={ctaRef} className="mt-4">
                <Button full size="lg" className="h-12 text-[15px]" disabled={busy} onClick={() => onUpgrade('card')}>
                  {busy ? 'Opening payment…' : <>Get Pro for {inr(charge)} <ArrowRight className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" /></>}
                </Button>
              </div>
              <p className="mb-0 mt-3 text-center text-[12.5px] text-muted">
                Renews every {unit}. Cancel anytime and keep Pro until the period ends. Secure payment by Razorpay.
              </p>
            </>
          )}
        </section>

        <section aria-label="What Pro adds">
          <ul className="mb-0 list-none space-y-1 p-0">
            {benefits.map(({ key, Icon, title, body }) => (
              <li key={key} className="flex gap-3 py-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-blush text-maroon"><Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-ink lg:text-[16px]">{title}</span>
                  <span className="block text-[13.5px] text-muted lg:text-[14px]">{body}</span>
                </span>
              </li>
            ))}
          </ul>
          {ready && (
            <p className="mb-0 mt-3 text-[14px] text-ink lg:text-[15px]">
              Pro pays for itself at about <strong className="font-semibold">{inr(breakEven(charge, cadence))} a month</strong> in paid appointments.
            </p>
          )}
        </section>
      </div>

      <section aria-labelledby="upgrade-diff" className="overflow-hidden rounded-xl bg-white">
        <table className="w-full table-fixed border-collapse text-[13px] text-ink lg:text-[14px]">
          <caption id="upgrade-diff" className="px-4 pb-2 pt-5 text-left font-display text-[18px] font-bold tracking-[-0.02em] text-ink lg:px-6 lg:text-[20px]">What changes on Pro</caption>
          <thead>
            <tr className="text-[13px]">
              <th scope="col" className="w-[46%] px-4 py-2 lg:px-6"><span className="sr-only">Feature</span></th>
              <th scope="col" className="px-2 py-2 text-center font-medium text-muted">Starter</th>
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
            {busy ? 'Opening payment…' : 'Get Pro'}
          </button>
        </div>
      </PinnedBar>
      {/* Room for the pinned bar, so it never covers the last row. */}
      <div aria-hidden="true" className="h-14 lg:hidden" />
    </div>
  );
}
