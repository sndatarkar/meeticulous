import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { SITE_URL, marketingEntityJsonLd } from "../utils/seo";
import PageByline from "../components/common/PageByline";
import useAboutMotion from "../components/about/useAboutMotion";
import HeroV2 from "../components/about/HeroV2";
import { ProblemSection, MissionBand } from "../components/about/StorySections";
import HostQuotes from "../components/about/HostQuotes";
import FaqAccordion from "../components/about/FaqAccordion";
import TeamMasonry from "../components/about/TeamMasonry";
import BeliefGrid from "../components/about/BeliefGrid";
import FeeReceipt from "../components/about/FeeReceipt";
import WorkGallery from "../components/about/WorkGallery";
import { faq } from "../components/about/aboutContent";
// Removed (2026-10 About rework): LogoMarquee (third-party brand logos implied
// endorsement), StackingCards (duplicated the homepage feature tour), JoinSplit
// (Careers stays reachable via the team section + footer). The "More from
// Meeticulous" link grid was removed 2026-10-31 at the owner's request.

// FAQPage + the canonical Organization and founder byline (marketingEntityJsonLd).
// Any org-level description must stay true for every plan — the free plan takes a
// commission, so "0% commission" is not an org-level claim.
const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.items.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  },
  marketingEntityJsonLd("/about"),
];

export default function About() {
  useAboutMotion();
  return (
    // About page background is plain white (owner request 2026-10-31) — not the
    // site-wide --bg/canvas tint, which is a pale pink after the crimson rebrand.
    <div className="bg-canvas">
      <Seo
        title="About Meeticulous: Appointment Booking Infrastructure"
        description="Why Meeticulous exists: appointment booking infrastructure for independent professionals in India. Bookings, upfront payments and reminders in one place."
        image={ogCard('about')}
        canonical={`${SITE_URL}/about`}
        jsonLd={JSON_LD}
      />
      {/* Sequence: Hero → Founder's letter → Host quotes → Mission + facts → Promises →
          Fee receipt → Team → Gallery (polaroid line) → FAQ. Proof sits right after the letter; the six
          "how we're different" cards were removed 2026-12-24 (they repeated the homepage).
          ("Who it's for" and the closing "Make your time bookable." CTA were
          removed 2026-10-31 at the owner's request.) */}
      <HeroV2 />
      <ProblemSection />
      <HostQuotes />
      <MissionBand />
      <BeliefGrid />
      <FeeReceipt />
      <TeamMasonry />
      <WorkGallery />
      <PageByline className="" />
      <FaqAccordion />
    </div>
  );
}
