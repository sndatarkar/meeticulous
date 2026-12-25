// /compare/setmore-alternative — Meeticulous vs Setmore.
//
// Loop & Slot design that follows setmore.com's layout and rhythm (founder brief 2026-12-23).
// This file holds the SEO, analytics, hero and FAQ text; every other section is its own file
// in ./setmore, with shared facts in ./setmore/facts.js and styles in setmoreComparison.css.
// Order: hero, intro, table, what's different, when Setmore is better, switching, plans with
// the "how do your clients pay?" picker (says honestly which tool fits, starts on UPI),
// testimonials, FAQ, more comparisons, final call to action.
//
// HONESTY: every Setmore fact comes from data/competitors.js (checked against
// setmore.com/pricing). Every Meeticulous price, plan name and commission comes
// from data/plans.js; the few other platform facts (₹10 GST-inclusive booking fee,
// ~2% gateway, TDS/TCS, KYC payouts, ₹100 minimum) are the ones on /host-fees.
// No ratings, no user counts. Testimonials are real, consented quotes.
//
// PERF: hero art is a few small webp tiles plus CSS-drawn screens, no motion
// libraries, hero text paints first. Global Navbar + Footer come from App.jsx.

import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Smartphone, CreditCard } from 'lucide-react';
import useUtm from '../../hooks/useUtm';
import { analytics, EVENTS } from '../../services/analytics';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import { CHECKED_LABEL } from '../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, STARTER_CRM_CLIENTS } from '../../data/plans';
import Intro from './setmore/Intro';
import CompareTable from './setmore/CompareTable';
import Different from './setmore/Different';
import SetmoreBetter from './setmore/SetmoreBetter';
import SwitchSteps from './setmore/SwitchSteps';
import Plans from './setmore/Plans';
import Testimonials from './setmore/Testimonials';
import Faq from './setmore/Faq';
import Related from './setmore/Related';
import FinalCta from './setmore/FinalCta';
import { S, SET_FREE, commission, inr } from './setmore/facts';
import './setmoreComparison.css';

const SLUG = 'setmore-alternative';

/* ─────────────────────────────  CONTENT  ────────────────────────────── */

const TITLE = 'Setmore Alternative for India (UPI + GST) | Meeticulous';
const DESCRIPTION = 'Looking for a Setmore alternative in India? Compare Meeticulous and Setmore on UPI, price and reminders, then see eight other tools side by side.';

const HERO_SUB = `Meeticulous is a ${S.name} alternative for India if your clients pay by UPI. Both have free plans.`;
const HERO_DETAIL = `${S.name}'s free plan covers ${SET_FREE[0]} and unlimited appointments. Meeticulous's ${FREE_PLAN.name} plan takes UPI and cards at booking, for ${commission.free} per paid booking.`;

export const FAQ = [
  {
    q: 'Is Setmore free?',
    a: `Yes. ${S.name}'s pricing page lists a free plan with ${SET_FREE.join(' and ')}, as checked in ${CHECKED_LABEL}. Paid plans start at ${S.paidFrom}, billed in ${S.currency}. Meeticulous's ${FREE_PLAN.name} plan is also free, with unlimited bookings and UPI payments, and a ${commission.free} commission on paid bookings.`,
  },
  {
    q: 'Does Setmore support UPI payments?',
    a: `UPI isn't one of the payment options on ${S.name}'s pricing page, which lists ${S.payments}. If your clients in India pay by UPI, Meeticulous takes UPI and cards at booking through Razorpay on both plans, and pays the money out to your Indian bank account after a one-time KYC.`,
  },
  {
    q: 'How much does Setmore cost in India?',
    a: `${S.name} publishes its prices in ${S.currency}: the free plan covers ${SET_FREE[0]}, and paid plans start at ${S.paidFrom}. We don't convert that to rupees, because exchange rates and taxes change. For comparison, Meeticulous's ${PREMIUM_PLAN.name} plan is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year, GST included.`,
  },
  {
    q: 'What is a free Setmore alternative with UPI?',
    a: `Meeticulous's ${FREE_PLAN.name} plan costs ${inr(FREE_PLAN.monthly)} a month and takes UPI at booking. You pay a ${commission.free} commission on paid bookings, plus the indicative gateway charge of ${PRICES.gatewayFull} and statutory TDS ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered) on payouts. Clients pay a ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+). ${PREMIUM_PLAN.name} at ${inr(PREMIUM_PLAN.monthly)} a month drops the Meeticulous platform commission on appointments to ${commission.premium}.`,
  },
  {
    q: 'Can I move from Setmore to Meeticulous?',
    a: 'Yes. Sign in with Google or LinkedIn, add your services and weekly availability, then share your new booking link. You can keep using Setmore while you move clients over, then switch fully once your link is live. Paid services need a price of ₹100 or more.',
  },
  {
    q: 'Can I bring my clients over from Setmore?',
    a: `Partly. ${S.name}'s pricing page lists importing and exporting contacts, so you can keep a copy of your client list. Meeticulous has no client import today, so you can't upload that file. Your client list here builds itself as people book (${FREE_PLAN.name} shows your ${STARTER_CRM_CLIENTS} most recent clients), so send your clients the new link.`,
  },
  {
    q: 'Does Meeticulous work for teams?',
    a: `No. Each Meeticulous account is for one host, with no team seats or staff calendars. If you need ${SET_FREE[0]} on one free account, ${S.name}'s free plan covers that. Meeticulous suits solo professionals, consultants and creators who sell their own time in India.`,
  },
  {
    q: 'Does Setmore send WhatsApp reminders?',
    a: `${S.name}'s pricing page doesn't list WhatsApp reminders. It lists SMS reminders on Pro, but those texts don't reach Indian numbers; clients here get email. Meeticulous sends WhatsApp reminders on ${PREMIUM_PLAN.name}; the free ${FREE_PLAN.name} plan gets them for your first 14 days of bookings, then email reminders after that.`,
  },
  {
    q: 'How much does Meeticulous cost?',
    a: `${FREE_PLAN.name} is ${inr(FREE_PLAN.monthly)} a month with ${commission.free} commission on paid bookings. ${PREMIUM_PLAN.name} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year, GST included, with ${commission.premium} Meeticulous platform commission on appointments. On each paid booking the client pays a ${PRICES.platformFee} Platform Fee (GST included, appointments of ${PRICES.feeFloor}+), and the indicative gateway charge of ${PRICES.gatewayFull} plus statutory TDS ${PRICES.tds} (plus ${PRICES.tcs} TCS if GST-registered) come out of your payout.`,
  },
];

/* ─────────────────────────────  HERO ART  ────────────────────────────── */

/* Hero art: our profession tiles behind two sample booking screens (pick a time,
   then pay by UPI). A sample booking: ₹800 session + the ₹10 Platform Fee. */
const TILES = [['a', 'yoga-instructors'], ['b', 'lawyers'], ['c', 'business-consultant'], ['d', 'tutors'], ['e', 'coaches'], ['f', 'salon']];
const DAYS = [['Mon', 11], ['Tue', 12], ['Wed', 13], ['Thu', 14], ['Fri', 15]];
const SLOTS = [['10:00 am'], ['10:30 am', 'is-busy'], ['11:00 am', 'is-on'], ['11:30 am'], ['4:00 pm', 'is-busy'], ['4:30 pm'], ['5:00 pm'], ['5:30 pm']];

function HeroArt() {
  return (
    <div className="smx-art" role="img" aria-label="Sample Meeticulous booking: a client picks Tuesday at 11:00 am, then pays ₹810 by UPI">
      <div className="smx-art__stage" aria-hidden="true">
        {TILES.map(([pos, img]) => (
          <div key={pos} className={`smx-tile smx-tile--${pos}`}><img src={`/images/professions/${img}.webp`} alt="" width={720} height={480} decoding="async" /></div>
        ))}
        <div className="smx-phone smx-phone--time">
          <div><p className="smx-title">Pick a time</p><p className="smx-sub">Career coaching, 45 min</p></div>
          <div className="smx-days">
            {DAYS.map(([d, n]) => <span key={d} className={n === 12 ? 'is-on' : undefined}>{d}<br /><b>{n}</b></span>)}
          </div>
          <div className="smx-slots">{SLOTS.map(([t, state]) => <span key={t} className={state}>{t}</span>)}</div>
          <div className="smx-go"><span>Continue</span></div>
        </div>
        <div className="smx-phone smx-phone--pay">
          <div><p className="smx-title">Confirm and pay</p><p className="smx-sub">Tue, 12 Jan, 11:00 am</p></div>
          <div className="smx-sum">
            <div className="smx-row"><span>Session</span><span>₹800</span></div>
            <div className="smx-row"><span>Platform Fee</span><span>₹10</span></div>
            <div className="smx-row smx-row--total"><span>Total</span><span>₹810</span></div>
          </div>
          <div className="smx-method is-on"><Smartphone /><span>UPI</span><i /></div>
          <div className="smx-method"><CreditCard /><span>Card</span><i /></div>
          <div className="smx-go"><span>Pay ₹810</span></div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

const SetmoreAlternative = () => {
  const utm = useUtm();
  const canonical = `${SITE_URL}${S.path}`;

  useEffect(() => {
    analytics.track(EVENTS.LP_VIEWED, { slug: SLUG, ...utm });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="overflow-x-clip bg-white text-ink">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        canonical={canonical}
        image={ogCard('lp-setmore-alternative')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: TITLE, description: DESCRIPTION, breadcrumbName: 'Setmore Alternative', faqs: FAQ })}
      />

      <section className="bg-canvas px-5 pb-20 pt-6 sm:px-8 sm:pt-10 lg:pb-28 lg:pt-14">
        <div className="mx-auto grid w-full max-w-[1160px] items-center gap-12 lg:grid-cols-2 lg:gap-14">
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-muted">
                <li><Link to="/" className="text-muted hover:text-primary hover:no-underline">Home</Link></li>
                <li aria-hidden>›</li>
                <li><Link to="/compare" className="text-muted hover:text-primary hover:no-underline">Compare</Link></li>
                <li aria-hidden>›</li>
                <li aria-current="page" className="text-ink">{S.name}</li>
              </ol>
            </nav>
            <h1 className="mt-5 text-balance font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em] text-primary sm:text-5xl lg:text-[56px]">
              A {S.name} alternative that takes UPI
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink sm:text-lg">{HERO_SUB}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link to="/become-a-host" className="mt-btn mt-btn--l hover:no-underline">Start free</Link>
              <a href="#side-by-side" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">See the side-by-side</a>
            </div>
            <p className="mt-8 max-w-lg border-t border-ink/10 pt-5 text-sm leading-relaxed text-muted">{HERO_DETAIL}</p>
          </div>
          <HeroArt />
        </div>
      </section>

      <Intro />

      <CompareTable />

      <Different />

      <SetmoreBetter />

      <SwitchSteps />

      <Plans />

      <Testimonials />

      <Faq faqs={FAQ}>
        {/* Shows nothing today (founder, 2026-12-22). If the line returns, it closes the questions. */}
        <PageByline inline className="mb-0 mt-8 md:text-center" />
      </Faq>

      <Related />

      <FinalCta />
    </div>
  );
};

export default SetmoreAlternative;
