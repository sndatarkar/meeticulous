/**
 * Headline.jsx — the Explore start page's line: "Find someone Meeticulous / to fix your SEO".
 * someone = a person to book, something = a course or a download. The end of that word and the
 * line below change together with the drawing (useHeroScene, ThreadArt).
 *
 * Screen readers and search engines get one steady sentence instead.
 *
 * The words are ink; only the ee is coloured, in the drawing's colour (founder, 2026-12-17,
 * BRAND_RULES → Logo). Styles: exploreHero.css.
 */
import { useLayoutEffect, useRef } from 'react';
import useTurn from './useTurn';
import './exploreHero.css';

// Words that are wiped off and rewritten. `glide`: they sit inside a line, so its other words
// slide over to the new width instead of jumping.
function Words({ text, glide }) {
  const { now, old, turn } = useTurn(text);
  const box = useRef(null);
  const width = useRef(0);
  useLayoutEffect(() => {
    if (!glide) return;
    const from = width.current;
    width.current = box.current.offsetWidth;
    if (from && from !== width.current && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      box.current.animate?.([{ width: `${from}px` }, { width: `${width.current}px` }], { duration: 900, easing: 'cubic-bezier(.65, 0, .25, 1)' });
    }
  }, [glide, turn]);
  return (
    <span ref={box} className={`xh-words ${glide ? '' : 'xh-words--line'}`}>
      {old && <span key={turn - 1} className="xh-out">{old}</span>}
      <span key={turn} className={turn ? 'xh-in' : undefined}>{now}</span>
    </span>
  );
}

function Ee({ colour }) {
  const { now, old, turn } = useTurn(colour);
  return (
    <svg viewBox="-3.4 3.1 161.2 100.9" fill="none" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" className="xh-ee">
      <defs>
        <path id="xh-ee-path" pathLength="1" transform="translate(-4.8 0) skewX(5)"
          d="M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74" />
      </defs>
      {old && <use key={turn - 1} href="#xh-ee-path" style={{ '--scene': old }} />}
      <use key={turn} href="#xh-ee-path" className={turn ? 'xh-ee__new' : undefined} style={{ '--scene': now }} />
    </svg>
  );
}

export default function Headline({ words, colour }) {
  return (
    <h1 className="m-0 font-display text-[length:min(11.5vw,3rem)] font-extrabold leading-[1.05] tracking-[-0.02em] !text-[var(--fg-heading)] sm:text-[length:clamp(2.75rem,5vw,4.75rem)]">
      <span className="sr-only">Find someone or something Meeticulous: book 1:1 services, take a course or download a template</span>
      <span aria-hidden="true">
        Find <span className="whitespace-nowrap">some<Words text={words.word} glide /></span>
        <br className="sm:hidden" />{' '}
        <span className="whitespace-nowrap">M<Ee colour={colour} />ticulous</span>
        <span className="mt-[.06em] block text-[length:.7em] sm:text-[length:1em]"><Words text={words.line} /></span>
      </span>
    </h1>
  );
}
