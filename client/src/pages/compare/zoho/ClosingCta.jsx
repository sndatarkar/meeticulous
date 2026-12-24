// Closing call to action on /compare/zoho-bookings-alternative (redesign step 8, 2026-12-24).
// Layout follows the last band on zoho.com/bookings: pale ground, centred heading, one line, one button.

import { Link } from 'react-router-dom';

export default function ClosingCta({ line }) {
  return (
    <section id="start" className="scroll-mt-20 bg-blush px-5 py-16 text-center sm:px-8 lg:px-10 lg:py-[90px]">
      <h2 className="mx-auto max-w-[800px] text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">
        Take UPI at booking, without running a gateway
      </h2>
      <p className="mx-auto mt-4 max-w-[640px] text-[17px] leading-relaxed text-ink [text-wrap:balance] lg:text-xl lg:leading-[1.6]">{line}</p>
      <Link to="/become-a-host" className="mt-btn mt-btn--l mt-8 hover:no-underline">Start free</Link>
    </section>
  );
}
