// /compare/calendly-alternative: closing call to action over a strip of picture panels.

import { FREE_PLAN } from '../../../data/plans';
import { inr, COMMISSION, DS, TITLE, StartFree } from './shared';

// [official illustration, label, panel, picture, label]. Decoration only: the words above carry
// the message. The side pictures sit against the middle panel, so they show whole from 1280px;
// below that the side panels are a plain peek, without pictures or labels cut in half.
const PANELS = [
  ['availability-light', 'Your weekly hours', 'justify-end bg-blush pr-7', 'w-[224px] max-xl:hidden', 'right-6 max-xl:hidden'],
  ['payment-dark', 'UPI when they book', 'justify-center [background:var(--look-dusk)]', 'w-[62%] max-w-[360px]', 'left-4 sm:left-6'],
  ['reminder-light', 'Booking reminders', 'justify-start bg-blush pl-7', 'w-[224px] max-xl:hidden', 'left-6 max-xl:hidden'],
];

export default function FinalCta() {
  return (
    <section id="start" aria-labelledby="start-title" className="overflow-hidden pb-14 pt-4 sm:pb-20 lg:pb-24">
      <div className="mx-auto max-w-[760px] px-5 text-center">
        <h2 id="start-title" className={TITLE}>Let clients pay by UPI when they book</h2>
        <p className="mx-auto mt-5 max-w-[560px] text-base leading-relaxed text-neutral-700 [text-wrap:balance] lg:text-lg lg:leading-relaxed">
          {FREE_PLAN.name} is {inr(FREE_PLAN.monthly)} a month, with a {COMMISSION.free} commission on paid appointments, payment charge and tax included. Sign in with Google, add your services and share your link.
        </p>
        <div className="mt-8"><StartFree /></div>
      </div>
      {/* Three wide panels with the middle one centred; its neighbours run off the edges up to about 2000px. */}
      <div aria-hidden className="relative left-1/2 mt-12 flex w-max -translate-x-1/2 gap-3 sm:gap-6 lg:mt-16">
        {PANELS.map(([art, label, panel, picture, tag]) => (
          <div key={art} className={`relative flex h-[260px] w-[300px] items-center overflow-hidden rounded-3xl sm:h-[320px] sm:w-[540px] lg:h-[384px] lg:w-[656px] ${panel}`}>
            <img src={`${DS}/04-illustrations/mt-illo-${art}.svg`} alt="" width="240" height="160" loading="lazy" className={`h-auto ${picture}`} />
            <span className={`absolute bottom-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-maroon sm:bottom-6 ${tag}`}>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
