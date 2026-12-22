// /compare/tidycal-alternative. Facts: data/competitors.js (tidycal).
import BookingToolComparison from './BookingToolComparison';
import { CHECKED_LABEL } from '../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../data/plans';

const FAQS = [
  {
    q: 'How much does TidyCal cost?',
    a: `TidyCal has a free plan, two one-time lifetime plans ($29 for Individual, $79 for Agency) and a Pro subscription at $12 a month or $99 a year (checked ${CHECKED_LABEL}).`,
  },
  {
    q: 'Can clients pay by UPI on TidyCal?',
    a: 'Its pricing page lists Stripe and PayPal and does not mention UPI. On Meeticulous, clients pay by UPI or card through Razorpay when they book, on both plans.',
  },
  {
    q: 'Which one costs less?',
    a: `If Stripe or PayPal suits you, TidyCal can cost less: its free and lifetime plans charge a 1% platform fee on Stripe payments, and its Pro plan charges none. Meeticulous takes ${STARTER_COMMISSION_PCT}% on appointments on ${FREE_PLAN.name} and ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, which is ₹${PREMIUM_PLAN.monthly} a month. Payment gateway fees are extra on both.`,
  },
  {
    q: 'Does TidyCal send WhatsApp or SMS reminders?',
    a: `The TidyCal pages we read do not mention WhatsApp. SMS is limited to the US and Canada, on the Agency and Pro plans. Meeticulous sends WhatsApp reminders on every ${PREMIUM_PLAN.name} booking, and for the first 14 days of bookings on ${FREE_PLAN.name}.`,
  },
];

export default function TidyCalAlternative() {
  return (
    <BookingToolComparison
      competitor="tidycal"
      og="lp-tidycal-alternative"
      description="Compare TidyCal and Meeticulous on lifetime and monthly pricing, commission, UPI payments and WhatsApp reminders, and see when TidyCal costs less."
      lead="TidyCal sells one-time lifetime plans in US dollars and takes booking payments through Stripe or PayPal. Meeticulous is built for professionals in India: clients pay by UPI or card when they book, and plans are priced in rupees with GST included."
      chooseUs={[
        'Your clients want to pay by UPI when they book.',
        `You want WhatsApp reminders on every booking, on ${PREMIUM_PLAN.name}.`,
        'You want to sell courses and memberships beside your appointments.',
        'You want your subscription billed in rupees with GST included.',
      ]}
      chooseThem={[
        'You would rather pay once than subscribe.',
        'Your clients pay through Stripe or PayPal, and you want the lower fee on a free plan.',
        'You need SMS reminders for clients in the US or Canada.',
      ]}
      faqs={FAQS}
    />
  );
}
