// FAQ on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, section 9).
//
// Layout follows simplybook.me's FAQ: a centred heading, then separate tinted rows that open
// with a chevron. Native <details>, so every answer is in the page for search.

import { ChevronDown } from 'lucide-react';
import { FAQ } from './faq-data';
import { SECTION, TITLE } from './shared';
import './Faq.css';

// "10 bookings /", "€11.90 / month" and "$4 per 100" each stay in one piece. The whole of
// "10 bookings / month" would leave a short first line. The characters stay as written, so
// the text still matches the JSON-LD.
const keepRates = (text) => text
  .split(/(\d+ bookings \/|\S+ \/ month|\S+ per 100)/)
  .map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));

export default function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={`bg-white ${SECTION}`}>
      <h2 id="faq-title" className={TITLE}>SimplyBook.me questions, <span className="text-rose">answered</span></h2>
      <div className="mx-auto mt-10 grid max-w-[860px] gap-3 lg:mt-14">
        {FAQ.map((f, i) => (
          <details key={f.q} name="faq" className="sbx-faq rounded-lg bg-cream transition-colors hover:bg-blush" open={i === 0}>
            <summary className="sbx-faq__summary flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-5 py-4 sm:px-7">
              <h3 className="m-0 text-pretty font-sans text-[17px] font-semibold leading-snug tracking-normal text-ink sm:text-lg sm:leading-snug">{f.q}</h3>
              <ChevronDown size={24} aria-hidden="true" className="sbx-faq__chevron shrink-0 text-maroon" />
            </summary>
            <p className="m-0 max-w-[62ch] text-pretty px-5 pb-6 text-base leading-[1.65] text-ink sm:px-7">{keepRates(f.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
