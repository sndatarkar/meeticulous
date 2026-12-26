import { useId, useRef, useState } from 'react';
import { neededPerSession, priceFor } from '../../lib/rateCalc';
import { analytics, EVENTS } from '../../services/analytics';
import { PRICES } from '../../data/plans.js';

// "What should I charge?" for the pricing guides. One component, a preset per guide.
// Client-side only, nothing stored. The first render uses the preset numbers, which are
// the worked example in the article, so the prerendered page shows a full answer too.
const PRESETS = {
  tutor: { unit: 'hour', sessions: 'Teaching hours you are paid for a month', start: { income: 36000, costs: 3000, sessions: 88 } },
  trainer: { unit: 'session', sessions: 'Paid sessions a month', start: { income: 45000, costs: 9000, sessions: 66 } },
  consultant: { unit: 'hour', sessions: 'Hours you are paid for a month', start: { income: 120000, costs: 20000, sessions: 40 } },
};
const LIMITS = { income: 10000000, costs: 10000000, sessions: 1000 };

const inr = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

const RateCalculator = ({ preset }) => {
  const id = useId();
  const used = useRef(false);
  const p = PRESETS[preset];
  const [values, setValues] = useState(p?.start);
  if (!p) return null; // an unknown name renders nothing, like the other widgets

  // The raw text is kept while typing, so a box can be cleared and retyped.
  const num = (key) => Math.min(LIMITS[key], Math.max(0, Number(values[key]) || 0));
  const needed = neededPerSession({ income: num('income'), costs: num('costs'), sessions: num('sessions') });
  const change = (key) => (e) => {
    if (!used.current) {
      used.current = true;
      analytics.track(EVENTS.RATE_CALCULATOR_USED, { preset });
    }
    setValues({ ...values, [key]: e.target.value });
  };
  const field = (key, label, rupees) => (
    <label className="mt-field" htmlFor={`${id}-${key}`}>
      <span className="mt-label">{label}</span>
      <span className="mt-input">
        {rupees && <span className="mt-affix" aria-hidden="true">₹</span>}
        <input id={`${id}-${key}`} type="number" inputMode="numeric" min="0" max={LIMITS[key]} value={values[key]} onChange={change(key)} />
      </span>
    </label>
  );
  const plans = needed == null ? [] : [
    { name: 'Starter', note: `${PRICES.starterCut}, everything included`, ...priceFor('free', needed) },
    { name: 'Pro', note: `${PRICES.proCut} commission on appointments, plus the payment charge and tax`, ...priceFor('premium', needed) },
  ];

  return (
    <section aria-labelledby={`${id}-t`} className="mt-8 rounded-xl border border-neutral-200 bg-white px-5 py-5 sm:px-6">
      <h3 id={`${id}-t`} className="font-display text-lg font-extrabold tracking-tight text-maroon">What should I charge?</h3>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">
        Change the numbers to match your month. The sum runs in your browser and your figures are not saved or sent.
      </p>
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-3">
        {field('income', 'Income you want a month', true)}
        {field('costs', 'Your costs a month', true)}
        {field('sessions', p.sessions)}
      </div>
      <div className="mt-5" aria-live="polite">
        {needed == null ? (
          <p className="text-[15px] text-ink">Enter the income you want and at least 1 paid {p.unit} to see your rate.</p>
        ) : (
          <>
            <p className="text-[15px] text-ink">
              You need to receive about <strong className="tabular-nums">{inr(Math.round(needed))}</strong> for each {p.unit}.
              If clients pay you directly, that is your lowest price.
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {plans.map((plan) => (
                <li key={plan.name} className="rounded-lg bg-blush px-4 py-3.5">
                  <p className="text-[14px] text-ink"><strong>Charge {inr(plan.price)}</strong> on Meeticulous {plan.name}</p>
                  <p className="mt-1 text-[14px] text-ink">You receive <span className="tabular-nums">{inr(plan.receives)}</span></p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{plan.note}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        Assumes an appointment, with your PAN on file and no GST registration. Prices round up to the next ₹10. Pro also costs {PRICES.proYear} a
        year or {PRICES.proMonth} a month, so add it to your costs. The payment charge on Pro varies by payment method. Your own income tax is not included.
      </p>
    </section>
  );
};

export default RateCalculator;
