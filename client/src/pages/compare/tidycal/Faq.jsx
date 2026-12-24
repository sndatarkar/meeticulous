// /compare/tidycal-alternative: the questions, in one narrow column.
// id="faq" and the heading are targeted by the page's structured data (speakable).

import { Plus } from 'lucide-react';
import { GUTTER, TITLE } from './shared';

export default function Faq({ faqs }) {
  return (
    // Margin above so #faq lands on the heading; padding below keeps cream under the last line.
    <section id="faq" className={`mt-16 scroll-mt-24 pb-16 sm:mt-20 sm:pb-20 lg:mt-24 lg:pb-24 ${GUTTER}`} aria-labelledby="faq-heading">
      <div className="mx-auto max-w-[53.5rem]">
        <h2 id="faq-heading" className={TITLE}>Frequently asked questions</h2>
        <div className="mt-9 divide-y divide-[color:var(--border-1)] border-y border-[color:var(--border-1)] sm:mt-12">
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
