// /compare/cal-com-alternative. Facts: data/competitors.js (calcom).
// Layout: cal.com's section patterns in Meeticulous's own look, one file per section in ./calcom/.
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { CHECKED_LABEL } from '../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../data/plans';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import Hero from './calcom/Hero';
import Choosing from './calcom/Choosing';
import Table from './calcom/Table';
import Features from './calcom/Features';
import MadeFor from './calcom/MadeFor';
import Pricing from './calcom/Pricing';
import Testimonials from './calcom/Testimonials';
import Faq from './calcom/Faq';
import MoreComparisons from './calcom/MoreComparisons';
import { C } from './calcom/shared';

const HEADING = `${C.name} alternative`;
const CANONICAL = `${SITE_URL}${C.path}`;
const DESCRIPTION = 'Compare Cal.com and Meeticulous on price, commission, UPI payments and WhatsApp reminders, with an honest look at when Cal.com is the better pick.';

const FAQS = [
  {
    q: 'What is the best Cal.com alternative in India?',
    a: `It depends on how your clients pay. If they pay in rupees by UPI, Meeticulous is built for that: clients pay by UPI or card when they book. ${FREE_PLAN.name} has no subscription and takes ${STARTER_COMMISSION_PCT}% on each paid appointment. ${PREMIUM_PLAN.name} is ₹${PREMIUM_PLAN.monthly} a month with ${PRO_COMMISSION_PCT}% Meeticulous commission on appointments. If your clients pay in dollars, or you only need free scheduling, Cal.com is still a good choice.`,
  },
  {
    q: 'Is Cal.com free?',
    a: `Yes, for one person. Its Individuals plan is free with no usage limits. Teams starts at $12 per user a month billed yearly, or $16 billed monthly (checked ${CHECKED_LABEL}).`,
  },
  {
    q: 'Can clients pay by UPI on Cal.com?',
    a: 'Its pricing page and Stripe app page list Stripe and PayPal and do not mention UPI. On Meeticulous, clients pay by UPI or card through Razorpay when they book, on both plans.',
  },
  {
    q: 'Does Cal.com work with Razorpay?',
    a: `Razorpay is not in Cal.com's list of payment apps, which shows ${C.paymentApps} (checked ${CHECKED_LABEL}). Meeticulous takes payments through Razorpay on both plans, and you do not need a Razorpay account of your own.`,
  },
  {
    q: 'Which one costs less?',
    a: `For one person who only needs scheduling, Cal.com's free plan has no subscription fee, and neither does Meeticulous ${FREE_PLAN.name}. On paid appointments Meeticulous takes ${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name}, payment charge and tax included, and ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, which is ₹${PREMIUM_PLAN.monthly} a month plus the payment charge and tax. Cal.com lists no commission on Stripe or PayPal payments; its own Cal Pay takes a platform fee. With Stripe or PayPal, their own charges apply.`,
  },
  {
    q: 'Does Cal.com send WhatsApp reminders?',
    a: `Yes. Its workflows can send WhatsApp reminders to your clients, and those messages use credits (checked ${CHECKED_LABEL}). Meeticulous sends WhatsApp reminders on every ${PREMIUM_PLAN.name} booking, and for the first 14 days of bookings on ${FREE_PLAN.name}.`,
  },
];

export default function CalComAlternative() {
  return (
    <div className="bg-cream text-ink">
      <Seo
        title={`${HEADING} for India | Pricing and features`}
        description={DESCRIPTION}
        canonical={CANONICAL}
        image={ogCard('lp-cal-com-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical: CANONICAL, name: `${HEADING} for India`, description: DESCRIPTION, breadcrumbName: HEADING, faqs: FAQS })}
      />
      <Hero />
      <Choosing />
      <Table />
      <Features />
      <MadeFor />
      <Pricing />
      <Testimonials />
      <PageByline inline className="mt-10" />
      <Faq faqs={FAQS} />
      <MoreComparisons />
    </div>
  );
}
