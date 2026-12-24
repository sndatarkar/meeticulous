// "Who handles the payment?" on /compare/zoho-bookings-alternative (redesign step 4b, 2026-12-23).
// Layout follows the "how it works" panels on zoho.com/bookings: two outlined panels with a
// centred title and numbered steps parted by hairlines, some of them tinted. Here the tint means
// something: it marks the steps the host has to do, together with a filled number and the "You" pill.
// The initial state is fixed ('zoho'), so the prerendered page matches the first paint.
// Below lg the switch shows one lane at a time; both are always in the DOM.

import { useState } from 'react';
import { Building2, Landmark, Smartphone, User } from 'lucide-react';

const YOU = 'You';
const WHO_ICON = { [YOU]: User, 'Your client': Smartphone, 'Your gateway': Building2, Meeticulous: Landmark };

function Step({ step, n }) {
  const mine = step.who === YOU;
  const Icon = WHO_ICON[step.who];
  return (
    <li className={`flex flex-1 gap-[16px] border-t px-[20px] py-6 sm:gap-5 sm:px-[30px] ${mine ? 'border-pink-300 bg-blush' : 'border-neutral-200 bg-white'}`}>
      <span aria-hidden className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border-2 text-base font-semibold tabular-nums ${mine ? 'border-maroon bg-maroon text-white' : 'border-neutral-300 bg-white text-muted'}`}>
        {n}
      </span>
      <div className="min-w-0 break-words">
        <p className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold leading-normal ${mine ? 'bg-maroon text-white' : 'bg-neutral-100 text-ink'}`}>
          <Icon size={16} aria-hidden />{step.who}
        </p>
        <p className="mt-2.5 text-lg font-semibold leading-snug text-ink [text-wrap:balance] lg:text-xl">{step.title}</p>
        <p className={`mt-1.5 text-[15px] leading-relaxed ${mine ? 'text-ink' : 'text-muted'}`}>{step.body}</p>
      </div>
    </li>
  );
}

function Lane({ lane, on }) {
  const mine = lane.steps.filter((s) => s.who === YOU).length;
  return (
    <div className={`flex-col overflow-hidden rounded-xl border-2 bg-white transition-colors duration-200 motion-reduce:transition-none lg:flex ${on ? 'flex border-maroon' : 'hidden border-neutral-200'}`}>
      <div className={`px-[20px] py-6 text-center transition-colors duration-200 motion-reduce:transition-none sm:px-[30px] ${on ? 'bg-maroon text-white' : 'bg-white text-ink'}`}>
        <h3 className={`mb-0 text-[21px] font-semibold leading-[1.3] lg:text-2xl ${on ? 'text-white' : 'text-ink'}`}>{lane.name}</h3>
        <p className={`mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[15px] font-medium ${on ? 'text-blush' : 'text-muted'}`}>
          <span aria-hidden className="flex gap-1.5">
            {lane.steps.map((s) => (
              <span key={s.title} className={`h-2.5 w-6 rounded-full border-2 ${s.who === YOU ? (on ? 'border-pink bg-pink' : 'border-maroon bg-maroon') : (on ? 'border-maroon-400' : 'border-neutral-300')}`} />
            ))}
          </span>
          <span>{mine} of {lane.steps.length} steps on you</span>
        </p>
      </div>
      <ol className="flex flex-1 flex-col">
        {lane.steps.map((s, i) => <Step key={s.title} step={s} n={i + 1} />)}
      </ol>
    </div>
  );
}

// lanes: { key: { name, summary, steps: [{ who, title, body }] } }
export default function PaymentLanes({ lanes }) {
  const keys = Object.keys(lanes);
  const [active, setActive] = useState(keys[0]);
  return (
    <section id="who-handles-payment" className="scroll-mt-20 bg-cream px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1186px]">
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em]">Who handles the payment?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink [text-wrap:balance] lg:text-xl lg:leading-[1.6]">
            The same paid booking, traced on both. Switch between them to see whose job each step is.
          </p>
          <div role="group" aria-label="Choose a product" className="mt-8 inline-flex max-w-full flex-wrap justify-center rounded-full border-2 border-neutral-200 bg-white p-1">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={active === k}
                onClick={() => setActive(k)}
                className={`min-h-[48px] rounded-full px-[14px] text-[15px] font-semibold transition-colors duration-200 motion-reduce:transition-none sm:px-6 ${active === k ? 'bg-maroon text-white' : 'text-ink hover:bg-pink-100'}`}
              >
                {lanes[k].name}
              </button>
            ))}
          </div>
          {/* Both summaries share one grid cell, so the box keeps the taller height: no layout shift. */}
          <div className="mt-5 grid" aria-live="polite">
            {keys.map((k) => (
              <p key={k} aria-hidden={active !== k} className={`text-base leading-relaxed text-ink [grid-area:1/1] [text-wrap:balance] lg:text-[17px] ${active === k ? '' : 'invisible'}`}>
                {lanes[k].summary}
              </p>
            ))}
          </div>
        </div>
        <div className="mt-8 grid gap-5 lg:mt-10 lg:grid-cols-2">
          {keys.map((k) => <Lane key={k} lane={lanes[k]} on={active === k} />)}
        </div>
      </div>
    </section>
  );
}
