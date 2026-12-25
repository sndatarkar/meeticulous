import { useEffect } from "react";
import useUtm from "../../hooks/useUtm";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { analytics, EVENTS } from "../../services/analytics";
import Seo from "../../components/common/Seo";
import PageByline from "../../components/common/PageByline";
import Footer from "../../components/common/Footer";
import { ogCard } from "../../config/ogImages";
import { SITE_URL, comparisonGraphJsonLd } from "../../utils/seo";
import { FAQ as TOPMATE_FAQ, PRICE_LINE } from "../../components/lp/lpData";
import { PRICES, PREMIUM_PLAN } from "../../data/plans";
import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE, TOPMATE_BILL } from "../../data/allIn";
import { WholeBillSection } from "../../components/pricing/WholeBill";

import LpHero from "../../components/lp/LpHero";
import LpCreatorsCarousel from "../../components/lp/LpCreatorsCarousel";
import LpFlash from "../../components/lp/LpFlash";
import LpAccordion from "../../components/lp/LpAccordion";
import LpTestimonials from "../../components/lp/LpTestimonials";
import LpBento from "../../components/lp/LpBento";
import LpCompareTable from "../../components/lp/LpCompareTable";
import LpFaq from "../../components/lp/LpFaq";
import { useHideChrome } from "../../context/ChromeContext";

/* ════════════════════════════════════════════════════════════════════
   /compare/topmate-alternative — Topmate comparison page.
   Blocks live in client/src/components/lp/*; content in lpData.js, which
   reads Topmate facts from data/competitors.js and prices from data/plans.js.
   ════════════════════════════════════════════════════════════════════ */

// Analytics slug kept from the old /lp URL so LP_VIEWED / LP_CTA_CLICKED history stays continuous.
const SLUG = "topmate-vs-meeticulous";
const CANONICAL = `${SITE_URL}/compare/topmate-alternative`;
const TITLE = `Topmate Alternative: ${PRICES.starterCut} Is the Whole Bill | Meeticulous`;
const DESCRIPTION = `On a ₹1,000 session you'd get about ${TOPMATE_BILL.hostGets} on Topmate and ${PRICES.starterOn1000} on Meeticulous Starter. ${PREMIUM_PLAN.name} takes ${PRICES.proCut} of appointments for ${PRICE_LINE}.`;

const TopmateVsMeeticulous = () => {
  useHideChrome();
  const utm = useUtm();

  useDocumentMeta({ title: TITLE, description: DESCRIPTION });

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-canvas text-ink">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        image={ogCard('lp-topmate-alternative')}
        canonical={CANONICAL}
        jsonLd={comparisonGraphJsonLd({
          canonical: CANONICAL,
          name: TITLE,
          description: DESCRIPTION,
          breadcrumbName: "Topmate Alternative",
          faqs: TOPMATE_FAQ,
        })}
      />
      {/* ───── Minimal header (no nav links = no exit) ───── */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8">
          <div className="flex items-center gap-2">
            <span className="font-heading text-base font-extrabold tracking-tight text-ink">
              Meeticulous
            </span>
            <span className="hidden rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary sm:inline">
              {ALL_IN_LINE}
            </span>
          </div>
        </div>
      </header>

      {/* ───── Blocks ───── */}
      <LpHero />
      <WholeBillSection
        title={`Topmate says ${TOPMATE_BILL.pct}. Here is the whole bill.`}
        sub={`Then it adds GST and the payment charge. Our ${PRICES.starterCut} on Starter already covers both, and TDS and TCS. ${ALL_IN_EXAMPLE_LINE}`}
      />
      <LpCreatorsCarousel />
      <LpFlash />
      <LpAccordion />
      <LpTestimonials />
      <LpBento />
      <LpCompareTable />
      <PageByline className="" />
      <LpFaq />

      <Footer />
    </div>
  );
};

export default TopmateVsMeeticulous;
