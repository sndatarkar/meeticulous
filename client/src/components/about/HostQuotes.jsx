import { useRef, useState } from "react";
import useGsapReveal from "./useGsapReveal";
import { testimonials } from "./aboutContent";

// "What hosts tell us." (founder, 2026-12-24): the quote sits in one bold card in the
// middle; choosing a host on the right changes it. Every quote stays in the HTML, stacked
// in the same grid cell, so the card never changes height and search engines read them all.

export default function HostQuotes() {
  const root = useRef(null);
  const [on, setOn] = useState(0);
  useGsapReveal(root);
  const card = useRef(null);
  const { heading, sub, items } = testimonials;
  // On a phone the card sits above the list, so bring it back into view after a choice.
  const choose = (i) => {
    setOn(i);
    if (window.matchMedia?.("(max-width: 1023px)").matches) card.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  };

  return (
    <section ref={root} className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_minmax(0,410px)_1fr] lg:gap-14">
        <div className="js-head flex flex-col">
          <h2 className="text-balance font-display text-4xl font-extrabold text-maroon sm:text-5xl">{heading}</h2>
          <p className="mt-5 max-w-sm leading-relaxed text-ink/70">{sub}</p>
          <p className="mt-auto hidden items-center gap-4 pt-8 lg:flex">
            <span className="font-display text-6xl font-extrabold tracking-tight text-ink">{items.length}</span>
            <span className="max-w-[14ch] text-[15px] leading-snug text-ink/70">hosts, in their own words</span>
          </p>
        </div>

        <div ref={card} className="js-item grid rounded-3xl bg-maroon p-7 text-white">
          {items.map((t, i) => (
            <figure
              key={t.name}
              aria-hidden={i !== on}
              className={`col-start-1 row-start-1 flex min-h-[440px] flex-col transition-opacity duration-300 ${i === on ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              <p className="text-[15px] text-blush">{t.role}</p>
              <blockquote className="my-7 font-display text-[1.65rem] font-extrabold leading-[1.18] tracking-tight sm:text-[1.9rem]">“{t.quote}”</blockquote>
              <figcaption className="mt-auto flex items-center gap-4 rounded-lg bg-pink p-4 text-lg font-semibold text-ink">
                <img src={t.avatar} alt="" width="84" height="84" loading="lazy" className="h-[84px] w-[84px] rounded-md object-cover" />
                {t.name}
              </figcaption>
            </figure>
          ))}
        </div>

        <ul aria-label="Choose a host" className="js-item grid content-end gap-0.5">
          {items.map((t, i) => (
            <li key={t.name}>
              <button
                type="button"
                aria-pressed={i === on}
                onClick={() => choose(i)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors duration-150 hover:bg-blush ${i === on ? "bg-blush" : ""}`}
              >
                <img src={t.avatar} alt="" width="40" height="40" loading="lazy" className="h-10 w-10 flex-none rounded-full object-cover" />
                <span className="leading-tight"><span className="block text-[15px] font-medium text-ink">{t.name}</span><span className="mt-0.5 block text-sm text-ink/70">{t.role}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
