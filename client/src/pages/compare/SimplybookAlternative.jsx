// /compare/simplybook-alternative: SimplyBook.me vs Meeticulous.
//
// This file holds the SEO, the page-view event and the order of the sections. Each section is
// its own component in ./simplybook/, laid out after simplybook.me in our own brand
// (docs/compare-simplybook-redesign.md).
//
// HONESTY: every SimplyBook.me fact reads from data/competitors.js (checked against
// their pricing page; null renders "Not listed", never "No"). Their prices stay as
// published, in euros: never converted to ₹. Every Meeticulous price and commission
// reads from data/plans.js. Testimonials are the real, consented TESTIMONIALS.
//
// Global Navbar + Footer come from App.jsx. No scroll-reveal, no hover uplift; the h1 paints
// on first frame (LCP).

import { useEffect } from 'react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import BetterChoice from './simplybook/BetterChoice';
import BookingMeter from './simplybook/BookingMeter';
import Closing from './simplybook/Closing';
import CompareTable from './simplybook/CompareTable';
import Different from './simplybook/Different';
import Faq from './simplybook/Faq';
import Hero from './simplybook/Hero';
import HostQuotes from './simplybook/HostQuotes';
import MoreComparisons from './simplybook/MoreComparisons';
import ShortAnswer from './simplybook/ShortAnswer';
import Switch from './simplybook/Switch';
import { FAQ } from './simplybook/faq-data';
import { SB, commission, FREE, PREM, MONTHLY, CAP, favicon } from './simplybook/facts';

const SLUG = 'simplybook-alternative';
const CANONICAL = `${SITE_URL}${SB.path}`;

/* ─────────────────────────────  CONTENT  ───────────────────────────── */

const SEO = {
  title: 'SimplyBook.me Alternative for India (UPI, ₹) | Meeticulous',
  description: `SimplyBook.me's free plan stops at ${CAP} bookings a month. Meeticulous's free plan has no booking cap, takes UPI at booking and bills in rupees.`,
};

export { FAQ };

/* ─────────────────────────────  PAGE  ───────────────────────────── */

const SimplybookAlternative = () => {
  const utm = useUtm();

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overflow-x-clip bg-white text-ink">
      <Seo
        title={SEO.title}
        description={SEO.description}
        image={ogCard('lp-simplybook-alternative')}
        canonical={CANONICAL}
        jsonLd={comparisonGraphJsonLd({
          canonical: CANONICAL,
          name: SEO.title,
          description: SEO.description,
          breadcrumbName: 'SimplyBook Alternative',
          faqs: FAQ,
        })}
      />

      {/* ═══════════════ 1 · HERO ═══════════════ */}
      <Hero
        rival={SB}
        rivalMark={favicon(SB.domain)}
        cap={CAP}
        freePlan={FREE}
        proPlan={PREM}
        commission={commission}
        monthly={MONTHLY}
      />

      {/* ═══════════════ 2 · THE SHORT ANSWER ═══════════════ */}
      <ShortAnswer />

      {/* ═══════════════ 3 · SIDE BY SIDE ═══════════════ */}
      <CompareTable />

      {/* ═══════════════ 4 · WHAT'S DIFFERENT ═══════════════ */}
      <Different />

      {/* ═══════════════ 5 · WHERE SIMPLYBOOK IS THE BETTER CHOICE ═══════════════ */}
      <BetterChoice />

      {/* ═══════════════ 6 · BOOKING-CAP METER ═══════════════ */}
      <BookingMeter />

      {/* ═══════════════ 7 · SWITCH IN 3 STEPS ═══════════════ */}
      <Switch />

      {/* ═══════════════ 8 · WHAT HOSTS SAY ═══════════════ */}
      <HostQuotes />

      {/* ═══════════════ 9 · FAQ ═══════════════ */}
      <PageByline className="" />
      <Faq />

      {/* ═══════════════ 10 · START FREE, THEN MORE COMPARISONS ═══════════════ */}
      <Closing />
      <MoreComparisons />
    </div>
  );
};

export default SimplybookAlternative;
