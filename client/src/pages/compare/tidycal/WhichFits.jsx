// /compare/tidycal-alternative, section 7: one maroon panel, one checklist per tool.
// Both lists are set equally bright on purpose: only the tick chip tells them apart.

import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { NOT_YET } from '../../../data/competitors';
import { C, GUTTER, STARTER_NOTE, TITLE, tidy } from './shared';
import './hero.css';

export default function WhichFits({ chooseUs, chooseThem }) {
  const lists = [
    ['Choose Meeticulous if', chooseUs, 'border-pink bg-pink text-maroon-dark'],
    [`Choose ${C.name} if`, chooseThem, 'border-blush text-blush'],
  ];

  return (
    <section className={`mt-16 scroll-mt-24 sm:mt-20 lg:mt-24 ${GUTTER}`} aria-labelledby="choosing">
      <div className="relative mx-auto max-w-[67.5rem] overflow-clip rounded-3xl bg-maroon-dark px-6 py-14 sm:px-10 lg:px-16 lg:py-20">
        {/* A faint slot outline, cut by the panel edge. The panel clips rather than hides, so a
            scrollIntoView inside it cannot scroll its content to reveal it. */}
        <span aria-hidden="true" className="tc-shape--quarter pointer-events-none absolute -right-28 -top-24 h-56 w-56 border-2 border-solid border-maroon lg:-right-20 lg:-top-20 lg:h-64 lg:w-64" />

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

        {/* Tara stands on the panel's bottom edge, on our side of the comparison: under the copy on a phone, beside the button from 768px. */}
        <div aria-hidden="true" className="tc-shape--door pointer-events-none mx-auto -mb-14 mt-10 flex h-40 w-36 items-end justify-center bg-maroon md:absolute md:bottom-0 md:left-10 md:m-0 md:h-36 md:w-28 lg:left-16 lg:h-44 lg:w-40 xl:left-[6.75rem]">
          <img src="/about/mascot-tara.png" alt="" width="400" height="400" loading="lazy" className="w-[86%]" />
        </div>
      </div>
    </section>
  );
}
