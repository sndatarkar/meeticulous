// "Plans and prices, side by side" on /compare/zoho-bookings-alternative (redesign step 5, 2026-12-23).
// Layout follows the zoho.com/bookings pricing page: a dark band runs behind the heading and the top
// half of three cards, the middle one tinted with a label on its top edge; the rest sits on cream.
// Below lg the cards wrap, so the band stops at a fixed height, half way down the first row.
// Enlarged text must not cut a price or cover a plan name: columns can shrink, price rows wrap,
// and the label on the edge keeps its size.

import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const PAD = 'px-5 sm:px-8 lg:px-10';
const CARD = 'relative flex flex-col rounded-xl border-2 p-6 sm:p-[30px]';
const NAME = 'mb-0 text-[21px] font-semibold leading-[1.3] text-ink lg:text-2xl lg:leading-[1.3]';

function OurPlan({ name, price, sub, label, points }) {
  return (
    <li className={`${CARD} ${label ? 'border-pink-300 bg-blush' : 'border-neutral-200 bg-white'}`}>
      <h3 className={NAME}>{name}</h3>
      {label && (
        <p className="absolute inset-x-0 -top-[18px] flex justify-center">
          <span className="rounded-full bg-pink px-[16px] py-[6px] text-[14px] font-semibold leading-normal text-maroon-dark">{label}</span>
        </p>
      )}
      <p className="mt-4 flex flex-wrap items-baseline gap-2">
        <span className="font-display text-[3rem] font-extrabold leading-none tracking-[-0.03em] text-maroon lg:text-[3.5rem]">{price}</span>
        <span className="text-[15px] text-ink">a month</span>
      </p>
      <p className="mt-2 text-[15px] text-muted">{sub}</p>
      <ul className={`mt-6 grid gap-3 border-t pt-6 text-[15px] leading-relaxed text-ink ${label ? 'border-pink-300' : 'border-neutral-200'}`}>
        {points.map((t) => (
          <li key={t} className="flex items-start gap-2.5"><Check size={20} aria-hidden className="mt-0.5 shrink-0 text-maroon" />{t}</li>
        ))}
      </ul>
    </li>
  );
}

function RivalPlans({ name, plans, note }) {
  return (
    <li className={`${CARD} border-neutral-200 bg-neutral-100 md:col-span-2 lg:col-span-1`}>
      <h3 className={NAME}>{name}</h3>
      <p className="mt-2 text-[15px] leading-normal text-muted">{note}</p>
      <dl className="mt-4 grid grid-cols-[minmax(0,1fr)] border-t border-neutral-300 pt-1 md:pt-2 lg:pt-1 flex-1 divide-y divide-neutral-300 md:grid-cols-3 md:gap-6 md:divide-y-0 lg:grid-cols-1 lg:gap-0 lg:divide-y">
        {plans.map((p) => (
          <div key={p.name} className="flex flex-wrap content-center items-baseline justify-between gap-x-4 py-4 md:content-start md:pb-0 lg:content-center lg:pb-4">
            <dt className="text-base font-semibold text-ink">{p.name}</dt>
            <dd className="font-display text-[1.75rem] font-extrabold leading-none tracking-[-0.03em] text-ink">{p.price}</dd>
            <dd className="mt-1.5 basis-full text-[15px] leading-normal text-ink">{p.line}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

// ours: [{ name, price, sub, points, label? }] · rival: { name, plans: [{ name, price, line }], note, source }
export default function PlanPrices({ ours, rival, fees, checked }) {
  return (
    <section id="plans" className="scroll-mt-20 bg-cream">
      <div className={`bg-maroon pb-12 pt-16 text-center lg:pb-[60px] lg:pt-[90px] ${PAD}`}>
        <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">Plans and prices, side by side</h2>
        <p className="mx-auto mt-4 max-w-[760px] text-[17px] leading-relaxed text-blush [text-wrap:balance] lg:max-w-[900px] lg:text-xl lg:leading-[1.6]">
          Meeticulous prices include GST. {rival.name} charges per user, with taxes extra.
        </p>
      </div>
      <div className={`relative ${PAD}`}>
        <span aria-hidden className="absolute inset-x-0 top-0 h-[180px] bg-maroon lg:h-1/2" />
        <ul className="relative mx-auto grid max-w-[1060px] grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-8 md:grid-cols-2 md:gap-y-5 lg:grid-cols-3">
          {ours.map((p) => <OurPlan key={p.name} {...p} />)}
          <RivalPlans {...rival} />
        </ul>
      </div>
      <div className={`mx-auto max-w-[1060px] pb-16 pt-8 text-center lg:pb-[90px] lg:pt-10 ${PAD}`}>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/pricing" className="mt-btn mt-btn--l hover:no-underline">See Meeticulous pricing</Link>
          <a href={rival.source} target="_blank" rel="noopener noreferrer nofollow" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">{rival.name} pricing page</a>
        </div>
        <p className="mx-auto mt-6 max-w-[760px] text-[15px] leading-relaxed text-ink [text-wrap:balance]">{fees}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{checked}</p>
      </div>
    </section>
  );
}
