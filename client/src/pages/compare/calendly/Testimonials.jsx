// /compare/calendly-alternative: real host quotes (data/testimonials.js), word for word.
//
// A carousel with one open card and a sliver of its neighbour on each side. The cards share one grid
// cell (so they are always the same height) and are placed by transform. It goes round, so the open
// card has a neighbour on both sides. No autoplay.

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TESTIMONIALS } from '../../../data/testimonials';
import { TITLE, DS, FOCUS } from './shared';

const QUOTES = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh']
  .map((n) => TESTIMONIALS.find((t) => t.name === n))
  .filter(Boolean);
const N = QUOTES.length;
const SWIPE = 40; // px

const PATTERN = { backgroundImage: `url(${DS}/03-patterns/mt-pattern-slots-on-blush.svg)`, backgroundSize: '288px auto', backgroundPosition: 'center' };
const EASE = 'duration-200 ease-out motion-reduce:transition-none';

// The files are 112px, so the photo stays at 96px or less.
function Avatar({ src, className = '' }) {
  return <img src={src} alt="" width="96" height="96" draggable="false" className={`h-24 w-24 shrink-0 rounded-full border-4 border-white object-cover ${className}`} />;
}

// "site-visit" stays on one line; the words are untouched.
const whole = (quote) => quote.split(/(\w+-\w+)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));

export default function Testimonials() {
  const [{ at, dir }, setView] = useState({ at: 0, dir: 0 }); // deterministic first paint (prerender-safe)
  const touch = useRef(null);
  if (N === 0) return null;

  const step = (d) => setView((v) => ({ at: (v.at + d + N) % N, dir: d }));
  // The last card is one step back from the first, so a dash also moves the short way round.
  const open = (i) => setView((v) => {
    if (i === v.at) return v;
    return { at: i, dir: (i - v.at + N) % N <= N / 2 ? 1 : -1 };
  });
  const onPointerDown = (e) => { touch.current = e.pointerType === 'touch' ? e.clientX : null; };
  const onPointerUp = (e) => {
    if (touch.current === null) return;
    const moved = e.clientX - touch.current;
    touch.current = null;
    if (N > 1 && Math.abs(moved) > SWIPE) step(moved < 0 ? 1 : -1);
  };
  const arrow = `flex h-11 w-11 items-center justify-center rounded-full border-2 border-maroon bg-white text-maroon transition-colors duration-150 hover:bg-blush ${FOCUS}`;

  return (
    <section aria-labelledby="quotes-title" className="mt-14 overflow-x-clip py-14 [background:var(--look-ember)] sm:mt-20 sm:py-20 lg:mt-28 lg:py-28">
      <div className="px-5 sm:px-8">
        <h2 id="quotes-title" className={`mx-auto max-w-2xl text-center ${TITLE} [text-wrap:balance] text-white`}>What hosts say about getting paid</h2>
      </div>
      <div role="group" aria-roledescription="carousel" aria-label="Host quotes" className="mt-10 lg:mt-14">
        <div
          className="mx-auto grid w-[calc(100%-3.5rem)] max-w-3xl touch-pan-y [--gap:12px] sm:w-[calc(100%-8rem)] sm:[--gap:24px]"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { touch.current = null; }}
        >
          {QUOTES.map((t, i) => {
            const place = ((i - at + 1 + N) % N) - 1; // -1 left, 0 open, 1 right
            const on = place === 0;
            const wraps = dir !== 0 && place === dir; // changes sides, so it must not slide across the open card
            return (
              <div
                key={t.name}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${N}`}
                aria-hidden={!on}
                className={`relative col-start-1 row-start-1 overflow-hidden rounded-3xl bg-white ${on ? 'z-10' : 'select-none'} ${wraps ? '' : `transition-transform ${EASE}`}`}
                style={{ transform: `translateX(calc(${place} * (100% + var(--gap))))` }}
              >
                <figure className="flex h-full flex-col-reverse md:grid md:min-h-[384px] lg:min-h-[512px] md:grid-cols-[1fr_288px]">
                  <div className="flex flex-1 flex-col justify-between gap-8 p-6 sm:p-10">
                    <blockquote className="[text-wrap:pretty] font-display text-[clamp(1.5rem,3.4vw,2.375rem)] font-extrabold leading-[1.2] tracking-[-0.03em] text-maroon">&ldquo;{whole(t.quote)}&rdquo;</blockquote>
                    <figcaption>
                      <span className="block text-base font-semibold text-ink">{t.name}</span>
                      <span className="mt-0.5 block text-sm text-neutral-700">{t.role}</span>
                    </figcaption>
                  </div>
                  <div className="flex items-center justify-center bg-blush py-8 md:py-0" style={PATTERN}><Avatar src={t.avatar} /></div>
                </figure>
                {/* A neighbour shows its host, not half a sentence. It covers a closing card at once and fades, without its photo, from an opening one, so no photo ghosts over a quote. */}
                <div aria-hidden className={`pointer-events-none absolute inset-0 flex items-center bg-blush ${on ? `opacity-0 transition-opacity ${EASE}` : ''} ${place < 0 ? 'justify-end' : ''}`} style={PATTERN}>
                  <Avatar src={t.avatar} className={`mx-[70px] hidden ${on ? '' : 'xl:block'}`} />
                </div>
              </div>
            );
          })}
        </div>
        {N > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button type="button" aria-label="Previous quote" onClick={() => step(-1)} className={arrow}><ChevronLeft size={20} aria-hidden /></button>
            <div className="flex">
              {QUOTES.map((t, i) => (
                <button key={t.name} type="button" aria-label={`Quote ${i + 1} of ${N}, ${t.name}`} aria-current={i === at ? 'true' : undefined} onClick={() => open(i)} className={`flex h-11 w-12 items-center justify-center rounded-full ${FOCUS}`}>
                  <span aria-hidden className={`rounded-full bg-maroon transition-[width] ${EASE} ${i === at ? 'h-1.5 w-9' : 'h-1 w-4'}`} />
                </button>
              ))}
            </div>
            <button type="button" aria-label="Next quote" onClick={() => step(1)} className={arrow}><ChevronRight size={20} aria-hidden /></button>
          </div>
        )}
        <p role="status" className="sr-only">{dir === 0 ? '' : `Quote ${at + 1} of ${N}, ${QUOTES[at].name}`}</p>
      </div>
    </section>
  );
}
