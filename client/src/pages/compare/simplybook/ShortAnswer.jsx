// "The short answer" on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 2).
//
// Layout follows simplybook.me's feature section: centred heading on a tinted ground, then
// white cards in two columns. Both cards carry the same weight: this is a verdict, not a push.

import { Check } from 'lucide-react';
import { SELL_MORE } from '../../../data/competitors';
import { CAP, SB } from './facts';
import { PlanMark, SECTION, TITLE } from './shared';

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ further down.
// Two halves, so each starts on its own line at every width.
const SHORT_ANSWER = [
  `Over ${CAP} bookings a month, or clients pay by UPI? Pick Meeticulous.`,
  `Under ${CAP} and want no commission? Pick ${SB.name}.`,
];

const PICK_SB = [
  `You stay under ${CAP} bookings a month`,
  'You need a specific international gateway',
  'You want no commission on bookings',
];
const PICK_BAS = [
  `You get more than ${CAP} bookings a month`,
  'Clients pay by UPI at booking',
  SELL_MORE,
];

function PickCard({ id, title, items, ours }) {
  return (
    <div className="rounded-xl bg-white p-6 sm:p-8">
      <span className={`grid h-12 w-12 place-items-center rounded-md ${ours ? 'bg-blush' : 'bg-cream'}`}>
        <PlanMark ours={ours} />
      </span>
      <h3 id={id} className="mb-0 mt-5 text-lg font-semibold leading-snug text-ink sm:text-xl">{title}</h3>
      <ul role="list" aria-labelledby={id} className="mt-3 divide-y divide-[color:var(--border-1)]">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-3 text-pretty py-3.5 text-base leading-6 text-ink last:pb-0">
            <Check size={20} className={`mt-0.5 shrink-0 ${ours ? 'text-maroon' : 'text-ink'}`} aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ShortAnswer() {
  return (
    <section id="short-answer" aria-labelledby="short-answer-title" className={`bg-cream ${SECTION}`}>
      <h2 id="short-answer-title" className={TITLE}>The short <span className="text-rose">answer</span></h2>
      <p className="mx-auto mt-5 max-w-[720px] text-balance text-center text-lg font-semibold leading-relaxed text-ink sm:text-xl sm:leading-relaxed">
        <span className="block">{SHORT_ANSWER[0]} </span>
        <span className="block">{SHORT_ANSWER[1]}</span>
      </p>
      <div className="mx-auto mt-10 grid max-w-[1080px] gap-6 md:grid-cols-2 lg:mt-12">
        <PickCard id="pick-simplybook" title={`Pick ${SB.name} if…`} items={PICK_SB} />
        <PickCard id="pick-meeticulous" title="Pick Meeticulous if…" items={PICK_BAS} ours />
      </div>
    </section>
  );
}
