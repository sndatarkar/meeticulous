// "See what your clients see" on /compare/zoho-bookings-alternative.
// Layout follows the dark panel on zoho.com/bookings: a rounded panel inset from the page edges,
// a centred heading, two tabs, then text on the left and a large product screen on the right.
// The screens are captures of the real booking page and checkout, filled with a sample host
// (public/images/compare). Phones get phone captures, because the desktop ones can't be read there.
// Both tab panels are always in the DOM.

import { useRef, useState } from 'react';

// screens: [{ id, tab, title, body, img, alt }]
export default function ProductPanel({ screens }) {
  const [active, setActive] = useState(0);
  const tabs = useRef([]);
  const onKeyDown = (e) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = (active + move + screens.length) % screens.length;
    setActive(next);
    tabs.current[next].focus();
  };
  return (
    <section id="product" className="scroll-mt-20 bg-white px-[12px] py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1280px] rounded-3xl bg-maroon px-[16px] py-12 sm:px-8 lg:px-[60px] lg:py-[80px]">
        <h2 className="text-center text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">See what your clients see</h2>
        <div role="tablist" aria-label="Product screens" onKeyDown={onKeyDown} className="mx-auto mt-8 flex max-w-[520px] gap-3 lg:gap-5">
          {screens.map((s, i) => {
            const on = i === active;
            return (
              <button
                key={s.id}
                ref={(el) => { tabs.current[i] = el; }}
                type="button"
                role="tab"
                id={`product-tab-${s.id}`}
                aria-selected={on}
                aria-controls={`product-${s.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setActive(i)}
                className={`min-h-[52px] flex-1 rounded-full border-2 px-[12px] text-[15px] font-semibold transition-colors duration-200 motion-reduce:transition-none lg:text-[17px] ${on ? 'border-pink bg-pink text-maroon-dark' : 'border-maroon-500 bg-maroon-dark text-white hover:border-pink'}`}
              >
                {s.tab}
              </button>
            );
          })}
        </div>
        {screens.map((s, i) => (
          <div
            key={s.id}
            role="tabpanel"
            id={`product-${s.id}`}
            aria-labelledby={`product-tab-${s.id}`}
            className={`mt-10 items-center gap-8 lg:mt-[60px] lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] lg:gap-[50px] ${i === active ? 'grid' : 'hidden'}`}
          >
            <div className="text-center lg:text-left">
              <h3 className="mb-0 text-[21px] font-semibold leading-[1.3] text-white [text-wrap:balance] lg:text-[27px]">{s.title}</h3>
              <p className="mx-auto mt-3 max-w-[520px] text-base leading-relaxed text-blush lg:mx-0 lg:text-[17px]">{s.body}</p>
            </div>
            <picture className="block overflow-hidden rounded-lg bg-cream">
              <source media="(max-width: 639px)" srcSet={`${s.img}-mobile.webp`} width="780" height="1520" />
              <img src={`${s.img}.webp`} alt={s.alt} width="1600" height="861" loading="lazy" className="block h-auto w-full" />
            </picture>
          </div>
        ))}
        <p className="mt-6 text-center text-[13px] text-blush lg:text-right">Real product screens, shown with a sample host.</p>
      </div>
    </section>
  );
}
