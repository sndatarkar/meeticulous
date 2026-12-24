// /compare/tidycal-alternative, section 2: a maroon strip with three facts, flush under the hero.

import { FREE_PLAN, PREMIUM_PLAN, PRO_COMMISSION_PCT } from '../../../data/plans';
import { GUTTER, STARTER_WHATSAPP_DAYS, inr } from './shared';

const FACTS = [
  [inr(PREMIUM_PLAN.yearly), `a year for ${PREMIUM_PLAN.name}, GST included`],
  [`${PRO_COMMISSION_PCT}%`, `Meeticulous commission on appointments, on ${PREMIUM_PLAN.name}`],
  [`${STARTER_WHATSAPP_DAYS} days`, `of WhatsApp reminders on ${FREE_PLAN.name}, from your first booking`],
];

export default function FactBand() {
  return (
    <section className={`bg-maroon-dark py-4 text-center sm:py-6 ${GUTTER}`} aria-labelledby="facts-heading">
      <h2 id="facts-heading" className="sr-only">Meeticulous in three facts</h2>
      <dl className="mx-auto my-0 grid max-w-[64rem] divide-y divide-rose sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {FACTS.map(([figure, label]) => (
          <div key={label} className="py-5 sm:px-4 sm:py-1 lg:px-6">
            <dt className="font-display text-[clamp(2rem,3.6vw,2.75rem)] font-extrabold leading-none tracking-[-0.03em] text-white">{figure}</dt>
            <dd className="mx-auto mb-0 mt-2 max-w-[34ch] text-balance text-sm leading-normal text-blush">{label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
