// /compare/calendly-alternative: our two plans, then every fee.
// Prices, commission and features come from data/plans.js and must agree with the table (ROWS) above.

import { Link } from 'react-router-dom';
import { Check, ShieldCheck } from 'lucide-react';
import { GATEWAY_FEE_PCT, PRICES, FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from '../../../data/plans';
import { inr, COMMISSION, BOOKING_FEE, EXAMPLE_PRICE, EXAMPLE_PAYOUT, EXAMPLE_PAYOUT_FREE, TITLE, INSET, FOCUS } from './shared';

const PLANS = [
  {
    plan: FREE_PLAN,
    commission: COMMISSION.free,
    commissionNote: 'Payment charge, GST, TDS & TCS included',
    goods: `${STARTER_GOODS_COMMISSION_PCT}%`,
    intro: 'What you get:',
    features: ['Unlimited paid services & bookings', 'UPI and cards through Razorpay', 'WhatsApp reminders for your first 14 days of bookings, then email'],
  },
  {
    plan: PREMIUM_PLAN,
    main: true,
    note: `or ${inr(PREMIUM_PLAN.yearly)} a year, GST included`,
    commission: COMMISSION.premium,
    commissionNote: 'You pay the payment charge and tax',
    goods: `${PRO_GOODS_COMMISSION_PCT}%`,
    intro: PREMIUM_PLAN.intro,
    features: ['WhatsApp reminders on every booking', 'Guests reschedule themselves', 'Client CRM: every client, full history & export'],
  },
];

const FEES = [
  [inr(BOOKING_FEE), `Clients pay this per paid appointment of ${PRICES.feeFloor}+, GST included`],
  [EXAMPLE_PAYOUT_FREE, `You get this from ${inr(EXAMPLE_PRICE)} on ${FREE_PLAN.name}. The ${COMMISSION.free} covers the payment charge, GST, TDS and TCS`],
  [EXAMPLE_PAYOUT, `You get this from ${inr(EXAMPLE_PRICE)} on ${PREMIUM_PLAN.name}, after the payment charge and TDS`],
  [PRICES.gateway, `Payment charge on ${PREMIUM_PLAN.name} (Razorpay's ${GATEWAY_FEE_PCT}% plus 18% GST), at cost. TDS is ${PRICES.tds} with your PAN on file, ${PRICES.tdsNoPan} without, plus ${PRICES.tcs} TCS if GST-registered`],
];

const LINK = `inline-flex min-h-[44px] items-center rounded-md font-semibold text-maroon underline decoration-2 underline-offset-4 ${FOCUS}`;

/* A white card in a shell; the shell's top strip says who the plan is for. */
function PlanCard({ plan, main, note, commission, commissionNote, goods, intro, features }) {
  return (
    <div className={`flex flex-col rounded-3xl p-2 ${main ? '[background:var(--look-dusk)]' : 'bg-white/60'}`}>
      <p className={`px-4 pb-3 pt-2 text-center text-sm font-semibold ${main ? 'text-white' : 'text-maroon'}`}>{plan.persona.title}</p>
      <div className="flex-1 rounded-2xl bg-white p-6 sm:p-8 md:p-6 lg:p-9">
        <h3 className="mb-0 font-display text-[clamp(1.6rem,2.6vw,2rem)] font-extrabold leading-tight tracking-[-0.03em] text-maroon">{plan.name}</h3>
        <p className="mt-5 flex flex-wrap items-end gap-x-2.5 gap-y-1">
          <span className="font-display text-[clamp(3rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-ink">{inr(plan.monthly)}</span>
          <span className="pb-1 text-base font-medium text-ink">a month</span>
        </p>
        {/* Side by side, a plan without a note keeps the line so both commission boxes start level. */}
        <p className="mt-3 text-sm leading-relaxed text-neutral-700 empty:hidden md:min-h-[1.625em] md:empty:block">{note}</p>
        <dl className="mt-6 rounded-md bg-blush px-4 text-sm text-ink lg:px-5">
          {[['Commission on appointments', commission, commissionNote], ['On products, courses & memberships', goods, 'Payment charge, GST, TDS & TCS included']].map(([label, pct, included]) => (
            <div key={label} className="grid min-h-[56px] grid-cols-[1fr_auto] content-center items-center gap-x-3 gap-y-1 border-b-2 border-pink-300 py-3 last:border-0">
              <dt className="leading-snug">{label}</dt>
              <dd className="min-w-14 text-right font-display text-2xl font-extrabold leading-none tracking-[-0.03em] tabular-nums text-maroon">{pct}</dd>
              {included && <dd className="col-span-2 text-xs leading-snug text-neutral-700">{included}</dd>}
            </div>
          ))}
        </dl>
        <p className="mt-6 text-sm font-semibold text-ink">{intro}</p>
        <ul className="mt-4 space-y-3.5">
          {features.map((text) => (
            <li key={text} className="flex items-start gap-3 text-[15px] leading-relaxed text-ink">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-maroon text-white"><Check size={14} strokeWidth={3} aria-hidden /></span>
              <span className="[text-wrap:pretty]">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Fees() {
  return (
    <section id="fees" aria-labelledby="fees-title" className={`scroll-mt-20 bg-neutral-100 px-3 py-14 sm:px-8 sm:py-20 lg:py-24 ${INSET}`}>
      <div className="mx-auto max-w-5xl">
        <h2 id="fees-title" className={`${TITLE} mx-auto max-w-3xl text-center [text-wrap:balance]`}>Every fee, in plain numbers</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:mt-14">
          {PLANS.map((p) => <PlanCard key={p.plan.slug} {...p} />)}
        </div>
        {/* Appointments only: on products, courses and memberships the commission covers these on both plans. */}
        <h3 className="mx-2 mb-0 mt-12 border-b-2 border-pink-300 pb-4 font-display text-xl font-extrabold tracking-[-0.02em] text-maroon sm:mx-0 lg:mt-16">Fees on appointments</h3>
        <dl className="mx-2 mt-7 grid grid-cols-2 gap-x-5 gap-y-9 sm:mx-0 sm:gap-x-8 lg:grid-cols-4">
          {FEES.map(([figure, text]) => (
            <div key={figure} className="flex flex-col-reverse justify-end gap-3">
              <dt className="text-sm leading-relaxed text-neutral-700 [text-wrap:balance]">{text}</dt>
              <dd className="font-display text-[clamp(2rem,3.6vw,2.75rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-maroon">{figure}</dd>
            </div>
          ))}
        </dl>
        {/* Every claim here is on /security. Change both together. */}
        <div className="mt-12 flex flex-col gap-4 rounded-2xl bg-white p-6 sm:flex-row sm:gap-6 sm:p-8 lg:mt-14">
          <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-blush text-maroon"><ShieldCheck size={26} /></span>
          <div>
            <h3 className="mb-0 font-display text-xl font-extrabold leading-snug tracking-[-0.02em] text-maroon">Is your money and data safe?</h3>
            <p className="mb-0 mt-2 text-pretty text-base leading-relaxed text-neutral-700">
              Your clients pay through Razorpay, so their card details and UPI PIN never reach us. We verify each payment before confirming the booking, encrypt your PAN and bank account number, and never sell your data.
            </p>
            <p className="mb-0 mt-3 text-[15px]"><Link to="/security" className={LINK}>How we protect your money and data</Link></p>
          </div>
        </div>
        <p className="mt-8 text-center text-[15px] text-neutral-700 lg:mt-10">
          <Link to="/host-fees" className={LINK}>See every host fee</Link> or read <Link to="/features/payments" className={LINK}>how payments work</Link>.
        </p>
      </div>
    </section>
  );
}
