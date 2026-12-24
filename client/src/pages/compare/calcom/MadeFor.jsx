// /compare/cal-com-alternative: the kinds of work Meeticulous has a page for.
//
// Cal.com shows photographs of the people on it here. These are our own profession pictures, and
// each one opens that profession's page.

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../../../data/solutionProfessions';
import { FOCUS, TITLE, LEAD, SECTION, COLUMN } from './shared';

const WORK = ['doctors', 'lawyers', 'tutors', 'therapists', 'architects', 'photographers', 'yoga-instructors', 'business-consultant']
  .map((slug) => CATEGORIES.find((c) => c.to === `/for/${slug}`));

export default function MadeFor() {
  return (
    <section aria-labelledby="made-for-heading" className={SECTION}>
      <div className={COLUMN}>
        <h2 id="made-for-heading" className={`max-w-[760px] ${TITLE}`}>Made for the work you do</h2>
        <p className={`mb-0 mt-4 max-w-[620px] ${LEAD}`}>See how a booking page looks for your profession.</p>
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-12 lg:grid-cols-4 lg:gap-4">
          {WORK.map(({ label, to, image }) => (
            <li key={to}>
              <Link to={to} className={`group flex h-full flex-col rounded-xl bg-white p-2 text-ink hover:no-underline ${FOCUS}`}>
                <img src={image} alt="" width="720" height="480" loading="lazy" className="aspect-[3/2] w-full rounded-md object-cover" />
                <span className="flex flex-1 items-center justify-between gap-2 px-2 py-3 text-sm font-semibold leading-snug transition-colors duration-150 group-hover:text-maroon motion-reduce:transition-none sm:px-3 sm:text-base">
                  {label}<ArrowRight size={16} className="hidden shrink-0 text-maroon sm:block" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/solutions" className={`mt-5 inline-flex min-h-11 items-center rounded-md font-semibold text-maroon underline ${FOCUS}`}>See every profession</Link>
      </div>
    </section>
  );
}
