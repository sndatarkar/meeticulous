// /compare/tidycal-alternative: the heading and a drawing beside the questions (above them below 1024px).
// id="faq" and the heading are targeted by the page's structured data (speakable).

import { Plus } from 'lucide-react';
import { DS, GUTTER, TITLE } from './shared';
import './hero.css';

export default function Faq({ faqs }) {
  return (
    // Margin above so #faq lands on the heading; padding below keeps cream under the last line.
    <section id="faq" className={`mt-16 scroll-mt-24 pb-16 sm:mt-20 sm:pb-20 lg:mt-24 lg:pb-24 ${GUTTER}`} aria-labelledby="faq-heading">
      <div className="mx-auto max-w-[53.5rem] lg:grid lg:max-w-[67.5rem] lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-16">
        <div className="flex flex-col-reverse items-center gap-6 lg:flex-col lg:items-start lg:gap-10">
          <h2 id="faq-heading" className={`${TITLE} lg:text-left`}>Frequently asked questions</h2>
          <span aria-hidden="true" className="tc-shape--dome grid h-28 w-40 place-items-center overflow-hidden bg-blush lg:h-48 lg:w-full">
            <img src={`${DS}/04-illustrations/mt-illo-reschedule-light.svg`} alt="" width="240" height="160" loading="lazy" className="w-[95%] max-w-none" />
          </span>
        </div>
        <div className="mt-9 divide-y divide-[color:var(--border-1)] border-y border-[color:var(--border-1)] sm:mt-12 lg:mt-0">
          {faqs.map(({ q, a }, i) => (
            <details key={q} className="group" open={i === 0}>
              <summary className="-mx-3 flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-md px-3 py-5 text-[1.0625rem] font-semibold leading-snug text-ink sm:gap-6 sm:py-6 sm:text-lg [&::-webkit-details-marker]:hidden">
                <span className="text-pretty">{q}</span>
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blush text-maroon">
                  <Plus size={18} className="transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
                </span>
              </summary>
              {/* The right padding on wider screens keeps the answer clear of the chip column. */}
              <p className="mb-0 max-w-[65ch] text-pretty pb-6 leading-relaxed text-[color:var(--fg-2)] sm:pr-14">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
