// /compare/tidycal-alternative, section 6: both Meeticulous plans beside every TidyCal plan.

import { Link } from 'react-router-dom';
import { Check, ExternalLink } from 'lucide-react';
import { CHECKED_LABEL } from '../../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT,
  STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL,
} from '../../../data/plans';
import { C, GUTTER, INTRO, TITLE, inr, keepTogether, tidy } from './shared';

// Lines are picked from data/plans.js by how they start, so the wording can't drift.
// The page test fails if one of them is renamed there.
const pick = (plan, starts) => plan.features.filter((f) => starts.some((s) => f.startsWith(s)));

const PLANS = [
  {
    plan: FREE_PLAN,
    note: FREE_PLAN.tagline,
    commission: STARTER_COMMISSION_PCT,
    goods: STARTER_GOODS_COMMISSION_PCT,
    features: pick(FREE_PLAN, ['Unlimited paid services', 'Booking page', '24-hour', 'WhatsApp reminders']),
    to: '/become-a-host',
    cta: 'Start free',
  },
  {
    plan: PREMIUM_PLAN,
    badge: 'Best once you are booked',
    note: `or ${inr(PREMIUM_PLAN.yearly)} a year`,
    commission: PRO_COMMISSION_PCT,
    goods: PRO_GOODS_COMMISSION_PCT,
    intro: PREMIUM_PLAN.intro,
    features: pick(PREMIUM_PLAN, ['WhatsApp reminders', 'Guests reschedule', 'Client CRM', 'Booking caps']),
    to: '/pricing',
    cta: 'Get Pro',
  },
];

const CARD = 'relative flex flex-col rounded-xl border-2 bg-[var(--bg-surface)] px-6 py-8 xl:px-8';
const NAME = 'mb-0 font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] text-maroon';
const RULE = 'border-0 border-t border-solid border-[color:var(--border-1)]';
const SMALL = 'text-sm leading-relaxed text-[color:var(--fg-2)]';

function PlanCard({ plan, badge, note, commission, goods, intro, features, to, cta }) {
  return (
    // The Pro card grows past its row by the same amount its padding grows, so text and buttons still line up.
    <div className={`${CARD} ${badge ? 'border-maroon [box-shadow:var(--shadow-md)] lg:-my-4 lg:py-12' : 'border-[color:var(--border-1)]'}`}>
      {badge && (
        <p className="absolute left-1/2 top-0 mb-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-maroon px-4 py-1.5 text-sm font-semibold text-white">{badge}</p>
      )}
      <h3 className={NAME}>Meeticulous {plan.name}</h3>
      <p className="mb-0 mt-4 flex items-baseline gap-2">
        <span className="font-display text-[2.75rem] font-extrabold leading-none tracking-[-0.03em] text-ink">{inr(plan.monthly)}</span>
        <span className="text-[color:var(--fg-2)]">a month</span>
      </p>
      <p className={`mb-0 mt-2 ${SMALL}`}>{note}</p>
      <div className={`mt-5 pt-5 ${RULE}`}>
        <p className="mb-0 font-semibold leading-snug text-ink">{tidy(`${commission}% commission on appointments`)}</p>
        <p className={`mb-0 mt-1 ${SMALL}`}>{goods}% on products, courses &amp; memberships</p>
      </div>
      <div className={`mb-7 mt-5 pt-5 ${RULE}`}>
        {intro && <p className="mb-3 text-[0.9375rem] font-semibold leading-snug text-ink">{intro}</p>}
        <ul className="m-0 list-none space-y-3 p-0">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2.5 text-pretty text-[0.9375rem] leading-snug text-[color:var(--fg-1)]">
              <Check size={18} aria-hidden="true" className="mt-px shrink-0 text-maroon" />{tidy(f)}
            </li>
          ))}
        </ul>
      </div>
      <Link to={to} className={`mt-btn mt-btn--block mt-auto hover:no-underline ${badge ? 'mt-btn--primary' : 'mt-btn--secondary'}`}>{cta}</Link>
    </div>
  );
}

function TheirCard() {
  return (
    <div className={`${CARD} border-[color:var(--border-1)] md:col-span-2 lg:col-span-1`}>
      <h3 className={NAME}>{C.name}</h3>
      <p className={`mb-0 mt-2 ${SMALL}`}>All of its plans, in US dollars</p>
      <dl className="mb-0 mt-4 divide-y divide-[color:var(--border-1)] md:grid md:grid-cols-[repeat(4,auto)] md:justify-between md:gap-4 md:divide-y-0 lg:block lg:divide-y">
        {C.plans.map(({ name, price, note }) => (
          <div key={name} className="py-3 md:py-0 lg:py-3">
            <dt className="text-[0.9375rem] font-semibold leading-snug text-ink">{name}</dt>
            <dd className="mb-0 ml-0 mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">{price}</span>
              <span className="text-sm text-[color:var(--fg-2)]">{keepTogether(note)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className={`mb-4 mt-2 pt-5 md:mt-5 lg:mt-2 ${RULE}`}>
        <p className="mb-0 font-semibold leading-snug text-ink">Commission</p>
        <p className={`mb-0 mt-1 ${SMALL}`}>{C.commission}</p>
      </div>
      <a href={C.source} target="_blank" rel="nofollow noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center gap-2 self-start font-semibold text-maroon underline-offset-4 hover:underline">
        See {C.name} pricing<ExternalLink size={16} aria-hidden="true" />
      </a>
    </div>
  );
}

export default function Pricing() {
  return (
    // Margin, not padding, above: #pricing links then land on the heading, not on empty space.
    <section id="pricing" className={`mt-16 scroll-mt-24 sm:mt-20 lg:mt-24 ${GUTTER}`} aria-labelledby="pricing-heading">
      <div className="mx-auto max-w-[67.5rem]">
        <h2 id="pricing-heading" className={TITLE}>{C.name} pricing vs Meeticulous pricing</h2>
        <p className={INTRO}>
          Meeticulous bills in rupees with GST included. {C.name} bills in US&nbsp;dollars.
        </p>
        <div className="mx-auto mt-12 grid max-w-[28rem] gap-x-6 gap-y-8 md:max-w-none md:grid-cols-2 lg:mt-16 lg:grid-cols-3">
          {PLANS.map((p) => <PlanCard key={p.plan.slug} {...p} />)}
          <TheirCard />
        </div>
        <p className={`mx-auto mb-0 mt-8 max-w-[45rem] text-pretty text-center lg:mt-12 ${SMALL}`}>
          {tidy(`Our ${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name} appointments covers the payment charge, GST, TDS and TCS. On ${PREMIUM_PLAN.name}, you pay only the payment charge and tax. Clients also pay a ${inr(PLATFORM_FEE_INR)} ${PLATFORM_FEE_LABEL} on Meeticulous appointments of ${inr(PLATFORM_FEE_FLOOR_INR)} or more, on both plans. ${C.name} prices checked ${CHECKED_LABEL}.`)}
        </p>
      </div>
    </section>
  );
}
