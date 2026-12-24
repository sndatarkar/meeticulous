import { useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Tag, Wallet, MessageCircle, FileText, CalendarSync, Scale } from "lucide-react";
import useGsapReveal from "./useGsapReveal";
import ProblemCompare from "./ProblemCompare";
import HeadlineFlow from "../common/HeadlineFlow";
import { problem, mission, difference, finalCta, ROUTE_START } from "./aboutContent";

// The About page's narrative sections, in reading order:
// problem (why we built it) → mission → how we're different → final CTA.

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
          <div className="mt-7 space-y-3 leading-relaxed text-ink/80">
            {problem.letter.map((p) => <p key={p}>{p}</p>)}
            <p className="font-semibold text-ink">{problem.signature}</p>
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
      </div>
    </section>
  );
}

const DIFF_ICONS = [Tag, Wallet, MessageCircle, FileText, CalendarSync, Scale];

// Keep the cards white at rest and reveal each card's accent on hover.
const DIFF_ACCENTS = [
  { tile: "bg-cat-service-bg text-maroon-600 group-hover:bg-maroon-600", card: "hover:bg-cat-service-bg/50 hover:border-maroon-600/40" },
  { tile: "bg-cat-product-bg text-cat-product-fg group-hover:bg-cat-product-fg", card: "hover:bg-cat-product-bg/50 hover:border-cat-product-fg/40" },
  { tile: "bg-cat-course-bg text-cat-course-fg group-hover:bg-cat-course-fg", card: "hover:bg-cat-course-bg/50 hover:border-cat-course-fg/40" },
  { tile: "bg-cat-membership-bg text-success-fg group-hover:bg-success-fg", card: "hover:bg-cat-membership-bg/50 hover:border-success-fg/40" },
  { tile: "bg-info-bg text-info-fg group-hover:bg-info-fg", card: "hover:bg-info-bg/50 hover:border-info-fg/40" },
  { tile: "bg-cat-offer-bg text-marigold-800 group-hover:bg-marigold-800", card: "hover:bg-cat-offer-bg/50 hover:border-marigold-800/40" },
];

export function DifferenceSection() {
  const root = useRef(null);
  useGsapReveal(root);
  return (
    <section ref={root} className="bg-canvas px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-7xl">
        {/* Header: full width, centred, with a quiet text link underneath */}
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="w-full">
            <h2 className="js-head font-display text-4xl font-extrabold sm:text-5xl">{difference.heading}</h2>
            <p className="mt-5 text-lg leading-relaxed text-ink/70">{difference.sub}</p>
          </div>
          <Link
            to="/pricing"
            className="group inline-flex flex-shrink-0 items-center gap-1.5 text-base font-semibold text-primary-cta hover:no-underline"
          >
            See plans &amp; pricing
            <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {difference.items.map((d, i) => {
            const Icon = DIFF_ICONS[i % DIFF_ICONS.length];
            const accent = DIFF_ACCENTS[i % DIFF_ACCENTS.length];
            return (
              <div
                key={d.title}
                className={`js-item group rounded-[24px] border-2 border-neutral-200 bg-white p-7 transition-colors duration-300 sm:p-8 ${accent.card}`}
              >
                {/* Icon + heading side by side; description below */}
                <div className="flex items-center gap-4">
                  <span
                    className={`inline-flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-[16px] transition-colors duration-300 group-hover:text-white ${accent.tile}`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="font-heading text-xl font-bold leading-snug text-ink">{d.title}</h3>
                </div>
                <p className="mt-5 leading-relaxed text-ink/80">{d.body}</p>
              </div>
            );
          })}
        </div>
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
