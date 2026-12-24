// Links to the other comparison pages (redesign step 8, 2026-12-24).

import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const PILL = 'flex min-h-[52px] items-center gap-3 rounded-full border-2 px-5 py-2.5 text-[15px] font-semibold transition-colors duration-200 hover:no-underline motion-reduce:transition-none';

// items: [{ key, path, name, icon }]
export default function MoreComparisons({ items }) {
  return (
    <section className="bg-cream px-5 py-14 sm:px-8 lg:px-10 lg:py-20">
      <div className="mx-auto max-w-[1060px]">
        <h2 className="text-center text-[1.625rem] font-extrabold leading-[1.2] tracking-[-0.025em] lg:text-[2rem]">More comparisons</h2>
        <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:mt-9 lg:grid-cols-3">
          {items.map((c) => (
            <li key={c.key}>
              <Link to={c.path} className={`${PILL} border-neutral-200 bg-white text-ink hover:border-pink-300 hover:bg-pink-100 hover:text-ink`}>
                <img src={c.icon} alt="" width="20" height="20" loading="lazy" className="h-5 w-5 shrink-0" />
                Meeticulous vs {c.name}
              </Link>
            </li>
          ))}
          <li>
            <Link to="/compare" className={`${PILL} justify-between border-pink-300 bg-blush text-maroon hover:bg-pink-300 hover:text-maroon-dark`}>
              All booking tool comparisons <ArrowRight size={20} aria-hidden className="shrink-0" />
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
