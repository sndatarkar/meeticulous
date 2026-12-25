// /compare/tidycal-alternative. Facts: data/competitors.js (tidycal).
// One file per section in ./tidycal; design notes: docs/compare-tidycal-redesign.md.
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { CHECKED_LABEL } from '../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL,
} from '../../data/plans';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import Hero from './tidycal/Hero';
import FactBand from './tidycal/FactBand';
import ShortAnswer from './tidycal/ShortAnswer';
import ComparisonTable from './tidycal/ComparisonTable';
import FeatureRows from './tidycal/FeatureRows';
import Pricing from './tidycal/Pricing';
import WhichFits from './tidycal/WhichFits';
import Steps from './tidycal/Steps';
import Testimonials from './tidycal/Testimonials';
import Faq from './tidycal/Faq';
import FinalCta from './tidycal/FinalCta';
import MoreComparisons from './tidycal/MoreComparisons';
import { C, HEADING } from './tidycal/shared';

const CANONICAL = `${SITE_URL}${C.path}`;
const DESCRIPTION = 'Compare TidyCal and Meeticulous on lifetime and monthly pricing, commission, UPI payments and WhatsApp reminders, and see when TidyCal costs less.';

// Each answer names its subject, so it still makes sense when quoted on its own.
const FAQS = [
  {
    q: 'What is a good TidyCal alternative in India?',
    a: `Meeticulous is one to consider if your clients are in India. They pay by UPI or card through Razorpay when they book, your plan is billed in rupees with GST included, and ${FREE_PLAN.name} is ₹${FREE_PLAN.monthly} a month with a ${STARTER_COMMISSION_PCT}% commission on appointments. If you would rather pay once in US dollars, TidyCal's lifetime plans start at $29.`,
  },
  {
    q: 'How much does TidyCal cost?',
    a: `TidyCal has a free plan, two one-time lifetime plans ($29 for Individual, $79 for Agency) and a Pro subscription at $12 a month or $99 a year (checked ${CHECKED_LABEL}).`,
  },
  {
    q: 'Does TidyCal support UPI or Razorpay?',
    a: `TidyCal's pricing page lists Stripe and PayPal and does not mention UPI or Razorpay (checked ${CHECKED_LABEL}). On Meeticulous, clients pay by UPI or card through Razorpay when they book, on both plans.`,
  },
  {
    q: 'Is TidyCal cheaper than Meeticulous?',
    a: `It can be, if Stripe or PayPal suits you. TidyCal's free and lifetime plans charge a commission of 1% on Stripe payments, and its Pro plan charges none. Meeticulous takes ${STARTER_COMMISSION_PCT}% on appointments on ${FREE_PLAN.name}, payment charge and tax included, and ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, which is ₹${PREMIUM_PLAN.monthly} a month plus the payment charge and tax. Clients also pay a ₹${PLATFORM_FEE_INR} ${PLATFORM_FEE_LABEL} on Meeticulous appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more. On TidyCal, Stripe's or PayPal's own charges apply.`,
  },
  {
    q: 'Does TidyCal send WhatsApp or SMS reminders?',
    a: `The TidyCal pages we read do not mention WhatsApp. SMS is limited to the US and Canada, on the Agency and Pro plans. Meeticulous sends WhatsApp reminders on every ${PREMIUM_PLAN.name} booking, and for the first 14 days of bookings on ${FREE_PLAN.name}.`,
  },
];

export default function TidyCalAlternative() {
  return (
    <div className="bg-[var(--bg-page)] text-[color:var(--fg-1)]">
      <Seo
        title={`${HEADING} for India | Pricing and features`}
        description={DESCRIPTION}
        canonical={CANONICAL}
        image={ogCard('lp-tidycal-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical: CANONICAL, name: `${HEADING} for India`, description: DESCRIPTION, breadcrumbName: HEADING, faqs: FAQS })}
      />
      <Hero lead="TidyCal sells one-time lifetime plans in US dollars and takes booking payments through Stripe or PayPal. Meeticulous is built for professionals in India: clients pay by UPI or card when they book, and plans are priced in rupees with GST included." />
      <FactBand />
      <ShortAnswer />
      <ComparisonTable />
      <FeatureRows />
      <Pricing />
      <WhichFits
        chooseUs={[
          `You want WhatsApp reminders on every booking, on ${PREMIUM_PLAN.name}.`,
          'Your clients want to pay by UPI when they book.',
          'You want your subscription billed in rupees with GST included.',
        ]}
        chooseThem={[
          'You would rather pay once than subscribe.',
          'Your clients pay through Stripe or PayPal, and you want the lower fee on a free plan.',
          'You need SMS reminders for clients in the US or Canada.',
        ]}
      />
      <Steps />
      <Testimonials />
      <PageByline inline />
      <Faq faqs={FAQS} />
      <FinalCta />
      <MoreComparisons />
    </div>
  );
}
