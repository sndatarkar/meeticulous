// /compare/calendly-alternative: links to the other comparison pages.

import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { COMPETITOR_LIST } from '../../../data/competitors';
import { favicon, FOCUS } from './shared';

const OTHERS = COMPETITOR_LIST.filter((c) => c.key !== 'calendly');

export default function MoreComparisons() {
  return (
    <section aria-labelledby="related-title" className="px-5 py-14 sm:px-8 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h2 id="related-title" className="mb-0 font-display text-[clamp(1.75rem,3vw,2.35rem)] font-extrabold leading-tight tracking-[-0.03em] text-maroon">More comparisons</h2>
          <Link to="/compare" className={`group inline-flex min-h-[44px] items-center gap-2 rounded-md text-[15px] font-semibold text-maroon ${FOCUS}`}>
            All comparisons <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none" />
          </Link>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {OTHERS.map((c) => (
            <li key={c.key}>
              <Link to={c.path} className={`flex h-full min-h-[72px] items-center gap-3 rounded-lg bg-blush px-4 py-3 text-sm font-semibold leading-snug text-ink transition-colors duration-150 hover:bg-pink-300 hover:text-maroon-dark hover:no-underline ${FOCUS}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white">
                  <img src={favicon(c.domain)} alt="" width="20" height="20" loading="lazy" className="h-5 w-5" />
                </span>
                <span className="flex-1">Meeticulous vs {c.name}</span>
                <ArrowUpRight size={16} aria-hidden className="shrink-0 text-maroon" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-base leading-relaxed text-neutral-700">
          Comparing more than one tool? See <Link to="/blog/paid-appointment-booking-apps-india" className="font-semibold text-maroon underline underline-offset-4">11 paid appointment booking apps in India, compared in ₹</Link>.
        </p>
      </div>
    </section>
  );
}
