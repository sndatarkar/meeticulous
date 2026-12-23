// /compare/cal-com-alternative. Facts: data/competitors.js (calcom).
import BookingToolComparison from './BookingToolComparison';
import { CHECKED_LABEL } from '../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../data/plans';

const FAQS = [
  {
    q: 'Is Cal.com free?',
    a: `Yes, for one person. Its Individuals plan is free with no usage limits. Teams starts at $12 per user a month billed yearly, or $16 billed monthly (checked ${CHECKED_LABEL}).`,
  },
  {
    q: 'Can clients pay by UPI on Cal.com?',
    a: 'Its pricing page and Stripe app page list Stripe and PayPal and do not mention UPI. On Meeticulous, clients pay by UPI or card through Razorpay when they book, on both plans.',
  },
  {
    q: 'Which one costs less?',
    a: `For one person who only needs scheduling, Cal.com's free plan has no subscription fee, and neither does Meeticulous ${FREE_PLAN.name}. On paid appointments Meeticulous takes ${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name} and ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, which is ₹${PREMIUM_PLAN.monthly} a month. Cal.com lists no commission on Stripe or PayPal payments; its own Cal Pay takes a platform fee. Payment gateway fees are extra on both.`,
  },
  {
    q: 'Does Cal.com send WhatsApp reminders?',
    a: `Yes. Its workflows can send WhatsApp reminders to your clients, and those messages use credits (checked ${CHECKED_LABEL}). Meeticulous sends WhatsApp reminders on every ${PREMIUM_PLAN.name} booking, and for the first 14 days of bookings on ${FREE_PLAN.name}.`,
  },
];

export default function CalComAlternative() {
  return (
    <BookingToolComparison
      competitor="calcom"
      og="lp-cal-com-alternative"
      description="Compare Cal.com and Meeticulous on price, commission, UPI payments and WhatsApp reminders, with an honest look at when Cal.com is the better pick."
      lead="Cal.com is free for one person and takes booking payments through Stripe, PayPal or Cal Pay. Meeticulous is built for professionals in India: clients pay by UPI or card when they book, and plans are priced in rupees with GST included."
      chooseUs={[
        'Your clients want to pay by UPI when they book.',
        'You want to be paid in rupees, with no Stripe or PayPal account to open.',
        'You sell digital products, courses or memberships beside your appointments.',
        'You want your subscription billed in rupees with GST included.',
      ]}
      chooseThem={[
        'You work alone, need scheduling only, and want it free with no usage limits.',
        'You run a team and want per-user team plans.',
        'You already take payments through Stripe or PayPal.',
      ]}
      faqs={FAQS}
    />
  );
}
