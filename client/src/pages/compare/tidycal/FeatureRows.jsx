// /compare/tidycal-alternative, section 5: three things Meeticulous does, each beside a piece of the product.
// The checkout and the reminders show the same example booking, so their dates have to agree.

import { Bell, CalendarDays, CirclePlay, CreditCard, IdCard, Smartphone } from 'lucide-react';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL, REMINDER_TIMES,
} from '../../../data/plans';
import { DS, GUTTER, STARTER_WHATSAPP_DAYS, TITLE, inr, tidy } from './shared';
import './hero.css';

// Example prices for the mock-ups only.
const CALL_PRICE = 500;
const COURSE_PRICE = 1499;
const MEMBERSHIP_PRICE = 799;
const CALL_FEE = CALL_PRICE >= PLATFORM_FEE_FLOOR_INR ? PLATFORM_FEE_INR : 0;

const [DAY_BEFORE, HOUR_BEFORE] = REMINDER_TIMES.replace(' before', '').split(' and ');

// Written out in full: Tailwind's shadow utility reads a bare var() as a colour and draws nothing.
const SHADOW = '[box-shadow:var(--shadow-lg)]';
const CARD = `relative rounded-xl bg-[var(--bg-surface)] ${SHADOW}`;
const PAY_OPTION = 'flex items-center gap-2 rounded-md border-2 px-3 py-2.5 text-sm font-semibold';

function Checkout() {
  return (
    <>
      <div className="absolute inset-y-0 left-0 tc-shape--arch w-[76%] bg-maroon" />
      <img src="/about/mascot-rupy.png" alt="" width="400" height="400" loading="lazy" className="absolute left-[21%] top-4 w-[8.5rem]" />
      <div className={`${CARD} mb-6 ml-auto mt-[7rem] w-[19rem] max-w-[92%] rotate-[1.5deg] p-5`}>
        <p className="mb-0 font-semibold leading-snug text-ink">Career coaching call</p>
        <p className="mb-0 mt-1 text-[0.8125rem] text-[color:var(--fg-2)]">Tue 12 Jan, 10:30 am</p>
        <div className="mt-4 space-y-2 border-0 border-t border-solid border-[color:var(--border-1)] pt-4 text-sm text-[color:var(--fg-2)]">
          <div className="flex justify-between"><span>Price</span><span>{inr(CALL_PRICE)}</span></div>
          <div className="flex justify-between"><span>{PLATFORM_FEE_LABEL}</span><span>{inr(CALL_FEE)}</span></div>
          <div className="flex justify-between text-base font-semibold text-ink"><span>Total</span><span>{inr(CALL_PRICE + CALL_FEE)}</span></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <span className={`${PAY_OPTION} border-maroon bg-blush text-maroon`}><Smartphone size={18} />UPI</span>
          <span className={`${PAY_OPTION} border-[color:var(--border-1)] text-[color:var(--fg-2)]`}><CreditCard size={18} />Card</span>
        </div>
        <span className="mt-3 flex h-11 items-center justify-center rounded-full bg-maroon text-sm font-semibold text-white">Pay {inr(CALL_PRICE + CALL_FEE)}</span>
      </div>
    </>
  );
}

function Bubble({ when, time, children, className, chip, meta }) {
  return (
    <div className={`relative w-[17.5rem] max-w-[88%] rounded-xl p-5 ${SHADOW} ${className}`}>
      <p className="mb-0 flex items-center gap-2.5 text-sm font-semibold">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${chip}`}><Bell size={16} /></span>
        {when} before
      </p>
      <p className="mb-0 mt-3 text-pretty text-[0.9375rem] leading-relaxed">{children}</p>
      <p className={`mb-0 mt-2 text-right text-xs ${meta}`}>{time}</p>
    </div>
  );
}

// The product sends the same message both times (sendBookingReminder), so the sample does too.
const REMINDER_TEXT = 'Reminder: your career coaching call is on Tue 12 Jan at 10:30\u00a0am.';

function Reminders() {
  return (
    <>
      <div className="absolute inset-y-4 left-[6%] right-0 tc-shape--dome bg-rose" />
      <div className="relative flex flex-col gap-4 py-12">
        <Bubble when={DAY_BEFORE} time="Mon 11 Jan, 10:30 am" className="rotate-[-1.5deg] rounded-bl-sm bg-maroon-dark text-white" chip="bg-maroon text-white" meta="text-blush">
          {REMINDER_TEXT}
        </Bubble>
        <Bubble when={HOUR_BEFORE} time="Tue 12 Jan, 9:30 am" className="ml-auto mr-[6%] rotate-[1deg] rounded-bl-sm bg-[var(--bg-surface)] text-ink" chip="bg-blush text-maroon" meta="text-[color:var(--fg-2)]">
          {REMINDER_TEXT}
        </Bubble>
      </div>
    </>
  );
}

const SHELF = [
  [CalendarDays, 'Career coaching call', 'Appointment', inr(CALL_PRICE), 'per call', 'bg-maroon text-white'],
  [CirclePlay, 'Interview practice', 'Course', inr(COURSE_PRICE), 'one-time', 'bg-blush text-maroon'],
  [IdCard, 'Monthly mentoring', 'Membership', inr(MEMBERSHIP_PRICE), 'a month', 'bg-pink text-maroon-dark'],
];

function Storefront() {
  return (
    <>
      <div className="absolute inset-y-0 left-0 tc-shape--quarter w-[86%] bg-blush" />
      <div className={`${CARD} my-10 ml-auto w-[21.5rem] max-w-[94%] rotate-[-1.5deg] overflow-hidden`}>
        <div className="flex items-center gap-3 bg-maroon px-5 py-4 text-white">
          <img src={`${DS}/04-illustrations/mt-camcal-white.svg`} alt="" width="90" height="76" loading="lazy" className="w-10 shrink-0" />
          <div>
            <p className="mb-0 font-semibold leading-snug">Your page</p>
            <p className="mb-0 mt-0.5 text-[0.8125rem] text-blush">meeticulous.com/yourname</p>
          </div>
        </div>
        <div className="divide-y divide-[color:var(--border-1)] px-5 py-1.5">
          {SHELF.map(([Icon, name, type, price, unit, tone]) => (
            <div key={type} className="flex items-center gap-3 py-3.5">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-md ${tone}`}><Icon size={22} /></span>
              <div className="min-w-0">
                <p className="mb-0 text-sm font-semibold leading-snug text-ink">{name}</p>
                <p className="mb-0 mt-0.5 text-[0.8125rem] text-[color:var(--fg-2)]">{type}</p>
              </div>
              <div className="ml-auto shrink-0 text-right">
                <p className="mb-0 text-sm font-semibold leading-snug text-ink">{price}</p>
                <p className="mb-0 mt-0.5 text-xs text-[color:var(--fg-2)]">{unit}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const ROWS = [
  {
    overline: 'Payments',
    title: 'Clients pay by UPI when they book',
    text: `UPI and cards go through Razorpay, on both plans. Clients also pay a ${inr(PLATFORM_FEE_INR)} ${PLATFORM_FEE_LABEL} on appointments of ${inr(PLATFORM_FEE_FLOOR_INR)} or more.`,
    Visual: Checkout,
  },
  {
    overline: 'Reminders',
    title: 'Reminders arrive on WhatsApp',
    text: `Clients get a message ${REMINDER_TIMES} the appointment. ${FREE_PLAN.name} covers your first ${STARTER_WHATSAPP_DAYS} days of bookings, then reminders go by email. ${PREMIUM_PLAN.name} covers every booking.`,
    Visual: Reminders,
  },
  {
    overline: 'More to sell',
    title: 'Sell courses and memberships too',
    text: `Sell digital products, courses and memberships from the same page as your appointments. Commission on these is ${STARTER_GOODS_COMMISSION_PCT}% on ${FREE_PLAN.name} and ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}.`,
    Visual: Storefront,
  },
];

export default function FeatureRows() {
  return (
    <section className={`mt-16 overflow-x-clip bg-[var(--bg-surface)] py-16 sm:mt-20 sm:py-20 lg:mt-24 lg:py-24 ${GUTTER}`} aria-labelledby="features-heading">
      <div className="mx-auto max-w-[62rem]">
        <h2 id="features-heading" className={TITLE}>Built for how India books and pays</h2>
        <div className="mt-12 space-y-16 md:mt-16 lg:space-y-20">
          {ROWS.map(({ overline, title, text, Visual }) => (
            <div key={title} className="group grid items-center gap-8 md:grid-cols-2 md:gap-10 lg:gap-20">
              <div className="md:group-even:order-last">
                <p className="mt-overline mb-0 text-maroon">{overline}</p>
                <h3 className="mb-0 mt-3 text-balance font-display text-[1.625rem] font-extrabold leading-[1.2] tracking-[-0.02em] text-maroon lg:text-3xl">{title}</h3>
                <p className="mb-0 mt-4 max-w-[40ch] text-balance leading-relaxed text-[color:var(--fg-2)]">{tidy(text)}</p>
              </div>
              <div className="relative mx-auto w-full max-w-[26rem]" aria-hidden="true"><Visual /></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
