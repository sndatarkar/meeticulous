// /compare/calendly-alternative: when Calendly is the better choice.
// Calendly's side, so the tiles wear its colours; the heading stays ours.

import { CalendarDays, CreditCard, Users } from 'lucide-react';
import { NOT_YET } from '../../../data/competitors';
import { FREE_PLAN } from '../../../data/plans';
import { CAL_FREE, SECTION, SIDES, TITLE } from './shared';

const BETTER = [
  { icon: CalendarDays, title: 'You only need free scheduling', body: `Calendly's free plan (${CAL_FREE}) has no payment step and charges no commission. If you never charge for sessions, it may be all you need. Meeticulous's ${FREE_PLAN.name} plan allows 2 free (₹0) services.` },
  { icon: CreditCard, title: 'Your clients pay by international card', body: "Calendly's paid plans take payment through Stripe or PayPal, which suits clients abroad who already pay that way." },
  { icon: Users, title: 'You book for a team', body: 'Calendly prices per seat and also lists a Teams plan for groups. Meeticulous is built for one host per account and has no multi-staff team accounts.' },
];

export default function BetterChoice() {
  const { cal } = SIDES;
  return (
    <section aria-labelledby="better-title" className={SECTION}>
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-[720px] text-center">
          <h2 id="better-title" className={`${TITLE} [text-wrap:balance]`}>When is Calendly the better choice?</h2>
          <p className="mt-5 text-base leading-relaxed text-neutral-700 lg:text-lg lg:leading-relaxed">{NOT_YET} Calendly is also the better pick when:</p>
        </div>
        {/* One wide tile, then two halves: the first reason is the longest. */}
        <ul {...cal.attrs} className="mt-10 grid gap-4 md:grid-cols-2 md:gap-6 lg:mt-14">
          {BETTER.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className={`flex flex-col gap-5 rounded-3xl p-6 sm:p-8 ${cal.tint} ${i === 0 ? 'md:col-span-2 md:flex-row md:items-center md:gap-8' : ''}`}>
              <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white ${cal.title} ${i === 0 ? 'md:h-[126px] md:w-[126px] md:rounded-xl' : ''}`}>
                <Icon aria-hidden className={`h-7 w-7 ${i === 0 ? 'md:h-12 md:w-12' : ''}`} />
              </span>
              <div>
                <h3 className={`mb-0 font-display text-[clamp(1.5rem,2.3vw,1.75rem)] font-extrabold leading-tight tracking-[-0.03em] [text-wrap:balance] ${cal.title}`}>{title}</h3>
                <p className={`mt-3 max-w-[640px] text-base leading-relaxed [text-wrap:pretty] ${cal.body}`}>{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
