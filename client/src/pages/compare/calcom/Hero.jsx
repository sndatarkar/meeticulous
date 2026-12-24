// /compare/cal-com-alternative: hero.
//
// Layout follows cal.com's own hero (centred headline with small product chips set between
// the words, then a wide panel holding a product window). Everything in it is Meeticulous:
// our type, colours, the page's one ee thread and a drawing of our booking page.
//
// The chips are drawn with CSS content (data-text), so the h1 text stays exactly
// "Cal.com alternative for India" for search engines and screen readers.

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, ChevronRight, Clock, Video, Wallet } from 'lucide-react';
import { FREE_PLAN, PREMIUM_PLAN, PLATFORM_FEE_INR, REMINDER_TIMES } from '../../../data/plans';
import { inr, FOCUS } from './shared';


// The example booking. The guest pays the host's price plus the Platform Fee (/host-fees).
const PRICE = 1000;
const TOTAL = PRICE + PLATFORM_FEE_INR;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const PHONE_FROM = 2; // phones show Wed to Fri
// [time, one letter per day] o = open, b = booked, x = busy
const WEEK = [
  ['10:00 AM', 'bxobo'],
  ['12:00 PM', 'oobox'],
  ['4:30 PM', 'xbxoo'],
  ['6:00 PM', 'oxoob'],
];

// [icon, before paying, after paying]. Both happen on every plan.
const NEXT = [
  [Video, 'Google Meet link', 'Google Meet link sent'],
  [BellRing, `Reminders ${REMINDER_TIMES}`, `Reminders set for ${REMINDER_TIMES}`],
];

const CHIP = 'relative -top-[0.08em] mr-[0.18em] inline-flex h-[0.8em] items-center gap-[0.12em] rounded-sm px-[0.2em] align-middle sm:rounded-md';
const CHIP_TEXT = 'font-sans text-[max(0.25em,12px)] font-semibold leading-none tracking-normal before:content-[attr(data-text)]';

function Headline() {
  return (
    <h1 id="page-title" className="mx-auto mb-0 mt-6 max-w-[980px] text-balance font-display text-[clamp(2.625rem,6.6vw,5rem)] font-extrabold leading-[1.08] tracking-[-0.04em] text-maroon">
      Cal.com{' '}
      <span aria-hidden="true" className={`${CHIP} bg-maroon text-white`}>
        <span className="h-[0.16em] w-[0.16em] rounded-full bg-pink" />
        <span data-text="Thu 4:30" className={CHIP_TEXT} />
      </span>
      alternative for{' '}
      <span aria-hidden="true" className={`${CHIP} bg-blush text-maroon`}>
        <Check className="h-[0.3em] w-[0.3em]" strokeWidth={3} />
        <span data-text="UPI" className={CHIP_TEXT} />
      </span>
      India
    </h1>
  );
}

function Cell({ state, day, time, picked, paid, onPick }) {
  const base = 'relative flex min-h-[52px] w-full items-center justify-center rounded-md border-2 px-1 text-xs font-semibold lg:min-h-[60px]';
  if (state === 'x') {
    return (
      <div className={`${base} border-[color:var(--slot-line)] [background:repeating-linear-gradient(135deg,var(--neutral-100)_0_6px,transparent_6px_12px)]`}>
        <span className="sr-only">{day}, {time}, busy</span>
      </div>
    );
  }
  if (state === 'b' || (picked && paid)) {
    return (
      <div className={`${base} border-maroon bg-maroon text-white ${picked && paid ? '[box-shadow:0_0_0_2px_var(--mt-white),0_0_0_5px_var(--mt-rose)]' : ''}`}>
        <span className="sr-only">{day}, {time}, </span>
        <span aria-hidden="true" className="mr-1.5 h-2 w-2 shrink-0 rounded-full bg-pink" />
        Booked
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={`${day}, ${time}`}
      onClick={onPick}
      className={`${base} text-maroon transition-colors duration-150 active:translate-y-px motion-reduce:transition-none ${FOCUS} ${picked ? 'border-rose bg-blush [box-shadow:inset_0_0_0_1px_var(--mt-rose)]' : 'border-pink-300 bg-pink-100 hover:border-rose hover:bg-blush'}`}
    >
      {time}
    </button>
  );
}

function BookingExample() {
  const [pick, setPick] = useState({ day: 3, row: 2 }); // Thu, 4:30 PM: deterministic first paint (prerender-safe)
  const [paid, setPaid] = useState(false);
  const when = `${DAYS[pick.day]}, ${WEEK[pick.row][0]}`;
  const choose = (day, row) => { setPick({ day, row }); setPaid(false); };

  return (
    <div
      role="group"
      aria-label="Example Meeticulous booking page"
      className="relative mx-auto max-w-7xl overflow-hidden rounded-xl bg-maroon p-3 sm:rounded-3xl sm:p-8 xl:px-12 xl:pb-12 xl:pt-16"
    >
      <img src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" width="820" height="101" className="absolute right-[-250px] top-3 hidden h-[106px] w-auto max-w-none xl:block" />
      <div className="relative xl:grid xl:grid-cols-[1fr_308px] xl:items-start">
        <div className="overflow-hidden rounded-lg bg-white">
          <div aria-hidden="true" className="flex h-11 items-center gap-3 border-b-2 border-neutral-200 bg-neutral-100 px-4">
            <span className="flex gap-1.5">
              {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-neutral-300" />)}
            </span>
            <span className="flex h-7 min-w-0 flex-1 items-center rounded-full bg-white px-4 text-xs text-neutral-600 sm:max-w-sm">meeticulous.com/your-name</span>
          </div>

          <div className="grid md:grid-cols-[184px_1fr] lg:grid-cols-[232px_1fr]">
            <div className="flex flex-col border-b-2 border-neutral-200 p-5 md:border-b-0 md:border-r-2 lg:p-7">
              <img src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" width="56" height="56" className="hidden h-14 w-14 md:block" />
              <p className="font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-ink md:mt-5 md:text-xl lg:text-2xl">Consultation</p>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-neutral-700 md:flex-col">
                <li className="flex items-center gap-2"><Clock size={16} className="text-maroon" aria-hidden="true" />30 min</li>
                <li className="flex items-center gap-2"><Video size={16} className="text-maroon" aria-hidden="true" />Google Meet</li>
                <li className="flex items-center gap-2"><Wallet size={16} className="text-maroon" aria-hidden="true" />{inr(PRICE)}</li>
              </ul>
              <div className="mt-auto hidden pt-6 md:block">
                <p className="text-xs font-medium text-neutral-600">Ways to pay</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  <span className="mt-badge mt-badge--brand">UPI</span>
                  <span className="mt-badge mt-badge--brand">Card</span>
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 lg:p-7">
              <p className="text-base font-semibold text-ink">Pick a time</p>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {DAYS.map((day, d) => (
                  <div key={day} className={`min-w-0 flex-col gap-2 ${d < PHONE_FROM ? 'hidden sm:flex' : 'flex'}`}>
                    <p className="text-center text-xs font-medium text-neutral-600">{day}</p>
                    {WEEK.map(([time, states], r) => (
                      <Cell
                        key={time}
                        state={states[d]}
                        day={day}
                        time={time}
                        picked={pick.day === d && pick.row === r}
                        paid={paid}
                        onPick={() => choose(d, r)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:relative xl:-ml-3 xl:mt-16 xl:grid-cols-1 xl:content-start">
          <div className="rounded-lg bg-white p-5 [box-shadow:var(--shadow-lg)]">
            <div aria-live="polite">
              <p className="flex items-center gap-2 text-sm font-medium text-neutral-700">
                {paid && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-pink" />}
                {paid ? 'Booked and paid' : 'Your booking'}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-ink">{when}</p>
            </div>
            <dl className="mt-4 space-y-1.5 text-sm text-neutral-700">
              <div className="flex justify-between gap-3"><dt>Consultation</dt><dd className="tabular-nums">{inr(PRICE)}</dd></div>
              <div className="flex justify-between gap-3"><dt>Platform Fee, GST included</dt><dd className="tabular-nums">{inr(PLATFORM_FEE_INR)}</dd></div>
              <div className="flex justify-between gap-3 border-t-2 border-neutral-200 pt-2 font-semibold text-ink"><dt>{paid ? 'Paid by UPI' : 'Total'}</dt><dd className="tabular-nums">{inr(TOTAL)}</dd></div>
            </dl>
            <button type="button" onClick={() => setPaid(!paid)} className={`mt-btn mt-btn--block mt-4 ${paid ? 'mt-btn--secondary' : ''}`}>
              {paid ? 'Start again' : `Pay ${inr(TOTAL)} by UPI`}
            </button>
          </div>
          <div className="rounded-lg bg-maroon-dark p-5 text-white">
            <p className="text-sm font-semibold">{paid ? 'Done for you' : 'After payment'}</p>
            <ul className="mt-3 space-y-3 text-sm">
              {NEXT.map(([Icon, before, after]) => (
                <li key={before} className="flex items-start gap-3">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200 motion-reduce:transition-none ${paid ? 'bg-pink text-maroon-dark' : 'bg-maroon text-pink'}`}>
                    {paid ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : <Icon size={16} aria-hidden="true" />}
                  </span>
                  <span className="pt-1.5 leading-snug">{paid ? after : before}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-white sm:text-left sm:text-base xl:absolute xl:bottom-12 xl:left-12 xl:mt-0">
        Try it: pick a time, then pay. No money moves in this example.
      </p>
    </div>
  );
}

export default function Hero() {
  return (
    <section aria-labelledby="page-title" className="px-3 pt-10 sm:px-6 sm:pt-16 lg:pt-20">
      <div className="mx-auto max-w-5xl px-2 text-center">
        <nav aria-label="Breadcrumb" className="text-sm">
          <ol className="flex flex-wrap items-center justify-center gap-2">
            <li><Link to="/" className="-my-3 inline-block py-3">Home</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li><Link to="/compare" className="-my-3 inline-block py-3">Compare</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li aria-current="page" className="font-semibold text-maroon">Cal.com alternative</li>
          </ol>
        </nav>
        <Headline />
        <p className="mx-auto mt-6 max-w-[720px] text-pretty text-base leading-relaxed text-ink sm:text-lg">
          Cal.com is free for one person and takes booking payments through Stripe, PayPal or Cal Pay. Meeticulous is built for professionals in India: clients pay by UPI or card when they book, and plans are priced in rupees with GST included.
        </p>
        <div className="mx-auto mt-8 grid max-w-[560px] gap-3 sm:grid-cols-2 sm:gap-4">
          <Link to="/become-a-host" className="mt-btn mt-btn--l hover:text-white hover:no-underline">Start free</Link>
          <a href="#comparison" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">Compare side by side</a>
        </div>
        <p className="mt-4 text-sm text-neutral-700">
          {inr(FREE_PLAN.monthly)} on {FREE_PLAN.name}. {inr(PREMIUM_PLAN.monthly)} a month on {PREMIUM_PLAN.name}.
        </p>
      </div>
      <div className="mt-10 sm:mt-14 lg:mt-20"><BookingExample /></div>
    </section>
  );
}
