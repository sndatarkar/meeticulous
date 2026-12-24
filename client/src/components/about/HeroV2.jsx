import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { hero } from "./aboutContent";
import HostFaces from "./HostFaces";

// Static H1 (no typewriter): the About hero has to state what Meeticulous is in
// the first line, for people and crawlers alike — an animated word swap made the
// heading's text change over time and never named the product.
//
// Layout: the copy sits in the middle, with real hosts set loosely around it on wide
// screens and in rows under the buttons on smaller ones (HostFaces).

export default function HeroV2() {
  return (
    <section className="overflow-hidden bg-canvas">
      <div className="relative mx-auto max-w-7xl px-5 py-14 sm:px-8 xl:flex xl:min-h-[min(calc(100svh-57px),760px)] xl:items-center xl:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-balance font-display font-extrabold leading-[1.08] text-[clamp(2.4rem,5vw,3.75rem)]">
            {hero.title} <span className="text-rose">{hero.titleAccent}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-ink/70">{hero.sub}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link
              to={hero.ctaPrimaryHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary-cta px-6 py-3 text-sm font-semibold text-white hover:no-underline hover:opacity-90"
            >
              {hero.ctaPrimary}
              <ArrowRight size={16} />
            </Link>
            {/* In-page jump to the story below — a plain anchor, smooth-scrolled */}
            <a
              href={hero.ctaGhostHref}
              onClick={(e) => {
                const target = document.querySelector(hero.ctaGhostHref);
                if (!target) return;
                e.preventDefault();
                target.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="inline-flex items-center justify-center rounded-full border border-black/10 bg-white px-6 py-3 text-sm font-semibold text-ink hover:no-underline hover:opacity-90"
            >
              {hero.ctaGhost}
            </a>
          </div>
        </div>

        <HostFaces />
      </div>
    </section>
  );
}
