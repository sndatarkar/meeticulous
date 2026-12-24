// "What hosts say" on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 8).
//
// Layout follows simplybook.me's customer row: a centred heading over large cards that run off the
// edge on small screens, with arrow buttons. The quotes are real, consented endorsements: they are
// shown exactly as data/testimonials.js holds them, with nothing added.

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { TESTIMONIALS } from '../../../data/testimonials';
import { SECTION, TITLE } from './shared';
import './HostQuotes.css';

// Arjun Ravikumar's quote is left out: it says 0% commission, which is true on Pro only.
const QUOTES = ['Mukesh Tidke', 'Vishal Chaware', 'Dr. Yukta Bawankar']
  .map((n) => TESTIMONIALS.find((t) => t.name === n))
  .filter(Boolean);

const initials = (name) => name.replace(/^(Dr|Ar)\.\s*/, '').split(' ').map((w) => w[0]).join('').slice(0, 2);

/* Decorative: the host's name is written on the same card. */
function Photo({ src, name }) {
  const [broken, setBroken] = useState(false);
  return (
    <span aria-hidden="true" className="mt-avatar h-[72px] w-[72px] text-xl">
      {src && !broken
        ? <img src={src} alt="" width="72" height="72" loading="lazy" onError={() => setBroken(true)} />
        : initials(name)}
    </span>
  );
}

/* aria-disabled, not disabled: a button that switches itself off must not drop keyboard focus. */
function Arrow({ icon: Icon, label, off, onClick }) {
  return (
    <button type="button" aria-label={label} aria-disabled={off} onClick={off ? undefined : onClick} className="mt-btn mt-btn--secondary mt-iconbtn">
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}

export default function HostQuotes() {
  const row = useRef(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [scrolls, setScrolls] = useState(true);

  const measure = () => {
    const { scrollLeft, clientWidth, scrollWidth } = row.current;
    setAtStart(scrollLeft <= 1);
    setAtEnd(scrollLeft + clientWidth >= scrollWidth - 1);
    setScrolls(scrollWidth > clientWidth + 1);
  };

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // One card and its gap. Smooth or instant is the row's own scroll-behavior.
  const move = (direction) => {
    const [first, second] = row.current.children;
    row.current.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
  };

  return (
    <section aria-labelledby="quotes-title" className={`bg-cream ${SECTION}`}>
      <h2 id="quotes-title" className={TITLE}>What hosts <span className="text-rose">say</span></h2>
      {/* The negative margins let the row reach the screen edges; its padding keeps the first card
          on the page's margin. A keyboard stop only while there is something to scroll. */}
      <div
        ref={row}
        onScroll={measure}
        {...(scrolls && { role: 'region', 'aria-label': 'Host quotes', tabIndex: 0 })}
        className="sbx-quotes relative -mx-5 mt-8 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto overscroll-x-contain px-5 py-2 motion-safe:scroll-smooth sm:-mx-8 sm:scroll-px-8 sm:gap-6 sm:px-8 lg:mx-auto lg:mt-14 lg:grid lg:max-w-[1160px] lg:grid-cols-3 lg:overflow-visible lg:p-0"
      >
        {QUOTES.map(({ name, role, quote, avatar }) => (
          <figure key={name} className="m-0 flex w-[84%] shrink-0 snap-start flex-col rounded-xl bg-white p-8 sm:w-[46%] lg:w-auto">
            <Photo src={avatar} name={name} />
            <blockquote className="m-0 mt-6 flex-1 text-pretty border-0 p-0 text-lg font-medium leading-relaxed text-ink">&ldquo;{quote}&rdquo;</blockquote>
            <figcaption className="mt-8 text-base leading-normal">
              <span className="block font-semibold text-ink">{name}</span>
              <span className="block text-muted">{role}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-6 flex justify-center gap-3 lg:hidden">
        <Arrow icon={ArrowLeft} label="Previous quote" off={atStart} onClick={() => move(-1)} />
        <Arrow icon={ArrowRight} label="Next quote" off={atEnd} onClick={() => move(1)} />
      </div>
    </section>
  );
}
