// /features — the parent of every /features/* page. Four groups, one line each.
// The slugs live in featureData.js; __tests__/trustPages.test.jsx fails if a feature
// page is missing here.
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import InfoPage, { InfoSection, TextLink } from '../../components/common/InfoPage';
import { collectionPageJsonLd } from '../../utils/seo';
import { NOT_YET } from '../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, REMINDER_TIMES, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
} from '../../data/plans';

export const GROUPS = [
  { id: 'sell', title: 'Sell', lead: 'Four things to sell, side by side on one page.', items: [
    ['online-scheduling', 'Appointments', 'Clients see your open slots, pick one and book it, online or in person.'],
    ['digital-products', 'Digital products', 'PDFs, templates and other files, with a download link after payment.'],
    ['courses', 'Video courses', 'Lessons that open for the people who enrol.'],
    ['memberships', 'Memberships', 'Monthly or yearly tiers with the benefits you choose.'],
  ] },
  { id: 'paid', title: 'Get paid', lead: 'Money first, then the work.', items: [
    ['payments', 'Payments', 'UPI, cards and netbanking through Razorpay, before the session.'],
    ['cancellations-and-refunds', 'Cancellations and refunds', 'One set of refund rules for every booking, so nobody has to argue.'],
  ] },
  { id: 'run', title: 'Run your day', lead: 'The small jobs between sessions, done for you.', items: [
    ['booking-pages', 'Booking page', 'One link with your services, prices and reviews.'],
    ['availability', 'Availability', 'Weekly hours, breaks, days off and gaps between bookings.'],
    ['google-calendar', 'Google Calendar', 'Busy times stay hidden, and online bookings get a Meet link.'],
    ['notifications', 'Reminders', `WhatsApp and email, ${REMINDER_TIMES} the session.`],
    ['client-management', 'Client list', 'Builds itself from your bookings, with notes and history.'],
  ] },
  { id: 'grow', title: 'Grow', lead: 'See what works, and let clients say so.', items: [
    ['reviews', 'Reviews', 'Asked for after each completed session.'],
    ['analytics', 'Analytics', 'Earnings, bookings and top services in one place.'],
  ] },
];

export const FAQS = [
  { q: 'Which features are free?', a: `${FREE_PLAN.name} costs ₹0 a month and covers all four things you can sell, with ${STARTER_COMMISSION_PCT}% commission on appointments, payment charge and tax included, and ${STARTER_GOODS_COMMISSION_PCT}% on products, courses and memberships.` },
  { q: `What does ${PREMIUM_PLAN.name} add?`, a: `${PRO_COMMISSION_PCT}% commission on appointments and ${PRO_GOODS_COMMISSION_PCT}% on products, courses and memberships, WhatsApp reminders on every booking, clients who can reschedule themselves, and your full client list.` },
  { q: 'Do I need a website or an app?', a: 'No. Your booking page works in any browser, and so does your dashboard.' },
  { q: 'What can’t Meeticulous do yet?', a: NOT_YET },
];

const all = GROUPS.flatMap((g) => g.items);

export default function FeaturesIndex() {
  const description = 'Every Meeticulous feature in one place: appointments, products, courses and memberships, UPI payments, reminders, calendar sync, client list and analytics.';
  return (
    <InfoPage
      path="/features" crumb="Features" og="features" illo="availability"
      title="All Features: Booking, Payments, Products and Courses"
      description={description}
      heading="Everything you sell," accent="on one page."
      lead="Take bookings, get paid before the session, and sell products, courses and memberships beside them. Here is every part, and what it does."
      faqs={FAQS}
      extraJsonLd={[collectionPageJsonLd({ name: 'Meeticulous features', description, url: '/features', items: all.map(([slug, name]) => ({ name, url: `/features/${slug}` })) })]}
      cta={{ to: '/become-a-host', label: 'Start free', more: <TextLink to="/pricing">See both plans</TextLink> }}
    >
      {GROUPS.map((g, i) => (
        <InfoSection key={g.id} id={g.id} title={g.title} lead={g.lead} tint={i % 2 === 0}>
          <ul className="grid gap-5 sm:grid-cols-2">
            {g.items.map(([slug, name, line]) => (
              <li key={slug}>
                <Link to={`/features/${slug}`} className="mt-card mt-card--s h-full text-ink hover:text-ink hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
                  <h3 className="flex items-center justify-between gap-3 text-lg font-semibold">{name}<ArrowRight size={18} className="shrink-0 text-maroon" aria-hidden="true" /></h3>
                  <p className="text-ink/80">{line}</p>
                </Link>
              </li>
            ))}
          </ul>
        </InfoSection>
      ))}
    </InfoPage>
  );
}
