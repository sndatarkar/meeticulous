// /compare/tidycal-alternative, section 11: links to the other comparison pages.

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { COMPETITOR_LIST } from '../../../data/competitors';
import { GUTTER } from './shared';

const LINKS = [
  ...COMPETITOR_LIST.filter(({ key }) => key !== 'tidycal').map(({ path, name }) => [path, `Meeticulous vs ${name}`]),
  ['/compare', 'All booking tool comparisons'],
];

export default function MoreComparisons() {
  return (
    <section className={`mt-16 pb-16 sm:mt-20 sm:pb-20 lg:mt-24 lg:pb-24 ${GUTTER}`} aria-labelledby="related-comparisons-heading">
      <div className="mx-auto max-w-[67.5rem]">
        {/* A step below TITLE: this is a list of links, not part of the argument. */}
        <h2 id="related-comparisons-heading" className="mb-0 text-balance text-center font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] text-maroon sm:text-3xl">More comparisons</h2>
        <ul className="m-0 mt-8 grid list-none gap-3 p-0 md:grid-cols-2 lg:mt-10 lg:grid-cols-3 lg:gap-4">
          {LINKS.map(([path, label]) => (
            <li key={path}>
              <Link to={path} className="flex h-full min-h-14 items-center gap-2 rounded-lg border-2 border-solid border-[color:var(--border-1)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-semibold leading-snug text-maroon transition-colors duration-150 hover:border-pink hover:bg-pink-100 hover:text-maroon hover:no-underline motion-reduce:transition-none">
                {label}
                <ArrowRight size={18} aria-hidden="true" className="ml-auto shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
