// "The short answer" on /compare/zoho-bookings-alternative (redesign step 2, 2026-12-23).
// Layout follows the audience cards on zoho.com/bookings: centred heading, pale cards
// with a title and copy on top and a picture tile pinned to the bottom edge.
// The tiles show the choice itself: several calendars, or one host with a paid booking.

import { Check, User } from 'lucide-react';

// Zoho side: three people, each with their own calendar. true = busy.
const TEAM = [[true, false, true], [false, true, true], [true, true, false]];

function TeamTile() {
  return (
    <div className="grid h-full grid-cols-3 gap-3 px-5 pt-6 sm:gap-4 sm:px-8">
      {TEAM.map((cells, i) => (
        <div key={i} className="flex flex-col items-center rounded-t-lg bg-white px-3 pt-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-200 text-neutral-700"><User size={20} /></span>
          <span className="mt-4 grid w-full gap-2">
            {cells.map((busy, j) => <span key={j} className={`h-7 rounded-xs ${busy ? 'bg-neutral-300' : 'bg-neutral-100'}`} />)}
          </span>
        </div>
      ))}
    </div>
  );
}

function SoloTile() {
  return (
    <div className="flex h-full items-end justify-center px-5 sm:px-8">
      <div className="w-full max-w-[340px] rounded-t-xl bg-white px-5 pb-6 pt-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-maroon"><User size={20} /></span>
          <span>
            <span className="block text-[15px] font-semibold leading-snug text-ink">Your next session</span>
            <span className="block text-[13px] text-muted">1 hour, video call</span>
          </span>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-md bg-maroon px-4 py-3 text-sm font-medium text-white">
          <span className="h-2 w-2 rounded-full bg-pink" />11 am
          <span className="ml-auto font-semibold tabular-nums">₹1,000</span>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-maroon"><Check size={16} />Paid by UPI at booking</p>
      </div>
    </div>
  );
}

function Pick({ title, items, ours, children }) {
  return (
    <div className={`flex flex-col rounded-lg border-2 p-6 sm:p-[30px] ${ours ? 'border-pink-300 bg-blush' : 'border-neutral-200 bg-white'}`}>
      <h3 className="text-[21px] font-semibold leading-[1.3] text-ink lg:text-[27px]">{title}</h3>
      <ul className="mb-7 mt-4 space-y-3">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-3 text-[15px] leading-relaxed text-ink lg:text-[17px]">
            <Check size={20} aria-hidden className={`mt-0.5 shrink-0 lg:mt-1 ${ours ? 'text-maroon' : 'text-neutral-500'}`} />{t}
          </li>
        ))}
      </ul>
      <div aria-hidden className={`mt-auto h-[202px] overflow-hidden rounded-md lg:h-[231px] ${ours ? 'bg-maroon' : 'bg-neutral-200'}`}>
        {children}
      </div>
    </div>
  );
}

export default function ShortAnswer({ rival, verdict, pickRival, pickUs }) {
  return (
    <section id="short-answer" className="scroll-mt-20 bg-cream px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1186px]">
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em]">The short answer</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink [text-wrap:balance] lg:text-xl lg:leading-[1.6]">{verdict}</p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:mt-[50px]">
          <Pick title={`Pick ${rival} if…`} items={pickRival}><TeamTile /></Pick>
          <Pick title="Pick Meeticulous if…" items={pickUs} ours><SoloTile /></Pick>
        </div>
      </div>
    </section>
  );
}
