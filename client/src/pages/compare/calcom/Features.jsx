// /compare/cal-com-alternative: "What you get with Meeticulous".
//
// Layout follows cal.com's bento: wide and narrow cards alternating, each a tinted picture
// panel holding a small drawing of the product, then a title and a line of text.
//
// Every card says which plan includes what (PLAN_MATRIX in data/plans.js). UPI, payouts,
// products and rupee plans are in Choosing, so they are not repeated here. The drawings are
// examples and aria-hidden: nothing may be claimed in a drawing that the text does not say.

import { ArrowRight, CalendarCheck, Download, EyeOff, MessageCircle, Video } from 'lucide-react';
import { FREE_PLAN, PREMIUM_PLAN, REMINDER_TIMES, STARTER_CRM_CLIENTS } from '../../../data/plans';
import { inr, TITLE, H3, LEAD, SECTION, COLUMN } from './shared';

const WINDOW = 'mx-auto w-full rounded-lg bg-white p-3 sm:p-4';
const SLOT = 'flex min-w-0 rounded-md border-2 text-xs font-semibold';
const OPEN = 'border-pink-300 bg-pink-100 text-maroon';
const BUSY = 'border-[color:var(--slot-line)] text-neutral-700 [background:repeating-linear-gradient(135deg,var(--neutral-100)_0_6px,transparent_6px_12px)]';
const BOOKED = 'border-maroon bg-maroon text-white';
const PICKED = 'border-rose bg-blush text-maroon [box-shadow:inset_0_0_0_1px_var(--mt-rose)]';

const Dot = () => <span className="h-2 w-2 shrink-0 rounded-full bg-pink" />;

/* ── One picture per card ── */
// [icon, step, when, message]. The last step is the appointment itself.
const STEPS = [
  [MessageCircle, '24 hours before', 'Wed, 4:30 PM', 'Hi Asha, your consultation is tomorrow at 4:30 PM.'],
  [MessageCircle, '1 hour before', 'Thu, 3:30 PM', 'Hi Asha, your consultation is today at 4:30 PM.'],
  [CalendarCheck, 'Appointment', 'Thu, 4:30 PM', null],
];
const RemindersPicture = () => (
  <ol className="relative grid gap-5 sm:grid-cols-3 sm:gap-4 sm:pb-20">
    {/* Ankur sends the messages (BRAND_RULES mascots). */}
    <img src="/home/reminder-280.webp" alt="" width="280" height="238" loading="lazy" className="absolute -bottom-4 right-0 hidden h-[88px] w-auto sm:block" />
    {STEPS.map(([Icon, step, when, message], i) => (
      <li key={step} className="relative grid grid-cols-[32px_1fr] gap-3 sm:block">
        {i < STEPS.length - 1 && (
          <span className="absolute -bottom-5 left-[15px] top-8 w-0.5 bg-pink sm:-right-4 sm:bottom-auto sm:left-8 sm:top-[15px] sm:h-0.5 sm:w-auto" />
        )}
        <span className={`flex h-8 w-8 items-center justify-center rounded-full ${message ? 'bg-white text-maroon' : 'bg-maroon text-white'}`}>
          <Icon size={16} />
        </span>
        <div className="min-w-0 sm:mt-3">
          <p className="text-sm font-semibold text-ink">{step}</p>
          <p className="text-xs text-neutral-700">{when}</p>
          {message ? (
            <div className="mt-2 rounded-md bg-white p-3">
              <p className="text-sm leading-snug text-ink">{message}</p>
              <p className="mt-2 text-xs text-neutral-600">WhatsApp</p>
            </div>
          ) : (
            <div className="mt-2 rounded-md bg-maroon p-3 text-white">
              <p className="flex items-center gap-2 text-sm font-semibold"><Dot />Asha M.</p>
              <p className="mt-1 text-sm">Consultation</p>
            </div>
          )}
        </div>
      </li>
    ))}
  </ol>
);

const DAY = [
  ['10:00 AM', BUSY, 'Busy', <><EyeOff size={16} />Hidden</>],
  ['12:00 PM', OPEN, 'Open', null],
  ['4:30 PM', BOOKED, <><Dot />Asha M.</>, <><Video size={16} />Google Meet</>],
];
const CalendarPicture = () => (
  <div className={`${WINDOW} max-w-sm`}>
    <p className="text-sm font-semibold text-ink">Your Thursday</p>
    <ul className="mt-3 space-y-2">
      {DAY.map(([time, look, title, note]) => (
        <li key={time} className="grid grid-cols-[60px_1fr] items-center gap-2">
          <span className="whitespace-nowrap text-xs text-neutral-600">{time}</span>
          <div className={`${SLOT} min-h-[56px] flex-col justify-center gap-1 px-2.5 py-2 ${look}`}>
            <span className="flex items-center gap-1.5">{title}</span>
            {note && <span className="flex items-center gap-1.5 font-medium">{note}</span>}
          </div>
        </li>
      ))}
    </ul>
  </div>
);

const TIMES = [['10:00 AM', PICKED], ['12:00 PM', OPEN], ['4:30 PM', OPEN], ['6:00 PM', OPEN]];
const ReschedulePicture = () => (
  <div className="mx-auto w-full max-w-sm">
    <div className={WINDOW}>
      <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
        Pick a new time
        <span className="mt-badge mt-badge--brand">{PREMIUM_PLAN.name}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-700">
        <span className="line-through">Thu, 12:00 PM</span><ArrowRight size={16} className="text-maroon" />Friday
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {TIMES.map(([time, look]) => (
          <span key={time} className={`${SLOT} min-h-[44px] items-center justify-center px-1 ${look}`}>{time}</span>
        ))}
      </div>
    </div>
    <p className="mt-2 flex items-center gap-2.5 rounded-lg bg-maroon px-4 py-3 text-sm font-medium text-white">
      <Dot />Moved to Fri, 10:00 AM
    </p>
  </div>
);

// The example history adds up: three visits, and the total shown in the list.
const VISITS = [['14 Nov', 'Consultation', 1000], ['31 Oct', 'Follow-up', 600], ['17 Oct', 'Consultation', 1000]];
const CLIENTS = [
  ['Asha M.', 'AM', `${VISITS.length} bookings`, VISITS.reduce((sum, [, , paid]) => sum + paid, 0)],
  ['Rohan K.', 'RK', '2 bookings', 1600],
  ['Neha S.', 'NS', '1 booking', 1000],
];
const ClientsPicture = () => (
  <div className={`${WINDOW} grid gap-4 sm:grid-cols-[1.15fr_1fr] sm:gap-5`}>
    <div className="min-w-0">
      <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
        Your clients
        <span className="mt-badge mt-badge--brand"><Download size={16} />Export</span>
      </p>
      <ul className="mt-3 space-y-1">
        {CLIENTS.map(([name, initials, count, total], i) => (
          <li key={name} className={`flex items-center gap-2.5 rounded-md p-2 ${i === 0 ? 'bg-pink-100' : ''}`}>
            <span className={`mt-avatar mt-avatar--s ${i === 0 ? 'mt-avatar--brand' : ''}`}>{initials}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug text-ink">{name}</span>
              <span className="block text-xs text-neutral-700">{count}</span>
            </span>
            <span className="ml-auto text-sm font-medium tabular-nums text-ink">{inr(total)}</span>
          </li>
        ))}
      </ul>
    </div>
    <div className="min-w-0 border-t-2 border-neutral-200 pt-4 sm:border-l-2 sm:border-t-0 sm:pl-5 sm:pt-0">
      <p className="text-sm font-semibold text-ink">Asha’s history</p>
      <ul className="mt-2 divide-y-2 divide-neutral-200">
        {VISITS.map(([date, service, paid]) => (
          <li key={date} className="flex items-center justify-between gap-2 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-snug text-ink">{service}</span>
              <span className="block text-xs text-neutral-600">{date}</span>
            </span>
            <span className="text-sm tabular-nums text-neutral-700">{inr(paid)}</span>
          </li>
        ))}
      </ul>
    </div>
  </div>
);

// plans: [who gets it, what they get]
const CARDS = [
  {
    title: 'Reminders on WhatsApp',
    text: `Your client is reminded ${REMINDER_TIMES} the appointment, so you don’t have to chase.`,
    plans: [
      [PREMIUM_PLAN.name, 'On WhatsApp for every booking.'],
      [FREE_PLAN.name, 'On WhatsApp for your first 14 days of bookings, then by email.'],
    ],
    Picture: RemindersPicture,
    wide: true,
  },
  {
    title: 'Google Calendar and Meet',
    text: 'Times you are busy on Google Calendar stay hidden. Online bookings land on your calendar with a Meet link.',
    plans: [['Both plans', 'Connect your Google account to turn it on.']],
    Picture: CalendarPicture,
  },
  {
    title: 'Moving an appointment',
    text: 'Plans change. Your client gets the new time by email.',
    plans: [
      [PREMIUM_PLAN.name, 'Clients reschedule themselves, and you get a WhatsApp alert.'],
      ['Both plans', 'You can reschedule a booking for them.'],
    ],
    Picture: ReschedulePicture,
  },
  {
    title: 'A client book that fills itself',
    text: 'Each booking adds to your client’s record, so you can look back before you meet.',
    plans: [
      [PREMIUM_PLAN.name, 'Every client, with full history and export.'],
      [FREE_PLAN.name, `History and export for your ${STARTER_CRM_CLIENTS} most recent clients. Phone numbers show the last 4 digits.`],
    ],
    Picture: ClientsPicture,
    wide: true,
  },
];

export default function Features() {
  return (
    <section aria-labelledby="features-heading" className={SECTION}>
      <div className={COLUMN}>
        <h2 id="features-heading" className={`max-w-[760px] ${TITLE}`}>What you get with Meeticulous</h2>
        <p className={`mt-5 max-w-[620px] text-balance ${LEAD}`}>
          The everyday work around each appointment, and what each plan includes.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {CARDS.map(({ title, text, plans, Picture, wide }) => (
            <article key={title} className={`flex min-w-0 flex-col rounded-3xl bg-white p-2 ${wide ? 'md:col-span-2' : ''}`}>
              <div aria-hidden="true" className="grid content-center rounded-xl bg-blush p-4 sm:p-5 md:min-h-[312px]">
                <Picture />
              </div>
              <div className="flex flex-1 flex-col px-3 pb-4 pt-5 sm:px-5 sm:pb-5">
                <h3 className={H3}>{title}</h3>
                <p className="mb-4 mt-2 max-w-[560px] leading-relaxed text-neutral-700">{text}</p>
                <dl className={`mt-auto grid gap-3 border-t-2 border-neutral-200 pt-4 text-sm leading-relaxed ${wide ? 'sm:grid-cols-2 sm:gap-6' : ''}`}>
                  {plans.map(([plan, gets]) => (
                    <div key={plan}>
                      <dt className="font-semibold text-maroon">{plan}</dt>
                      <dd className="text-neutral-700">{gets}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
