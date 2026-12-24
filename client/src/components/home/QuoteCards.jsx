import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

/* Host quotes as large cards in a native side-scroller, moved by the arrows, the arrow
   keys, a trackpad or a finger (founder, 2026-12-24; replaced the centred auto-carousel). */

// Avatar with an initial when the picture is missing.
const Avatar = ({ src, name }) => {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return <span aria-hidden="true" className="grid h-12 w-12 flex-none place-items-center rounded-full bg-maroon font-bold text-white">{name?.charAt(0) || "M"}</span>;
  }
  return <img src={src} alt="" width="48" height="48" loading="lazy" onError={() => setFailed(true)} className="h-12 w-12 flex-none rounded-full object-cover" />;
};

export default function QuoteCards({ title, sub, items }) {
  const track = useRef(null);
  const move = (dir) => {
    const el = track.current;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (el.firstElementChild.offsetWidth + 20), behavior: reduce ? "auto" : "smooth" });
  };
  const onKeyDown = (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (dir) { e.preventDefault(); move(dir); }
  };
  const arrow = "grid h-12 w-12 place-items-center rounded-full border-[1.5px] border-maroon text-maroon transition-colors duration-150 hover:bg-blush sm:h-[52px] sm:w-[52px]";

  return (
    <section id="collective" className="overflow-hidden bg-canvas py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6 px-5 sm:px-8">
        <div>
          <Reveal as="h2" delay={0.05} className="max-w-3xl text-4xl font-extrabold leading-[1.05] text-maroon sm:text-5xl">{title}</Reveal>
          <Reveal as="p" delay={0.1} className="mt-4 max-w-xl text-base text-muted sm:text-lg">{sub}</Reveal>
        </div>
        <div className="flex gap-2.5">
          <button type="button" aria-label="Previous quote" onClick={() => move(-1)} className={arrow}><ArrowLeft size={20} /></button>
          <button type="button" aria-label="Next quote" onClick={() => move(1)} className={arrow}><ArrowRight size={20} /></button>
        </div>
      </div>
      <div
        ref={track}
        role="region"
        aria-label="What hosts say"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 [scroll-padding-inline:1.25rem] [scrollbar-width:none] sm:px-8 sm:[scroll-padding-inline:2rem] xl:px-[max(2rem,calc((100%-76rem)/2))] xl:[scroll-padding-inline:max(2rem,calc((100%-76rem)/2))] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((t, i) => (
          <figure key={t.name} className={`flex min-h-[340px] w-[84vw] max-w-[430px] flex-none snap-start flex-col justify-between gap-12 rounded-xl border p-8 ${i % 2 ? "border-transparent bg-blush" : "border-ink/10 bg-white"}`}>
            <blockquote className="font-display text-2xl font-bold leading-tight tracking-tight text-ink">“{t.quote}”</blockquote>
            <figcaption className="flex items-center gap-3.5">
              <Avatar src={t.avatar} name={t.name} />
              <span><span className="block text-[15px] font-semibold text-ink">{t.name}</span><span className="block text-sm text-muted">{t.role}</span></span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
