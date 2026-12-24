// FAQ on /compare/zoho-bookings-alternative (redesign step 7, 2026-12-23).
// Layout follows zoho.com/bookings: a centred heading over a 900px column of separate cards, large
// questions, a chevron on the right and a tinted open card. Native <details>, so it works before
// any script runs and every answer is in the prerendered page.

import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

const LINK = 'font-medium text-maroon underline underline-offset-4 hover:text-maroon-dark';

export default function Faq({ items }) {
  return (
    <section id="faq" className="scroll-mt-20 bg-cream px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[900px]">
        <div className="text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">Zoho Bookings alternative: your questions</h2>
          <p className="mx-auto mt-4 max-w-[760px] text-[17px] leading-relaxed text-ink [text-wrap:balance]">
            Every fee is listed on our <Link to="/host-fees" className={LINK}>host fees page</Link>. Comparing more tools? See{' '}
            <Link to="/compare" className={LINK}>every booking tool we compare</Link>.
          </p>
        </div>
        <div className="mt-10 grid gap-2.5 lg:mt-[50px]">
          {items.map((f, i) => (
            <details
              key={f.q}
              name="faq"
              open={i === 0}
              className="group rounded-lg bg-white transition-colors duration-200 open:bg-blush motion-reduce:transition-none [&:not([open])]:hover:bg-pink-100"
            >
              <summary className="flex cursor-pointer list-none items-start gap-4 rounded-lg px-5 py-5 focus-visible:[outline-offset:-3px] group-open:pb-4 sm:gap-6 sm:px-[30px] sm:py-6 sm:group-open:pb-5 lg:px-10 lg:py-[30px] lg:group-open:pb-[18px] [&::-webkit-details-marker]:hidden">
                <span className="flex-1 text-[17px] font-semibold leading-[1.4] text-ink sm:text-xl sm:leading-[1.4] lg:text-[23px] lg:leading-[1.4]">{f.q}</span>
                <ChevronDown size={24} aria-hidden className="shrink-0 text-maroon transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none lg:mt-1" />
              </summary>
              <p className="px-5 pb-6 text-[15px] leading-relaxed text-ink sm:px-[30px] sm:pb-[30px] lg:px-10 lg:pb-10 lg:pr-[104px] lg:text-[17px] lg:leading-[1.7]">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
