// Booking-cap meter on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 6).
//
// Layout follows simplybook.me's pricing page: one centred control, then plan cards with the
// plan name, a big figure and rows of label and value. Their card is worked out from the
// published tiers in competitors.js, so each number is the plan that really covers it.

import { useState } from 'react';
import { CAP, FREE, FREE_MONTHLY, MONTHLY, PREM, SB, SB_FREE, commission } from './facts';
import { PlanMark, SECTION, TITLE, glue } from './shared';
import './BookingMeter.css';

const METER_MAX = 200;
const METER_DEFAULT = 8;
const MARKS = [0, CAP, 100, METER_MAX];

const at = (n) => ({ '--at': n / METER_MAX });

/* What SimplyBook.me's published plans say about n bookings a month. */
function theirPlan(n) {
  const tier = SB.tiers.find((t) => n <= t.bookings);
  const price = glue(`${tier.price} / month`);
  const over = n > CAP;
  // "1 provider" may break: held together, it pushes the line before it short on a phone.
  const freePlan = glue(SB_FREE).replace(/, (\d)\u00a0/, ', $1 ');
  return {
    over,
    figure: tier.price,
    plan: over ? `${tier.name} plan, billed yearly` : `${tier.name} plan`,
    included: `${tier.bookings} a month`,
    price,
    sentence: over
      ? <>{n} is {n - CAP} over the free plan&#39;s <span className="whitespace-nowrap">{CAP}-booking</span> cap. {glue(`${tier.name} includes ${tier.bookings} bookings, at ${price} billed yearly. Or buy extra bookings (${SB.extraBookings}).`)}</>
      : `${n} of the free plan's ${CAP} bookings a month (${freePlan}).`,
  };
}

function Slider({ n, onChange }) {
  return (
    <div className="mx-auto mt-10 max-w-[720px] rounded-xl border border-[color:var(--border-1)] bg-white px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8 sm:pt-8 lg:mt-12">
      <label htmlFor="bookings-per-month" className="block text-base font-semibold text-ink">Bookings per month</label>
      {/* Not live: the slider itself already reads its value out. */}
      <output htmlFor="bookings-per-month" aria-live="off" className="mt-3 block font-display text-[56px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-maroon sm:text-[64px]">{n}</output>
      <div className="sbx-range mt-4" style={at(n)}>
        <span aria-hidden="true" className="sbx-range__fill" />
        <input
          id="bookings-per-month"
          type="range"
          min="0"
          max={METER_MAX}
          step="1"
          value={n}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={`${n} bookings per month`}
          className="sbx-range__input"
        />
      </div>
      <div aria-hidden="true" className="sbx-scale text-sm tabular-nums text-muted">
        {MARKS.map((m) => <span key={m} style={at(m)} className="sbx-scale__mark"><span>{m}</span></span>)}
      </div>
    </div>
  );
}

function PlanCard({ name, ours, over, status, figure, plan, included, price, sentence }) {
  return (
    <li className="rounded-xl border border-[color:var(--border-1)] bg-white p-6 sm:p-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-start lg:flex-row lg:items-center">
        <h3 className="m-0 flex items-center gap-3 text-lg font-semibold leading-snug text-ink sm:text-xl"><PlanMark ours={ours} />{name}</h3>
        <p role={status} className={`m-0 rounded-full px-3 py-1.5 text-sm font-medium leading-5 ${over ? 'bg-ink text-white' : 'bg-blush text-maroon'}`}>
          {status && <span className="sr-only">{name}: </span>}
          {over ? 'Over the free plan' : 'Free plan covers it'}
        </p>
      </div>
      <p className="mb-0 mt-6">
        <span data-figure className={`block font-display text-[44px] font-extrabold leading-none tracking-[-0.03em] sm:text-[52px] ${ours ? 'text-maroon' : 'text-ink'}`}>{figure}</span>{' '}
        <span data-plan className="mt-2 block text-base font-medium leading-6 text-ink">{plan}</span>
      </p>
      <dl className="mb-0 mt-6 divide-y divide-[color:var(--border-1)] border-y border-[color:var(--border-1)] text-base leading-6">
        {[['Included bookings', included], ['Price', price]].map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="font-normal text-muted">{label}</dt>
            <dd className="m-0 whitespace-nowrap text-right font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p data-sentence className="sbx-sentence mb-0 mt-5 text-pretty text-base leading-relaxed text-muted">{sentence}</p>
    </li>
  );
}

export default function BookingMeter() {
  const [n, setN] = useState(METER_DEFAULT);
  return (
    <section aria-labelledby="meter-title" className={`bg-cream ${SECTION}`}>
      <h2 id="meter-title" className={`${TITLE} mx-auto max-w-[860px]`}>How many bookings does SimplyBook.me&rsquo;s free plan <span className="text-rose">cover?</span></h2>
      <p className="mx-auto mb-0 mt-5 max-w-[680px] text-balance text-center text-base leading-relaxed text-ink sm:text-lg sm:leading-relaxed">
        Up to {CAP} a month. Set the meter to a typical month and see which plan you&rsquo;d need on each.
      </p>
      <Slider n={n} onChange={setN} />
      <ul role="list" className="mx-auto mb-0 mt-6 grid max-w-[1000px] list-none gap-6 p-0 md:grid-cols-2">
        <PlanCard name={SB.name} status="status" {...theirPlan(n)} />
        <PlanCard
          name="Meeticulous"
          ours
          figure={FREE_MONTHLY}
          plan={`${FREE} plan`}
          included="No cap"
          price={glue(`${FREE_MONTHLY} / month`)}
          sentence={`${FREE} has no booking cap, so ${n} bookings stay on the free plan at ${commission.free} commission per paid booking, payment charge and tax included. Or move to ${PREM} at ${MONTHLY} a month for ${commission.premium} commission on appointments.`}
        />
      </ul>
      <p className="mx-auto mb-0 mt-8 max-w-[640px] text-balance text-center text-[15px] leading-relaxed text-muted">
        SimplyBook.me prices as published, in their currency. See their pricing page for what each paid plan includes.
      </p>
    </section>
  );
}
