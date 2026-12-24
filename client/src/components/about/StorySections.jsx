import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import useGsapReveal from "./useGsapReveal";
import ProblemCompare from "./ProblemCompare";
import HeadlineFlow from "../common/HeadlineFlow";
import { problem, mission, finalCta, ROUTE_START } from "./aboutContent";

// The About page's narrative sections, in reading order:
// problem (why we built it) → mission → final CTA.

export function ProblemSection() {
  const root = useRef(null);
  useGsapReveal(root);
  return (
    // lg+: sized to fit one screen under the 57px navbar (copy + both cards
    // visible at once, down to a 1280×720 screen), content centred vertically.
    // mt-*: breathing room between the hero (its photo runs to the hero's bottom
    // edge) and this section.
    // id="our-story": target of the About hero's "More about us" button.
    <section ref={root} id="our-story" className="mt-6 scroll-mt-16 overflow-hidden px-5 py-20 sm:px-8 lg:mt-16 lg:flex lg:min-h-[calc(100svh-57px)] lg:items-center lg:py-4">
      {/* Split (lg+): heading + the founder's letter on the left, the before/after cards on the
          right (owner request — keep this split, not a centred stack). */}
      <div className="mx-auto grid w-full max-w-7xl items-center gap-14 lg:grid-cols-[2fr_3fr] lg:gap-12">
        <div>
          <h2 className="js-head isolate font-display text-4xl font-extrabold sm:text-5xl">{problem.heading} <HeadlineFlow drawing="swell">{problem.headingLast}</HeadlineFlow></h2>
          <div className="mt-7 space-y-3 leading-relaxed text-ink/80 lg:mt-5 lg:space-y-2.5 lg:text-[15px] lg:leading-normal">
            {problem.letter.map((p) => <p key={p}>{p}</p>)}
            <div className="pt-1">
              {/* Decorative: the printed name right below says whose signature it is. */}
              <img src={problem.signature.image} alt="" width="300" height="180" loading="lazy" className="h-auto w-[120px]" />
              <p className="mt-1 font-semibold text-ink">{problem.signature.name}, <span className="font-normal text-ink/70">{problem.signature.role}</span></p>
            </div>
          </div>
        </div>
        <ProblemCompare />
      </div>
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
