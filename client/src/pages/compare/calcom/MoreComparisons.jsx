// /compare/cal-com-alternative: links to the other comparison pages.
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { COMPETITOR_LIST } from '../../../data/competitors';
import { TITLE, SECTION, COLUMN, FOCUS } from './shared';

const LINKS = [
  ...COMPETITOR_LIST.filter(({ key }) => key !== 'calcom').map(({ path, name }) => [path, `Meeticulous vs ${name}`]),
  ['/compare', 'All booking tool comparisons'],
];

export default function MoreComparisons() {
  return (
    <section aria-labelledby="related-comparisons-heading" className={`${SECTION} pb-20 sm:pb-24 lg:pb-32`}>
      <div className={COLUMN}>
        <h2 id="related-comparisons-heading" className={TITLE}>More comparisons</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LINKS.map(([path, label]) => (
            <li key={path}>
              <Link to={path} className={`flex h-full min-h-14 items-center gap-3 rounded-xl border-2 border-neutral-200 bg-white p-4 text-sm font-semibold transition-colors duration-150 hover:border-maroon hover:text-maroon hover:no-underline motion-reduce:transition-none ${FOCUS}`}>
                {label}
                <ArrowRight size={16} className="ml-auto shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
