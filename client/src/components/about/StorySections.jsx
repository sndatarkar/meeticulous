import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import useGsapReveal from "./useGsapReveal";
import ProblemCompare from "./ProblemCompare";
import WallCollage from "./WallCollage";
import HeadlineFlow from "../common/HeadlineFlow";
import { problem, mission, finalCta, ROUTE_START } from "./aboutContent";

// The About page's narrative sections, in reading order:
// problem (why we built it) → mission → final CTA.

export function ProblemSection() {
  const root = useRef(null);
  useGsapReveal(root);
  return (
    // id="our-story": target of the About hero's "More about us" button.
    <section ref={root} id="our-story" className="mt-6 scroll-mt-16 overflow-hidden px-5 py-20 sm:px-8 lg:mt-16 lg:py-24">
      {/* Letter on the left, four prints taped to the wall on the right (founder, 2026-12-24). */}
      <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <h2 className="js-head isolate font-display text-4xl font-extrabold text-maroon sm:text-5xl">{problem.heading} <HeadlineFlow drawing="swell">{problem.headingLast}</HeadlineFlow></h2>
          <div className="mt-7 max-w-[60ch] space-y-3.5 leading-relaxed text-ink/80 [&>p:first-child]:text-xl [&>p:first-child]:font-medium [&>p:first-child]:leading-normal [&>p:first-child]:text-ink">
            {problem.letter.map((p) => <p key={p}>{p}</p>)}
            <div className="pt-1">
              {/* Decorative: the printed name right below says whose signature it is. */}
              <img src={problem.signature.image} alt="" width="300" height="180" loading="lazy" className="h-auto w-[130px]" />
              <p className="mt-1 font-semibold text-ink">{problem.signature.name}, <span className="font-normal text-ink/70">{problem.signature.role}</span></p>
            </div>
          </div>
        </div>
        <div className="js-item"><WallCollage photos={problem.photos} /></div>
      </div>
    </section>
  );
}

// The before/after cards, in their own section under the letter.
export function CompareSection() {
  const root = useRef(null);
  useGsapReveal(root);
  return (
    <section ref={root} aria-label="The old way and a smoother way" className="overflow-hidden px-5 pb-20 sm:px-8 lg:pb-24">
      <div className="mx-auto max-w-4xl"><ProblemCompare /></div>
    </section>
  );
}

export function MissionBand() {
  return (
    <section className="bg-ink px-5 py-20 text-white sm:px-8 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <p className="mx-auto max-w-4xl text-center font-heading text-3xl font-bold leading-snug text-white sm:text-4xl">{mission.statement}</p>
        <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 lg:mt-16 lg:grid-cols-4">
          {mission.facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse text-center">
              <dt className="mx-auto mt-2 max-w-[22ch] text-sm leading-relaxed text-blush sm:text-base">{f.label}</dt>
              <dd className="font-display text-5xl font-extrabold text-pink sm:text-6xl">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="px-5 py-20 sm:px-8 lg:py-24">
      <div className="mx-auto max-w-3xl rounded-[16px] bg-ink px-6 py-14 text-center text-white sm:px-12">
        <h2 className="font-display text-4xl font-extrabold text-white sm:text-5xl">{finalCta.heading}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-white/70">{finalCta.sub}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to={ROUTE_START}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary-cta px-6 py-3 text-sm font-semibold text-white hover:no-underline hover:opacity-90"
          >
            {finalCta.ctaPrimary}
            <ArrowRight size={16} />
          </Link>
          <Link
            to={finalCta.ctaSecondaryHref}
            className="inline-flex items-center rounded-full border border-white/10 px-6 py-3 text-sm font-semibold text-white hover:no-underline hover:opacity-90"
          >
            {finalCta.ctaSecondary}
          </Link>
        </div>
      </div>
    </section>
  );
}
