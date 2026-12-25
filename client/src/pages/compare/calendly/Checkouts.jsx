// /compare/calendly-alternative: one booking, two checkouts.

import { useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { CALENDLY_UPI_REPLY } from '../../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN } from '../../../data/plans';
import { C, inr, CAL_FREE, BOOKING_FEE_TAXABLE, BOOKING_FEE_GST, EXAMPLE_PRICE, EXAMPLE_TOTAL, EXAMPLE_PAYOUT, EXAMPLE_PAYOUT_FREE, COMMISSION, TITLE, INSET, FOCUS, SIDES, CalendlyMark, StartFree, Lines } from './shared';

/* Mechanic: one 30-minute booking, checked out on Calendly and on Meeticulous. */
function StepRow({ side, n, title, state = 'done', children }) {
  const mark = {
    done: <Check size={13} aria-hidden />,
    skip: <Minus size={13} aria-hidden />,
    pay: <span className="text-xs font-bold">{n}</span>,
  }[state];
  return (
    <li className={`flex gap-3 border-b-2 py-3 last:border-0 ${side.line}`}>
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${state === 'skip' ? `border-2 border-dashed ${side.line} ${side.body}` : side.head}`}>{mark}</span>
      <div className="min-w-0 flex-1">
        <div className={`text-sm font-semibold ${state === 'skip' ? side.body : side.title}`}>{title}</div>
        {children && <div className={`mt-1 text-[13px] leading-relaxed [text-wrap:balance] ${side.body}`}>{children}</div>}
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

/* A white card in an outer shell, like a plan card: the shell's head carries the plan. */
function CheckoutCard({ side, shell, name, above, id, children, outcome }) {
  return (
    <div {...side.attrs} className={`flex flex-col rounded-3xl p-2 ${shell}`}>
      <div className="flex min-h-[60px] items-center justify-center pb-2">{above}</div>
      <div id={id} className="flex flex-1 flex-col rounded-2xl bg-white p-2">
        <div className="px-3 pt-4 sm:px-5 sm:pt-5">
          <h3 className={`mb-0 flex min-h-[32px] items-center font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] ${side.name}`}>{name}</h3>
          <p className={`mt-1 text-sm ${side.body}`}>30-min consultation · Thu, 4:30&nbsp;PM</p>
        </div>
        <div className="flex-1 px-3 py-4 sm:px-5">{children}</div>
        {outcome}
      </div>
    </div>
  );
}

/* The foot of each checkout: the one result that matters, in big type. */
// `also` is a second result; the side without one reserves its height so both boxes stay level.
function Outcome({ side, label, value, also, children }) {
  return (
    <div className={`h-full rounded-md px-4 py-5 sm:px-5 sm:py-6 ${side.tint}`}>
      <p className={`text-sm font-medium ${side.body}`}>{label}</p>
      <p className={`mt-2 font-display text-[clamp(2.25rem,4.4vw,3.25rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${side.name}`}>{value}</p>
      {also && <p className={`mt-3 text-sm font-semibold [text-wrap:balance] ${side.title}`}>{also}</p>}
      <p className={`text-[13px] ${also ? 'mt-2 md:min-h-[5.3rem] lg:min-h-[4rem]' : 'mt-3 md:min-h-[8.3rem] lg:min-h-[5.75rem]'} leading-relaxed [text-wrap:balance] ${side.body}`}>{children}</p>
    </div>
  );
}

function TwoCheckouts() {
  const [plan, setPlan] = useState('standard'); // deterministic first paint (prerender-safe)
  const cal = { ...SIDES.cal, name: SIDES.cal.title };
  const mt = { ...SIDES.mt, name: 'text-maroon' };
  // Both panels share one grid cell, so switching never changes the card height.
  const panel = (key) => ({
    className: `[grid-area:1/1] transition-opacity duration-200 motion-reduce:transition-none ${plan === key ? 'opacity-100' : 'invisible opacity-0'}`,
    'aria-hidden': plan !== key,
  });
  return (
    <div className="mt-10 grid gap-6 md:grid-cols-2 lg:mt-14">
      <CheckoutCard
        side={cal}
        shell={cal.tint}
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
                className={`min-h-[44px] flex-1 rounded-full px-2 text-xs font-semibold transition duration-150 active:translate-y-px motion-reduce:transition-none sm:text-sm md:text-xs lg:text-sm ${FOCUS} ${plan === p.key ? cal.head : `${cal.title} hover:bg-[color:var(--rival-tint)]`}`}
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
        <div className="grid">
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
        shell="[background:var(--look-dusk)]"
        name="Meeticulous"
        above={<p className="text-center text-base font-semibold text-white">On {FREE_PLAN.name} or {PREMIUM_PLAN.name}</p>}
        outcome={(
          <Outcome side={mt} label={`Indicative payout, on ${PREMIUM_PLAN.name}`} value={EXAMPLE_PAYOUT} also={`On ${FREE_PLAN.name}: ${EXAMPLE_PAYOUT_FREE}. The ${COMMISSION.free} covers everything`}>
            Of the {inr(EXAMPLE_PRICE)} on {PREMIUM_PLAN.name}, after a payment charge of {PRICES.gatewayFull} and {PRICES.tds} TDS with your PAN on file ({PRICES.tdsNoPan} without). {PRICES.tcs} TCS also comes off if you&rsquo;re GST-registered.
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

export default function Checkouts() {
  return (
    <section id="checkouts" aria-labelledby="checkouts-title" className={`scroll-mt-20 bg-neutral-100 px-3 py-14 sm:px-8 sm:py-20 lg:py-24 ${INSET}`}>
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-[720px] px-2 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-maroon">Same booking, two checkouts</p>
          <h2 id="checkouts-title" className={`mt-4 [text-wrap:balance] ${TITLE}`}>Can clients pay by UPI on Calendly?</h2>
          <p className="mt-5 text-base leading-relaxed text-neutral-700 [text-wrap:balance] lg:text-lg lg:leading-relaxed">
            No. <a href={CALENDLY_UPI_REPLY.url} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-maroon underline underline-offset-4">Calendly&rsquo;s community manager confirmed it</a> in {CALENDLY_UPI_REPLY.date}. On Calendly Standard your client pays through Stripe or PayPal, and on the free plan there&rsquo;s no payment step. On Meeticulous they pay by UPI or card while booking. Here&rsquo;s one 30-minute booking on each.
          </p>
        </div>
        <TwoCheckouts />
        <div className="mt-10 flex flex-col items-center px-2 text-center lg:mt-12">
          <StartFree />
          <p className="mt-4 text-sm font-medium text-ink [text-wrap:balance]">Take UPI on the {FREE_PLAN.name} plan, at ₹0 a month.</p>
          <p className="mt-6 max-w-md text-xs leading-relaxed text-neutral-700 [text-wrap:balance]">Illustration of what a client sees. Calendly steps are based on its pricing page; amounts are an example.</p>
        </div>
      </div>
    </section>
  );
}
