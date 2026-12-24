// /compare/cal-com-alternative: "What each one costs".
//
// Layout follows cal.com's pricing cards (name, one sentence, large price, full-width button,
// small note, then a tick list, with the billing switch in the paid card's top right).
// Money rules: every figure is read from data/plans.js or data/competitors.js. Commission is
// always tied to a plan and to what is sold. Cal.com stays in dollars, never converted. The founding
// price shows only while the live count says places are left; the count itself is not shown.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import {
  FREE_PLAN, PREMIUM_PLAN, PREMIUM_ANNUAL_SAVING, FOUNDING,
  STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL,
} from '../../../data/plans';
import { CHECKED_LABEL } from '../../../data/competitors';
import useFoundingSpots from '../../../hooks/useFoundingSpots';
import { C, inr, FOCUS, TITLE, H3, LEAD, SECTION, COLUMN } from './shared';

// "$0 for one person", the first half of Cal.com's price summary.
const [SOLO_PRICE, ...SOLO_FOR] = C.priceSummary.split(',')[0].split(' ');

// By wording, not position: plans.js gets new lines, and a shifted index would swap claims.
const pick = (plan, starts) => plan.features.filter((f) => starts.some((s) => f.startsWith(s)));

const CAL_FACTS = [
  ['Paid plan', C.paidFrom],
  ['Free trial', C.trial],
  ['Payments', C.payments],
  ['Commission', C.commission],
];

// Tablets put the price and the details side by side; phones and desktop stack them.
const CARD = 'rounded-xl border-2 p-5 sm:p-8 md:grid md:grid-cols-2 md:gap-10 lg:block lg:p-6 xl:p-8';
const HEAD = 'flex lg:min-h-[52px] flex-wrap items-center justify-between gap-3';
const DETAILS = 'mt-6 md:mt-0 lg:mt-6';

function Price({ amount, per, note, onBrand, ...rest }) {
  return (
    <>
      <p {...rest} className={`mt-5 flex flex-wrap items-baseline gap-x-2 ${onBrand ? 'text-white' : 'text-ink'}`}>
        <span className="font-display text-5xl font-extrabold leading-none tracking-[-0.04em]">{amount}</span>{' '}
        <span>{per}</span>
      </p>
      <p className={`mb-6 mt-3 text-sm leading-5 lg:min-h-[60px] xl:min-h-10 ${onBrand ? 'text-blush' : 'text-neutral-700'}`}>{note}</p>
    </>
  );
}

function PlanDetails({ appointments, goods, intro, features, onBrand }) {
  const line = onBrand ? 'border-maroon-500' : 'border-neutral-200';
  return (
    <div className={DETAILS}>
      <dl>
        {[
          ['Commission on appointments', appointments],
          ['Commission on products, courses and memberships', goods],
        ].map(([label, pct]) => (
          <div key={label} className={`flex items-center justify-between gap-4 border-t-2 py-3 ${line}`}>
            <dt className={`text-sm ${onBrand ? 'text-blush' : 'text-neutral-700'}`}>{label}</dt>
            <dd className="text-xl font-semibold">{pct}%</dd>
          </div>
        ))}
      </dl>
      <p className={`border-t-2 pt-5 font-semibold ${line}`}>{intro}</p>
      <ul className="mt-4 space-y-3">
        {features.map((feature) => (
          <li key={feature} className="flex gap-3 text-sm leading-relaxed">
            <Check size={20} className={`mt-0.5 shrink-0 self-start ${onBrand ? 'text-pink' : 'text-maroon'}`} aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  const spots = useFoundingSpots(); // empty while loading, on error, or once the offer closes
  return (
    <section aria-labelledby="pricing-heading" className={SECTION}>
      <div className={COLUMN}>
        <h2 id="pricing-heading" className={TITLE}>What each one costs</h2>
        <p className={`mt-4 max-w-2xl ${LEAD}`}>
          Meeticulous has two plans, {FREE_PLAN.name} and {PREMIUM_PLAN.name}. {C.name} is shown in dollars, the way it lists its prices.
        </p>

        <div className="mt-10 grid gap-4 lg:mt-14 lg:grid-cols-3 xl:gap-6">
          <div className={`border-neutral-200 bg-white text-ink ${CARD}`}>
            <div>
              <div className={HEAD}><h3 className={`mb-0 ${H3}`}>{FREE_PLAN.name}</h3></div>
              <p className="mt-2 leading-normal text-neutral-700 lg:min-h-12">{FREE_PLAN.tagline}</p>
              <Price amount={inr(FREE_PLAN.monthly)} per="a month" note="No subscription fee." />
              <Link to="/become-a-host" className="mt-btn mt-btn--block hover:text-white hover:no-underline">Start free</Link>
            </div>
            <PlanDetails
              appointments={STARTER_COMMISSION_PCT}
              goods={STARTER_GOODS_COMMISSION_PCT}
              intro={`${FREE_PLAN.name} includes:`}
              features={pick(FREE_PLAN, ['Booking page', '24-hour', 'WhatsApp reminders', 'Payouts'])}
            />
          </div>

          <div className={`border-maroon bg-maroon text-white ${CARD}`}>
            <div>
              <div className={HEAD}>
                <h3 className="mb-0 font-sans text-xl font-semibold leading-snug text-white">{PREMIUM_PLAN.name}</h3>
                <div role="group" aria-label={`${PREMIUM_PLAN.name} billing period`} className="flex rounded-full bg-maroon-dark p-1">
                  {[['Monthly', false], ['Yearly', true]].map(([label, value]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={yearly === value}
                      onClick={() => setYearly(value)}
                      className={`h-11 rounded-full px-3 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${yearly === value ? 'bg-white text-maroon' : 'text-white hover:bg-maroon'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-2 leading-normal text-blush lg:min-h-12">For when you are booked and growing.</p>
              <Price
                onBrand
                aria-live="polite"
                aria-atomic="true"
                amount={inr(yearly ? PREMIUM_PLAN.yearly : PREMIUM_PLAN.monthly)}
                per={yearly ? 'a year' : 'a month'}
                note={yearly && spots
                  ? `Founding price: ${inr(FOUNDING.yearly)} a year for the first ${FOUNDING.limit} Pro customers. GST included.`
                  : `GST included. Yearly saves ${inr(PREMIUM_ANNUAL_SAVING)} over 12 months.`}
              />
              <Link to="/become-a-host" className="mt-btn mt-btn--onbrand mt-btn--block hover:text-maroon-dark hover:no-underline">Choose {PREMIUM_PLAN.name}</Link>
            </div>
            <PlanDetails
              onBrand
              appointments={PRO_COMMISSION_PCT}
              goods={PRO_GOODS_COMMISSION_PCT}
              intro={PREMIUM_PLAN.intro}
              features={pick(PREMIUM_PLAN, ['WhatsApp reminders', 'Guests reschedule', 'Client CRM', 'Booking caps'])}
            />
          </div>

          <div className={`border-neutral-200 bg-white text-ink ${CARD}`}>
            <div>
              <div className={HEAD}><h3 className={`mb-0 ${H3}`}>{C.name}</h3></div>
              <p className="mt-2 leading-normal text-neutral-700 lg:min-h-12">Individuals is free, with no usage limits. Teams is paid.</p>
              <Price amount={SOLO_PRICE} per={SOLO_FOR.join(' ')} note={`Checked ${CHECKED_LABEL}.`} />
              <a href={C.source} target="_blank" rel="nofollow noopener noreferrer" className="mt-btn mt-btn--secondary mt-btn--block hover:no-underline">
                See {C.name} pricing<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
            <dl className={DETAILS}>
              {CAL_FACTS.map(([label, value]) => (
                <div key={label} className="border-t-2 border-neutral-200 py-3">
                  <dt className="text-sm text-neutral-700">{label}</dt>
                  <dd className="mt-1 leading-relaxed">{value ?? 'Not listed'}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <p className="mt-8 max-w-3xl text-sm leading-relaxed text-neutral-700">
          These are subscription prices only. Commission is separate. On Meeticulous appointments, payment gateway fees are extra
          and tax held back by law (TDS/TCS) may apply. Your client also pays a {inr(PLATFORM_FEE_INR)} {PLATFORM_FEE_LABEL}, GST
          included, on appointments of {inr(PLATFORM_FEE_FLOOR_INR)} or more. On products, courses and memberships, our commission
          already covers gateway fees and TDS/TCS.
        </p>
        <Link to="/host-fees" className={`mt-1 inline-flex min-h-11 items-center rounded-md font-semibold text-maroon underline ${FOCUS}`}>
          See all host fees
        </Link>
      </div>
    </section>
  );
}
