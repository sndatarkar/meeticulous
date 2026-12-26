// Shared layout for the short /compare/* pages (TidyCal). The Cal.com page draws its own
// sections (./calcom/) and only takes sharedRows and cell from here. Competitor facts
// come from data/competitors.js and ours from data/plans.js; each page file passes
// only its own wording.
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL, NOT_YET, STRIPE_INDIA } from '../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT,
  STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
} from '../../data/plans';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';

const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
const H2 = 'font-display text-3xl font-extrabold tracking-[-0.03em] text-[color:var(--fg-brand)] sm:text-4xl';
const SECTION = 'mt-10 scroll-mt-24 pt-8 sm:mt-16 sm:pt-12';
const RELATED = 'flex h-full min-h-14 items-center gap-3 rounded-xl border border-[color:var(--border-1)] bg-[var(--bg-surface)] p-4 text-sm font-semibold hover:no-underline hover:text-[color:var(--fg-brand)]';

// null in competitors.js = their pages don't say. Never render that as "No".
export const cell = (v) => v ?? 'Not listed';

export const sharedRows = (c) => [
  ['Free plan', `${FREE_PLAN.name}: unlimited bookings`, c.freePlan],
  ['Paid plans', `${PREMIUM_PLAN.name}: ${inr(PREMIUM_PLAN.monthly)} / month or ${inr(PREMIUM_PLAN.yearly)} / year`, c.paidFrom],
  ['Billing currency', 'INR, GST included', c.currency],
  ['Commission on appointments', `${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name}, ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}`, c.commission],
  ['Booking payments', 'UPI and cards via Razorpay', c.payments],
  ['UPI at booking', 'Yes, on both plans', c.upi],
  ['WhatsApp reminders', `First 14 days of bookings on ${FREE_PLAN.name}; every booking on ${PREMIUM_PLAN.name}`, c.whatsapp],
  ['Digital products and courses', `Both plans: ${STARTER_GOODS_COMMISSION_PCT}% on ${FREE_PLAN.name}, ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}`, c.digitalProducts],
];

export default function BookingToolComparison({ competitor, og, description, lead, chooseUs, chooseThem, faqs }) {
  const c = COMPETITORS[competitor];
  const heading = `${c.name} alternative`;
  const canonical = `${SITE_URL}${c.path}`;

  return (
    <div className="bg-[var(--bg-page)] px-5 py-14 text-[color:var(--fg-1)] sm:px-8 sm:py-20">
      <Seo
        title={`${heading} for India | Pricing and features`}
        description={description}
        canonical={canonical}
        image={ogCard(og)}
        jsonLd={comparisonGraphJsonLd({ canonical, name: `${heading} for India`, description, breadcrumbName: heading, faqs })}
      />
      <div className="mx-auto max-w-6xl">
        <section className="grid items-center gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16" aria-labelledby="page-title">
          <div>
            <nav aria-label="Breadcrumb" className="mb-5 text-sm">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link to="/">Home</Link></li>
                <li aria-hidden="true"><ChevronRight size={14} /></li>
                <li><Link to="/compare">Compare</Link></li>
                <li aria-hidden="true"><ChevronRight size={14} /></li>
                <li aria-current="page" className="font-semibold text-[color:var(--fg-brand)]">{heading}</li>
              </ol>
            </nav>
            <h1 id="page-title" className="font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-[color:var(--fg-brand)] sm:text-5xl xl:text-6xl">
              {heading} for India
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">{lead}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/become-a-host" className="mt-btn mt-btn--primary hover:no-underline">Start free</Link>
              <a href="#comparison" className="mt-btn mt-btn--secondary hover:no-underline">Compare side by side</a>
            </div>
          </div>

          <aside aria-labelledby="hero-prices" className="mt-card mt-card--blush w-full">
            <h2 id="hero-prices" className="mt-card__title">What each one costs</h2>
            <dl className="space-y-3">
              <div className="rounded-lg bg-[var(--bg-brand)] p-4 text-[color:var(--fg-on-brand)]">
                <dt className="text-sm">Meeticulous</dt>
                <dd className="mt-1 text-lg font-semibold">{inr(FREE_PLAN.monthly)} on {FREE_PLAN.name}, {inr(PREMIUM_PLAN.monthly)} / month on {PREMIUM_PLAN.name}</dd>
              </div>
              <div className="rounded-lg bg-[var(--bg-surface)] p-4">
                <dt className="text-sm">{c.name}</dt>
                <dd className="mt-1 text-lg font-semibold">{c.priceSummary}</dd>
              </div>
            </dl>
            <p className="text-sm">Subscription prices only. Our {FREE_PLAN.name} commission covers the payment charge and tax; on {PREMIUM_PLAN.name} they are separate.</p>
          </aside>
        </section>

        <section id="comparison" className={SECTION} aria-labelledby="comparison-heading">
          <h2 id="comparison-heading" className={H2}>Pricing and features side by side</h2>
          <div role="region" aria-label="Scrollable feature comparison" tabIndex={0} className="mt-5 overflow-x-auto rounded-xl border-2 border-[color:var(--border-1)] bg-[var(--bg-surface)]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border-1)] bg-[var(--bg-sunken)]">
                  <th scope="col" className="p-4">Feature</th>
                  <th scope="col" className="bg-[var(--bg-brand)] p-4 text-[color:var(--fg-on-brand)]">Meeticulous</th>
                  <th scope="col" className="p-4">{c.name}</th>
                </tr>
              </thead>
              <tbody>
                {sharedRows(c).map(([label, ours, theirs]) => (
                  <tr key={label} className="border-b border-[color:var(--border-1)] align-top last:border-0">
                    <th scope="row" className="p-4 font-semibold">{label}</th>
                    <td className="bg-[var(--bg-blush)] p-4">{ours}</td>
                    <td className="p-4">{cell(theirs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-sm">
            &ldquo;Not listed&rdquo; means the {c.name} pages we read don&rsquo;t say. It doesn&rsquo;t mean they can&rsquo;t.
            On {FREE_PLAN.name}, our {STARTER_COMMISSION_PCT}% on appointments covers the payment charge and tax; on {PREMIUM_PLAN.name}, you pay them. {/Stripe/.test(c.payments) && `${STRIPE_INDIA} `}Prices checked {CHECKED_LABEL} on{' '}
            <a href={c.source} target="_blank" rel="nofollow noopener noreferrer" className="underline underline-offset-2">{c.name} pricing</a>.
            Meeticulous is not affiliated with {c.name}.
          </p>
        </section>

        <section className={SECTION} aria-labelledby="choosing">
          <h2 id="choosing" className={H2}>Which one fits your work?</h2>
          <p className="mt-3 max-w-3xl leading-relaxed">{NOT_YET}</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {[
              ['Choose Meeticulous if', chooseUs, 'mt-card mt-card--blush'],
              [`Choose ${c.name} if`, chooseThem, 'mt-card mt-card--outline'],
            ].map(([title, points, className]) => (
              <div key={title} className={className}>
                <h3 className="text-lg font-bold text-[color:var(--fg-brand)]">{title}</h3>
                <ul className="list-disc space-y-2 pl-5 leading-relaxed">
                  {points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <PageByline inline className="mt-10" />
        <section id="faq" className={SECTION} aria-labelledby="faq-heading">
          <h2 id="faq-heading" className={H2}>Frequently asked questions</h2>
          <div className="mt-5 divide-y divide-[color:var(--border-1)] rounded-xl bg-[var(--bg-surface)] px-5 sm:px-8">
            {faqs.map(({ q, a }) => (
              <details key={q} name="faq" className="group py-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-2 font-semibold text-[color:var(--fg-brand)] [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
                </summary>
                <p className="max-w-3xl pb-3 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={SECTION} aria-labelledby="related-comparisons-heading">
          <h2 id="related-comparisons-heading" className={H2}>More comparisons</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ...COMPETITOR_LIST.filter(({ key }) => key !== competitor).map(({ path, name }) => [path, `Meeticulous vs ${name}`]),
              ['/compare', 'All booking tool comparisons'],
            ].map(([path, label]) => (
              <li key={path}>
                <Link to={path} className={RELATED}>
                  {label}
                  <ArrowRight size={15} className="ml-auto shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
