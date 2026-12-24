// /compare/tidycal-alternative, section 7: one maroon panel, one checklist per tool.
// Both lists are set equally bright on purpose: only the tick chip tells them apart.

import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { NOT_YET } from '../../../data/competitors';
import { C, GUTTER, STARTER_NOTE, TITLE, tidy } from './shared';
import './hero.css';

// Faint slot outlines, cut by the panel edge. The panel clips rather than hides, so a
// scrollIntoView inside it cannot scroll its content to reveal them.
const OUTLINE = 'pointer-events-none absolute border-2 border-solid border-maroon';

export default function WhichFits({ chooseUs, chooseThem }) {
  const lists = [
    ['Choose Meeticulous if', chooseUs, 'border-pink bg-pink text-maroon-dark'],
    [`Choose ${C.name} if`, chooseThem, 'border-blush text-blush'],
  ];

  return (
    <section className={`mt-16 scroll-mt-24 sm:mt-20 lg:mt-24 ${GUTTER}`} aria-labelledby="choosing">
      <div className="relative mx-auto max-w-[67.5rem] overflow-clip rounded-3xl bg-maroon-dark px-6 py-14 sm:px-10 lg:px-16 lg:py-20">
        <span aria-hidden="true" className={`${OUTLINE} tc-shape--quarter -left-28 -top-24 h-56 w-56 lg:-left-20 lg:-top-20 lg:h-64 lg:w-64`} />
        <span aria-hidden="true" className={`${OUTLINE} tc-shape--arch -bottom-28 -right-20 h-48 w-40 md:h-64 md:w-52 lg:-right-14 lg:h-72 lg:w-60`} />

        <div className="relative">
          <h2 id="choosing" className={TITLE.replace('text-maroon', 'text-white')}>Which one fits your work?</h2>
          <p className="mx-auto mb-0 mt-4 max-w-[60ch] text-pretty text-center text-base leading-relaxed text-blush">{NOT_YET}</p>

          <div className="mx-auto mt-10 grid max-w-[54rem] gap-10 md:grid-cols-2 md:gap-8 lg:mt-12 lg:gap-16">
            {lists.map(([title, points, chip]) => (
              <div key={title}>
                <h3 className="mb-0 font-display text-xl font-extrabold leading-tight tracking-[-0.02em] text-white">{title}</h3>
                <ul className="m-0 mt-5 list-none space-y-4 p-0">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-pretty text-base font-medium leading-6 text-white">
                      <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-solid ${chip}`}>
                        <Check size={14} />
                      </span>
                      {tidy(point)}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-10 text-center lg:mt-12">
            <Link to="/become-a-host" className="mt-btn mt-btn--onbrand mt-btn--l w-full max-w-[20rem] hover:no-underline">Start free</Link>
            <p className="mb-0 mt-3 text-balance text-sm text-blush">{STARTER_NOTE}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
