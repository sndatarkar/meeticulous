/**
 * Headline.jsx — the Explore start page's line: "Find someone Meeticulous / to fix your SEO".
 * someone = a person to book, something = a course or a download. Every few seconds the end of
 * that word and the line below change together (founder design, 2026-12-17). It waits while the
 * guest points at it or is in the search box, and stays still with reduced motion.
 *
 * Screen readers and search engines get one steady sentence instead.
 *
 * The ee is redrawn in one accent colour after another (founder call 2026-12-16, BRAND_RULES →
 * Logo). Styles: common/exploreNavbarLogo.css.
 */
import { useEffect, useRef, useState } from 'react';

const EVERY_MS = 4000;
const NEEDS = [
  ['one', 'to fix your SEO'],
  ['thing', 'to learn system design'],
  ['one', 'to prep your interview'],
  ['thing', 'to polish your resume'],
  ['one', 'to build your chatbot'],
];

function Ending({ word, open }) {
  return (
    <span className="inline-grid transition-[grid-template-columns,opacity] duration-[var(--dur-slow)] ease-[var(--ease-out)]" style={{ gridTemplateColumns: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}>
      <span className="min-w-0 [overflow-x:clip]">{word}</span>
    </span>
  );
}

export default function Headline() {
  const [at, setAt] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      const busy = document.hidden || ref.current?.matches(':hover') || document.activeElement?.closest?.('[role=search], [role=dialog]');
      if (!busy) setAt(current => (current + 1) % NEEDS.length);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, []);
  const [ending, line] = NEEDS[at];
  return (
    <h1 ref={ref} className="m-0 font-display text-[length:min(11.5vw,3rem)] font-extrabold leading-[1.05] tracking-[-0.02em] !text-[var(--fg-brand)] sm:text-[length:clamp(2.75rem,5vw,4.75rem)]">
      <span className="sr-only">Find someone or something Meeticulous: book 1:1 services, take a course or download a template</span>
      <span aria-hidden="true">
        Find <span className="whitespace-nowrap">some<Ending word="one" open={ending === 'one'} /><Ending word="thing" open={ending === 'thing'} /></span>
        <br className="sm:hidden" />{' '}
        <span className="whitespace-nowrap">
          M
          <svg viewBox="-3.4 3.1 161.2 100.9" fill="none" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" className="explore-wordmark-ee">
            <defs>
              <path id="explore-wordmark-ee-path" pathLength="1" transform="translate(-4.8 0) skewX(5)"
                d="M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74" />
            </defs>
            <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__base" />
            <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__trace" />
          </svg>
          ticulous
        </span>
        <span key={at} className={`mt-[.06em] block whitespace-nowrap text-[length:.7em] text-[var(--fg-1)] sm:text-[length:1em] ${at ? 'xs-line' : ''}`}>{line}</span>
      </span>
    </h1>
  );
}
