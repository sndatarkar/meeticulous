// "More comparisons", the last section of /compare/simplybook-alternative
// (docs/compare-simplybook-redesign.md, step 10).
//
// Layout follows simplybook.me's "vs" cards: a centred heading over a grid of white link cards
// on a tinted ground.

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { COMPETITOR_LIST } from '../../../data/competitors';
import { SB, favicon } from './facts';
import { SECTION, TITLE } from './shared';
import '../simplybookComparison.css';

const RELATED = COMPETITOR_LIST.filter((c) => c.path !== SB.path);
const LINK = 'sbx-link font-semibold text-maroon underline underline-offset-2 hover:text-maroon-dark';

export default function MoreComparisons() {
  return (
    <section aria-labelledby="related-title" className={`bg-cream ${SECTION}`}>
      <h2 id="related-title" className={TITLE}>More comparisons</h2>
      {/* Flex, not grid: a last row that is not full sits in the middle, however many there are. */}
      <ul role="list" className="mx-auto mb-0 mt-10 flex max-w-[1160px] list-none flex-wrap justify-center gap-4 p-0 lg:mt-14 xl:gap-6">
        {RELATED.map((c) => (
          <li key={c.key} className="w-full sm:w-[calc(50%-8px)] lg:w-[calc((100%-32px)/3)] xl:w-[calc((100%-48px)/3)]">
            <Link to={c.path} className="sbx-vs flex h-full min-h-[88px] items-center gap-4 lg:gap-3 xl:gap-4 rounded-xl border border-[color:var(--border-1)] bg-white p-5 text-ink transition-colors hover:bg-blush hover:text-ink hover:no-underline">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-md bg-cream">
                <img src={favicon(c.domain)} alt="" width="24" height="24" loading="lazy" className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block text-[15px] text-muted">Meeticulous vs </span>
                <span className="block text-lg font-semibold leading-snug">{c.name}</span>
              </span>
              <ArrowRight size={20} aria-hidden="true" className="shrink-0 text-maroon" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mx-auto mb-0 mt-10 max-w-[760px] text-balance text-center text-base leading-relaxed text-ink">
        See <Link to="/compare" className={LINK}>every booking tool compared side by side</Link>, or{' '}
        <Link to="/blog/get-started-with-meeticulous" className={LINK}>how to get set up on Meeticulous</Link>.
      </p>
    </section>
  );
}
