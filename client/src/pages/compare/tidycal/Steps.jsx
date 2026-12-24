// /compare/tidycal-alternative, section 8: from sign-in to shared link in three steps.
// Facts: pages/BecomeAHost.jsx and docs/help/becoming-a-host.md.

import { GUTTER, TITLE, tidy } from './shared';

const STEPS = [
  { title: 'Sign in and set up your page', body: 'Use your Google account, with no password to create. Then confirm your booking link.' },
  // Worded to hold whether or not the paid_booking_without_pan flag is on (bookingController.js).
  { title: 'Add your services', body: 'Set a price or make them free. To get paid, complete a one-time KYC with your PAN and bank details.' },
  { title: 'Share your link', body: 'Guests pick an open slot. Payouts are released about 24 hours after each session.' },
];

export default function Steps() {
  return (
    <section className={`mt-16 sm:mt-20 lg:mt-24 ${GUTTER}`} aria-labelledby="steps-heading">
      <div className="mx-auto max-w-[67.5rem]">
        <h2 id="steps-heading" className={TITLE}>Start taking bookings in three steps</h2>
        <ol className="mx-auto mb-0 mt-10 grid list-none gap-12 p-0 md:grid-cols-3 md:gap-6 lg:mt-16 lg:gap-10">
          {STEPS.map(({ title, body }, i) => (
            <li key={title} className="relative text-center">
              {/* Dashed link to the next number: the column width, less the number's clearance, plus the gap. */}
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className="absolute left-[calc(50%+2.75rem)] top-6 hidden w-[calc(100%-4rem)] border-0 border-t-2 border-dashed border-pink-300 md:block lg:w-[calc(100%-3rem)]" />
              )}
              <span aria-hidden="true" className="block font-display text-5xl font-extrabold leading-none text-maroon">{i + 1}</span>
              <h3 className="mb-0 mt-5 text-balance font-display text-lg font-extrabold leading-snug tracking-[-0.02em] text-maroon md:min-h-[2.75em] lg:text-xl lg:leading-snug lg:min-h-0">{title}</h3>
              <p className="mx-auto mb-0 mt-3 max-w-[18rem] text-balance text-base leading-relaxed text-[color:var(--fg-2)]">{tidy(body)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
