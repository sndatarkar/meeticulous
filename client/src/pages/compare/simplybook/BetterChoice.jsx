// "Where SimplyBook.me is the better choice" on /compare/simplybook-alternative
// (docs/compare-simplybook-redesign.md, step 5).
//
// Layout follows simplybook.me's "Real people. Real help.": an inset tinted panel with a
// centred heading and circles either side, and white cards that overlap its lower edge.

import { BadgeCheck, CreditCard, Hourglass, Info } from 'lucide-react';
import { NOT_YET } from '../../../data/competitors';
import { CAP, SB, SB_FREE, TRIAL } from './facts';
import { SECTION, TITLE, glue } from './shared';
import '../simplybookComparison.css';

const BETTER = [
  {
    icon: BadgeCheck, title: 'A free plan, with no commission',
    body: `SimplyBook.me's free plan covers ${glue(SB_FREE)}, and SimplyBook.me takes no commission on bookings. If you stay under ${glue(`${CAP} bookings`)} a month, the free plan may be all you need.`,
  },
  {
    icon: CreditCard, title: 'More payment gateways',
    body: `It connects to ${SB.payments}. That helps if you already have one of those accounts, or take clients outside India.`,
  },
  {
    icon: Hourglass, title: `A ${TRIAL} trial of paid features`,
    body: `You can try its paid plans for ${glue(SB.trial)} before deciding. Paid plans start at ${glue(SB.paidFrom)}.`,
  },
];

// Official drawings, two each side of the heading: a large circle outside, a small one inside.
const ART = ['availability', 'payment', 'group', 'reminder'];

export default function BetterChoice() {
  return (
    <section aria-labelledby="better-title" className={`bg-white ${SECTION}`}>
      <div className="relative mx-auto max-w-[1240px] rounded-3xl bg-blush px-3 pb-28 pt-14 sm:px-8 sm:pt-16 md:pb-[144px] lg:pb-[152px] lg:pt-[72px]">
        <div aria-hidden="true" className="hidden lg:block">
          {ART.map((name) => (
            <span key={name} className={`sbx-orb sbx-orb--${name}`}>
              <img src={`/brand/ds/04-illustrations/mt-illo-${name}-light.svg`} alt="" width="240" height="160" loading="lazy" />
            </span>
          ))}
        </div>
        <h2 id="better-title" className={`${TITLE} mx-auto max-w-[540px]`}>Where SimplyBook.me is the <span className="text-rose">better choice</span></h2>
        <p className="mx-auto mb-0 mt-5 max-w-[620px] text-pretty px-2 sm:px-0 text-center text-base leading-relaxed text-ink sm:text-lg sm:leading-relaxed xl:max-w-[680px]">
          {NOT_YET} Here is where SimplyBook.me fits better, going by its own pricing page.
        </p>
      </div>

      <ul role="list" className="relative mx-auto -mt-16 mb-0 grid max-w-[1136px] list-none gap-4 px-3 py-0 md:-mt-24 md:grid-cols-3 md:gap-3 lg:gap-5 lg:px-6 xl:px-0">
        {BETTER.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-xl border border-[color:var(--border-1)] bg-white px-6 py-8 text-center sm:px-8 md:px-4 lg:px-6 xl:px-8">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-cream text-maroon">
              <Icon size={24} aria-hidden="true" />
            </span>
            {/* Two even lines in every card while the columns are narrow, one line in every card once they are wide. */}
            <h3 className="mx-auto mb-0 mt-5 text-balance text-lg font-semibold leading-snug text-ink md:max-w-[190px] xl:max-w-none">{title}</h3>
            <p className="mx-auto mb-0 mt-3 max-w-[440px] text-pretty text-base leading-relaxed text-muted md:text-[15px] md:leading-relaxed lg:text-base lg:leading-relaxed">{body}</p>
          </li>
        ))}
      </ul>

      <p className="mx-auto mb-0 mt-8 max-w-[640px] text-balance text-center text-[15px] leading-relaxed text-muted">
        <Info size={18} className="mr-2 inline-block align-[-3px]" aria-hidden="true" />
        Good to know: on SimplyBook.me, SMS reminders are {glue(SB.sms.toLowerCase())} and WhatsApp reminders are {glue(SB.whatsapp.toLowerCase())}.
      </p>
    </section>
  );
}
