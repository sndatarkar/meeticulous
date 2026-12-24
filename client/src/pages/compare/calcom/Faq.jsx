// /compare/cal-com-alternative: frequently asked questions.
//
// Layout follows cal.com's FAQ (heading on the left, separate rounded rows on the right).
// Rows are native <details>, so every answer is in the HTML while closed (the page's FAQ
// structured data must match visible content). They share a name, so the browser keeps only
// one open at a time.

import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import Scene from './Scene';
import { FOCUS, TITLE, LEAD, SECTION, COLUMN } from './shared';

export default function Faq({ faqs }) {
  return (
    <section id="faq" aria-labelledby="faq-heading" className={`${SECTION} scroll-mt-20`}>
      <div className={`${COLUMN} grid gap-8 lg:grid-cols-[534fr_694fr] lg:gap-16`}>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 id="faq-heading" className={TITLE}>Frequently asked questions</h2>
          <p className={`mt-4 mb-0 max-w-md ${LEAD}`}>Short answers to help you choose.</p>
          <Link to="/help" className={`mt-1 inline-flex min-h-11 items-center rounded-md font-semibold text-maroon underline ${FOCUS}`}>
            Visit the help centre
          </Link>
          <Scene name="faq" className="mt-6 hidden max-w-[440px] lg:block" />
        </div>

        <div className="min-w-0 space-y-3">
          {faqs.map(({ q, a }) => (
            <details key={q} name="calcom-faq" className="group rounded-xl bg-white">
              <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-4 font-semibold leading-snug text-ink sm:px-6 [&::-webkit-details-marker]:hidden ${FOCUS}`}>
                <span className="min-w-0">{q}</span>
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blush text-maroon transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none">
                  <ChevronDown size={20} />
                </span>
              </summary>
              <p className="mb-0 px-4 pb-5 leading-relaxed text-neutral-700 sm:px-6">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
