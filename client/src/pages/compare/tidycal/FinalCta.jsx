// /compare/tidycal-alternative, section 11: the closing call to action.
// Copy on the left, a mosaic of calendar-slot tiles running off the right edge (layout in hero.css).

import { Link } from 'react-router-dom';
import { DS, GUTTER, INTRO, STARTER_NOTE, TITLE } from './shared';
import './hero.css';

function Tile({ area, tone, i, children }) {
  return <div className={`tc-tile tc-m--${area} ${tone}`} style={{ '--i': i }}>{children}</div>;
}
const Illo = ({ name, className }) => (
  <img src={`${DS}/04-illustrations/mt-illo-${name}.svg`} alt="" width="240" height="160" loading="lazy" className={`max-w-none ${className}`} />
);
const TIME = 'whitespace-nowrap text-sm font-semibold lg:text-base';

export default function FinalCta() {
  return (
    // The mosaic sets the height from 1024px up, so only the copy has padding there.
    // The left padding lines the copy up with the 67.5rem column of the sections above.
    <section
      className="overflow-hidden bg-[var(--bg-surface)] py-16 sm:py-20 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:py-0 lg:pl-[max(2rem,calc(50%_-_33.75rem))]"
      aria-labelledby="final-cta-heading"
    >
      <div className={`text-center lg:max-w-[32rem] lg:self-center lg:py-12 lg:pl-0 lg:text-left ${GUTTER}`}>
        <h2 id="final-cta-heading" className={`${TITLE} lg:text-left`}>Get your own booking link</h2>
        <p className={`${INTRO} lg:mx-0 lg:text-left`}>Clients pick a time, pay by UPI or card, and get reminders before the appointment.</p>
        <div className="mx-auto mt-8 max-w-[24rem] lg:mx-0">
          <Link to="/become-a-host" className="mt-btn mt-btn--primary mt-btn--l mt-btn--block hover:no-underline">Start free</Link>
          <p className="mb-0 mt-3 text-balance text-sm text-[color:var(--fg-2)]">{STARTER_NOTE}</p>
        </div>
        {/* Pulled left by its own padding, so the words start where the heading does. */}
        <Link to="/pricing" className="mt-btn mt-btn--ghost mt-2 hover:no-underline lg:-ml-3.5">See full pricing</Link>
      </div>

      <div className="tc-tiles tc-tiles--mosaic mt-12 grid lg:mt-0" aria-hidden="true">
        <Tile area="booked" i={0} tone="bg-maroon">
          <span className={`flex items-center gap-1.5 text-white lg:gap-2 ${TIME}`}>
            <span className="h-2.5 w-2.5 rounded-full bg-pink" />9:00 am
          </span>
        </Tile>
        <Tile area="live" i={1} tone="bg-blush"><Illo name="live-light" className="w-[132%] lg:w-[66%]" /></Tile>
        <Tile area="open" i={1} tone="border-2 border-[color:var(--status-open-line)] bg-[var(--status-open)]">
          <span className={`text-maroon ${TIME}`}>6:30 pm</span>
        </Tile>
        <Tile area="ankur" i={2} tone="bg-rose">
          {/* The clip hides a stray purple mark near the right edge of the picture. */}
          <img src="/about/mascot-ankur.png" alt="" width="400" height="400" loading="lazy" className="-mb-[8%] w-[150%] max-w-none self-end [clip-path:inset(0_21%_0_0)]" />
        </Tile>
        <Tile area="avail" i={3} tone="bg-maroon-dark"><Illo name="availability-dark" className="w-[132%]" /></Tile>
        <Tile area="plain" i={3} tone="bg-maroon" />
        <Tile area="pink" i={4} tone="bg-pink" />
      </div>
    </section>
  );
}
