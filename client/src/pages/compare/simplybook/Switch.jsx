// "How do I switch" on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 7).
//
// Layout follows simplybook.me's icon cards: a centred heading over a row of equal cards, each an
// icon in a small square, a short title and a few lines of text. Ours are numbered and joined,
// because these three are steps.

import { CalendarClock, LogIn, Share2 } from 'lucide-react';
import { SB } from './facts';
import { SECTION, TITLE } from './shared';

// Titles come in two halves: that is where they break while the columns are narrow.
const STEPS = [
  { icon: LogIn, title: ['Sign in', 'with Google'], body: 'Hosts sign in with their Google account. There is no separate password to set up.' },
  { icon: CalendarClock, title: ['Add your services', 'and availability'], body: 'Set your prices (paid services start at ₹100), durations and the hours you take bookings. Google Calendar and Meet work on both plans.' },
  { icon: Share2, title: ['Share', 'your link'], body: 'Put your booking page link in your bio, on WhatsApp or in email. Clients pick a slot and pay by UPI or card.' },
];

export default function Switch() {
  return (
    <section aria-labelledby="switch-title" className={`bg-white ${SECTION}`}>
      <h2 id="switch-title" className={TITLE}>How do I switch from <span className="text-rose">{SB.name}?</span></h2>
      {/* role="list": Safari drops the list, and its count, once the markers are off. */}
      <ol role="list" aria-labelledby="switch-title" className="mx-auto mb-0 mt-10 grid max-w-[1160px] list-none gap-6 p-0 md:grid-cols-3 lg:mt-14">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <li key={title[0]} className="relative rounded-xl bg-cream p-6 lg:p-8">
            {/* Joins this card to the one before it: fills the 24px gap, level with the icon's middle. */}
            {i > 0 && <span aria-hidden="true" className="absolute right-full top-[47px] hidden h-0.5 w-6 bg-pink md:block lg:top-[55px]" />}
            <div aria-hidden="true" className="flex items-center justify-between">
              <span className="grid h-12 w-12 place-items-center rounded-md bg-white text-maroon"><Icon size={24} /></span>
              <span className="font-display text-[34px] font-extrabold leading-none tracking-[-0.03em] text-rose">{i + 1}</span>
            </div>
            {/* Two lines in every card while the columns are narrow, one in every card once they are
                wide, so the three texts always start level. */}
            <h3 className="mb-0 mt-6 text-balance text-lg font-semibold leading-snug text-ink xl:whitespace-nowrap xl:tracking-[-0.015em]">
              {title[0]} <br className="hidden md:inline xl:hidden" />{title[1]}
            </h3>
            <p className="mb-0 mt-3 text-pretty text-base leading-relaxed text-muted md:text-[15px] md:leading-relaxed lg:text-base lg:leading-relaxed">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
