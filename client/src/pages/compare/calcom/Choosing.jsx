// /compare/cal-com-alternative: "Which one fits your work?", the comparison introduction.
//
// Layout follows cal.com's story section (headline and stacked, selectable cards on the left,
// one tall picture on the right that changes with the card). Every reason is always readable;
// choosing one only opens its detail and swaps the picture. Cal.com's reasons get the same
// heading level and their own panel: this section has to be fair to both.

import { useState } from 'react';
import { BookOpen, CalendarCheck, Check, CreditCard, Download, IdCard, Landmark, Smartphone, UserRound } from 'lucide-react';
import {
  FREE_PLAN, PREMIUM_PLAN, PLATFORM_FEE_INR, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
} from '../../../data/plans';
import { NOT_YET } from '../../../data/competitors';
import Scene from './Scene';
import { inr, FOCUS, TITLE, H3, SECTION, COLUMN } from './shared';

const BIG = 'font-display text-[clamp(2.5rem,5vw,3.5rem)] font-extrabold leading-none tracking-[-0.04em] text-maroon';

function Row({ icon: Icon, children, note }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-maroon"><Icon size={20} aria-hidden="true" /></span>
      <span className="font-medium text-ink">{children}</span>
      {note && <span className="ml-auto text-right text-sm text-neutral-600">{note}</span>}
    </li>
  );
}

/* ── One picture per reason ── */
const UpiPicture = () => (
  <>
    <p className="flex items-center gap-2 text-sm font-medium text-neutral-700"><span className="h-2.5 w-2.5 rounded-full bg-pink" />Paid by UPI</p>
    <p className={`mt-3 ${BIG}`}>{inr(1000 + PLATFORM_FEE_INR)}</p>
    <ul className="mt-5 divide-y-2 divide-neutral-200 border-t-2 border-neutral-200">
      <Row icon={CalendarCheck} note="Thu, 4:30 PM">Consultation</Row>
      <Row icon={Smartphone} note="At booking">Paid</Row>
    </ul>
  </>
);
const BankPicture = () => (
  <>
    <p className="text-sm font-medium text-neutral-700">From booking to bank</p>
    <ul className="mt-3 divide-y-2 divide-neutral-200">
      <Row icon={UserRound}>Your client pays in rupees</Row>
      <Row icon={CreditCard}>Razorpay takes the payment</Row>
      <Row icon={Landmark}>The payout reaches your bank</Row>
    </ul>
  </>
);
const SellPicture = () => (
  <>
    <p className="text-sm font-medium text-neutral-700">On one page</p>
    <ul className="mt-3 divide-y-2 divide-neutral-200">
      <Row icon={CalendarCheck}>Appointments</Row>
      <Row icon={Download}>Digital products</Row>
      <Row icon={BookOpen}>Courses</Row>
      <Row icon={IdCard}>Memberships</Row>
    </ul>
  </>
);
const PlanPicture = () => (
  <>
    <p className="text-sm font-medium text-neutral-700">{PREMIUM_PLAN.name}</p>
    <p className={`mt-3 ${BIG}`}>{inr(PREMIUM_PLAN.monthly)}</p>
    <p className="mt-2 text-neutral-700">a month, GST included</p>
    <p className="mt-5 border-t-2 border-neutral-200 pt-4 font-medium text-ink">{FREE_PLAN.name} is {inr(FREE_PLAN.monthly)}</p>
  </>
);

// [reason, detail, picture, scene]. Each scene has its domain's mascot (BRAND_RULES): Pal =
// bookings, Rupy = money, Ankur = grow, Tara = Pro. Only the open one is visible.
const US = [
  ['Your clients want to pay by UPI when they book.', 'UPI and cards through Razorpay, on both plans.', UpiPicture, 'upi'],
  ['You want to be paid in rupees, with no Stripe or PayPal account to open.', 'Payouts go to your bank account.', BankPicture, 'bank'],
  ['You sell digital products, courses or memberships beside your appointments.', `On both plans, with ${STARTER_GOODS_COMMISSION_PCT}% commission on ${FREE_PLAN.name} and ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}.`, SellPicture, 'sell'],
  ['You want your subscription billed in rupees with GST included.', `${PREMIUM_PLAN.name} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year.`, PlanPicture, 'plan'],
];
const THEM = [
  'You work alone, need scheduling only, and want it free with no usage limits.',
  'You run a team and want per-user team plans.',
  'You already take payments through Stripe or PayPal.',
];

export default function Choosing() {
  const [open, setOpen] = useState(0);
  return (
    <section aria-labelledby="choosing" className={SECTION}>
      <div className={COLUMN}>
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
          <div className="flex flex-col">
            <h2 id="choosing" className={`max-w-[560px] ${TITLE}`}>
              Which one fits your work?
            </h2>
            <h3 className={`mt-8 ${H3}`}>Choose Meeticulous if</h3>
            <ul className="mt-4 space-y-2">
              {US.map(([reason, detail], i) => {
                const on = open === i;
                return (
                  <li key={reason}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setOpen(i)}
                      className={`block w-full rounded-xl border-2 px-5 py-4 text-left transition-colors duration-150 motion-reduce:transition-none sm:px-6 sm:py-5 ${FOCUS} ${on ? 'border-maroon bg-white' : 'border-transparent bg-neutral-100 hover:bg-blush'}`}
                    >
                      <span className={`block font-semibold leading-snug ${on ? 'text-maroon' : 'text-ink'}`}>{reason}</span>
                      <span className={`mt-2 text-sm leading-relaxed text-neutral-700 ${on ? 'block' : 'hidden'}`}>{detail}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div aria-hidden="true" className="grid overflow-hidden rounded-3xl bg-blush p-3 sm:p-6 lg:min-h-[640px]">
            {US.map(([reason, , Picture, scene], i) => (
              <div
                key={reason}
                className={`flex flex-col gap-3 sm:gap-4 transition duration-200 ease-out [grid-area:1/1] motion-reduce:transition-none ${open === i ? 'opacity-100' : 'invisible translate-y-2 opacity-0'}`}
              >
                {/* The card takes the spare height, so the picture stays put when the reason changes. */}
                <div className="flex-1 rounded-xl bg-white p-5 sm:p-8"><Picture /></div>
                <Scene name={scene} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-3xl bg-white p-6 sm:p-10 lg:mt-16">
          <h3 className={H3}>Choose Cal.com if</h3>
          <p className="mt-3 max-w-3xl leading-relaxed text-neutral-700">{NOT_YET}</p>
          <ul className="mt-6 grid gap-5 md:grid-cols-3 md:gap-8">
            {THEM.map((reason) => (
              <li key={reason} className="flex gap-3 border-t-2 border-neutral-200 pt-5 leading-relaxed text-ink">
                <Check size={20} className="mt-0.5 shrink-0 self-start text-ink" aria-hidden="true" />
                {reason}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
