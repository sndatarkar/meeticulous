import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CalendarDays, Check, ChevronDown, ChevronRight, CreditCard } from 'lucide-react';
import Seo from '../../components/common/Seo';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL } from '../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, PLAN_MATRIX } from '../../data/plans';
import { TESTIMONIALS } from '../../data/testimonials';
import { SITE_URL, comparisonGraphJsonLd } from '../../utils/seo';
import './bookASlothComparison.css';

const sloth = COMPETITORS.bookasloth;
const heading = 'Book A Sloth alternative';
const description = 'Looking for a Book A Sloth alternative? See how Meeticulous compares on subscription prices, commission, UPI payments, and WhatsApp reminders.';
const canonical = `${SITE_URL}${sloth.path}`;
const inr = (amount) => `₹${amount.toLocaleString('en-IN')}`;
// Rates come from PLAN_MATRIX, so this page moves with the canonical pricing.
const commission = PLAN_MATRIX[0].rows.find((row) => row.label === 'Commission on appointments');
const goodsCommission = PLAN_MATRIX[0].rows.find((row) => row.label === 'Commission on products, courses & memberships');
const proAppointmentRate = commission.premium.split(',')[0];
const sectionHeading = 'font-[family-name:var(--font-display)] text-3xl font-extrabold tracking-[-0.03em] text-[color:var(--fg-brand)] sm:text-4xl';
const headingAccent = 'text-[color:var(--maroon-600)]';
const sectionSpacing = 'mt-10 scroll-mt-24 pt-8 sm:mt-16 sm:pt-12';
const exampleRevenue = 10000;
const starterRate = Number.parseFloat(commission.free);
const slothRate = Number.parseFloat(sloth.commission); // "5% on Sloth, …"
const exampleCommission = inr(exampleRevenue * starterRate / 100);
const slothExampleCommission = inr(exampleRevenue * slothRate / 100);
// Monthly bookings at which Pro's flat price equals a commission rate, to the nearest ₹100.
const proBreakEven = (rate) => inr(Math.round(PREMIUM_PLAN.monthly / rate) * 100);
const heroTestimonial = TESTIMONIALS.find(({ name }) => name === 'Vishal Chaware');
const hostTestimonials = TESTIMONIALS.filter(({ name }) => [
  'Ar. Pranav Kadoo', 'Dr. Yukta Bawankar', 'Tushar Malvi',
].includes(name));

const bookingSteps = [
  { Icon: CalendarDays, title: 'Pick a time', detail: 'Clients choose an available time from your booking page.' },
  { Icon: CreditCard, title: 'Pay at checkout', detail: 'Clients pay by UPI or card through Razorpay.' },
  { Icon: Bell, title: 'Get a reminder', detail: 'WhatsApp reminder availability depends on the plan.' },
];

const switchingSteps = [
  ['Set up your services', 'Add your prices, durations, and availability to your Meeticulous booking page.'],
  ['Test your booking flow', 'Connect your calendar, finish payment setup, and check what clients see when they book.'],
  ['Update your public links', 'Replace the links on your site, social profiles, and WhatsApp templates. Review existing Book A Sloth appointments before moving your clients over.'],
];

const rows = [
  ['Free plan', `${FREE_PLAN.name}: unlimited bookings, ${commission.free} per paid booking`, sloth.freePlan],
  ['Paid subscription', `${PREMIUM_PLAN.name}: ${inr(PREMIUM_PLAN.monthly)} / month or ${inr(PREMIUM_PLAN.yearly)} / year`, sloth.paidFrom],
  ['Billing currency', 'INR, GST included', sloth.currency],
  ['Commission on appointments', `${commission.free} on ${FREE_PLAN.name}, ${proAppointmentRate} on ${PREMIUM_PLAN.name}`, sloth.commission],
  ['Commission on products, courses & memberships', `${goodsCommission.free} on ${FREE_PLAN.name}, ${goodsCommission.premium} on ${PREMIUM_PLAN.name}`, 'Not listed'],
  ['Booking payments', 'UPI and cards via Razorpay', sloth.payments],
  ['WhatsApp reminders', `First 14 days of bookings on ${FREE_PLAN.name}; every booking on ${PREMIUM_PLAN.name}`, sloth.whatsapp],
  ['GST invoices', 'For the Meeticulous platform fee; you invoice your own service', 'Available on both plans'],
  ['Online and in-person appointments', 'Available on both plans', sloth.appointments],
  ['Digital products', 'Unlimited on both plans', sloth.digitalProducts],
];

const faqs = [
  {
    q: 'Can I start for free on both platforms?',
    a: `Yes. Meeticulous ${FREE_PLAN.name} and the free Sloth plan both have no subscription fee and include unlimited bookings. Meeticulous charges ${commission.free} on paid appointments, and Book A Sloth charges 5%.`,
  },
  {
    q: 'Can my clients pay by UPI when they book?',
    a: 'Yes. Both platforms take UPI payments at checkout. Meeticulous runs them through Razorpay.',
  },
  {
    q: 'Is Meeticulous Pro commission-free?',
    a: `${PREMIUM_PLAN.name} charges ${proAppointmentRate} Meeticulous platform commission on appointments and ${goodsCommission.premium} on products, courses and memberships, everything included. On appointments, payment gateway fees are separate and still apply when you take an online payment.`,
  },
  {
    q: 'How do WhatsApp reminders work on the free plans?',
    a: `Meeticulous ${FREE_PLAN.name} includes WhatsApp reminders for your first 14 days of bookings. Book A Sloth lists WhatsApp reminders as limited on its free plan. Both paid plans include WhatsApp reminders.`,
  },
];

export default function BookASlothVsMeeticulous() {
  const [billing, setBilling] = useState('monthly');
  const yearly = billing === 'yearly';

  return (
    <div className="book-a-sloth-comparison bg-[var(--bg-page)] px-5 py-14 text-[color:var(--fg-1)] sm:px-8 sm:py-20">
      <Seo
        title={`${heading} | Pricing and features`}
        description={description}
        canonical={canonical}
        image={ogCard('lp-bookasloth-vs-meeticulous')}
        jsonLd={comparisonGraphJsonLd({ canonical, name: heading, description, breadcrumbName: heading, faqs })}
      />
      <div className="mx-auto max-w-7xl">
        <section className="grid items-center gap-10 py-8 sm:py-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16" aria-labelledby="page-title">
          <div>
            <nav aria-label="Breadcrumb" className="mb-5 text-sm">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link to="/">Home</Link></li>
                <li aria-hidden="true"><ChevronRight size={14} /></li>
                <li><Link to="/compare">Compare</Link></li>
                <li aria-hidden="true"><ChevronRight size={14} /></li>
                <li aria-current="page" className="font-semibold text-[color:var(--fg-brand)]">Book A Sloth alternative</li>
              </ol>
            </nav>
            <h1 id="page-title" className="font-[family-name:var(--font-display)] text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-[color:var(--fg-brand)] sm:text-5xl xl:text-6xl">
              <span className={headingAccent}>Book A Sloth alternative</span>{' '}for India
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed">
              Meeticulous is a Book A Sloth alternative built for India. Clients pay by UPI or card when they book.
              Meeticulous {PREMIUM_PLAN.name} charges {proAppointmentRate} Meeticulous
              platform commission on appointments ({goodsCommission.premium} on products, courses and memberships) and costs <strong>{inr(PREMIUM_PLAN.monthly)} a month</strong>, compared with
              {' '}{sloth.monthlyPrice} for Sloth Active.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/become-a-host" className="mt-btn mt-btn--primary hover:no-underline">Start free</Link>
              <a href="#comparison" className="mt-btn mt-btn--secondary hover:no-underline">Compare side by side</a>
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {[`${FREE_PLAN.name} plan is ${inr(FREE_PLAN.monthly)}`, 'Sign in with Google', 'UPI + cards via Razorpay'].map((fact) => (
                <li key={fact} className="inline-flex items-center gap-1.5">
                  <Check size={14} aria-hidden="true" className="text-[color:var(--fg-brand)]" />
                  {fact}
                </li>
              ))}
            </ul>
          </div>

          <aside aria-labelledby="hero-prices" className="mt-card mt-card--blush mx-auto w-full max-w-md border-2 border-[color:var(--rupy-brown)]">
            <h2 id="hero-prices" className="font-[family-name:var(--font-display)] text-2xl font-extrabold">
              <span className={headingAccent}>Monthly cost</span>{' '}at {proAppointmentRate} appointment commission
            </h2>
            <dl className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[var(--radius-lg)] bg-[var(--rupy-brown)] p-4 text-[color:var(--rupy-cream)]">
                <dt className="font-semibold">Meeticulous {PREMIUM_PLAN.name}</dt>
                <dd className="text-xl font-bold"><span className="text-[color:var(--rupy-orange)]">{inr(PREMIUM_PLAN.monthly)}</span> <span className="text-sm font-normal">/ month</span></dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] p-4">
                <dt className="font-semibold">Sloth Active</dt>
                <dd className="text-xl font-bold">{sloth.monthlyPrice} <span className="text-sm font-normal">/ month</span></dd>
              </div>
            </dl>
            <p className="text-sm">GST included. Payment gateway fees are separate.</p>
            <a href="#booking-cost" className="inline-flex items-center gap-2 self-start font-semibold text-[color:var(--rupy-brown)] underline underline-offset-2">
              Compare yearly prices <ArrowRight size={16} aria-hidden="true" />
            </a>
            {heroTestimonial && (
              <figure className="border-t border-[color:var(--border-2)] pt-4">
                <blockquote className="text-sm leading-relaxed">&ldquo;{heroTestimonial.quote}&rdquo;</blockquote>
                <figcaption className="mt-3 flex items-center gap-3 text-sm">
                  <img src={heroTestimonial.avatar} alt="" width="40" height="40" className="rounded-full" />
                  <span>
                    <span className="block font-semibold">{heroTestimonial.name}</span>
                    {heroTestimonial.role}
                  </span>
                </figcaption>
              </figure>
            )}
          </aside>
        </section>

        <section className={sectionSpacing} aria-labelledby="booking-flow-heading">
            <h2 id="booking-flow-heading" className={sectionHeading}>
              <span className={headingAccent}>How clients book</span>{' '}on both platforms
            </h2>
            <ol className="mt-5 grid gap-4 md:grid-cols-3">
              {bookingSteps.map(({ Icon, title, detail }) => (
                <li key={title} className="mt-card items-start">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-lg)] bg-[var(--bg-blush)] text-[color:var(--fg-brand)]">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
        </section>

        <section id="comparison" className={sectionSpacing} aria-labelledby="comparison-heading">
          <h2 id="comparison-heading" className={sectionHeading}>
            <span className={headingAccent}>Pricing and features</span>{' '}side by side
          </h2>
          <div role="region" aria-label="Scrollable feature comparison" tabIndex={0} className="mt-5 overflow-x-auto rounded-[var(--radius-card)] border-2 border-[color:var(--border-1)] bg-[var(--bg-surface)] focus-visible:shadow-[var(--focus-ring)]">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[color:var(--border-1)] bg-[var(--bg-sunken)]">
                  <th scope="col" className="p-4">Feature</th>
                  <th scope="col" className="bg-[var(--bg-brand)] p-4 text-[color:var(--fg-on-brand)]">Meeticulous</th>
                  <th scope="col" className="p-4">{sloth.name}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, meticulous, competitor]) => (
                  <tr key={label} className="border-b border-[color:var(--border-1)] align-top last:border-0">
                    <th scope="row" className="p-4 font-semibold">{label}</th>
                    <td className="bg-[var(--bg-blush)] p-4">{meticulous}</td>
                    <td className="p-4">{competitor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-[color:var(--fg-1)]">
            Payment gateway charges are separate from subscription prices and platform commission. Book A Sloth pricing checked {CHECKED_LABEL}.{' '}
            <a href={sloth.source} target="_blank" rel="nofollow noopener noreferrer" className="underline underline-offset-2">Book A Sloth pricing</a>
          </p>
        </section>

        <section id="booking-cost" className={sectionSpacing} aria-labelledby="booking-cost-heading">
          <h2 id="booking-cost-heading" className={sectionHeading}>
            Compare the{' '}<span className={headingAccent}>paid plans</span>
          </h2>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm">Meeticulous {PREMIUM_PLAN.name}: {proAppointmentRate} commission on appointments, {goodsCommission.premium} on products, courses and memberships. Subscription prices include GST.</p>
            <div role="group" aria-label="Billing period" className="inline-flex gap-1 rounded-full border border-[color:var(--border-1)] bg-[var(--bg-surface)] p-1">
              {['monthly', 'yearly'].map((period) => (
                <button key={period} type="button" aria-pressed={billing === period}
                  className={billing === period ? 'mt-btn mt-btn--s' : 'mt-btn mt-btn--s mt-btn--ghost'}
                  onClick={() => setBilling(period)}>
                  {period === 'monthly' ? 'Monthly' : 'Yearly'}
                </button>
              ))}
            </div>
          </div>
          <div aria-live="polite" className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="mt-card mt-card--brand">
              <h3 className="mt-card__title text-lg font-bold">Meeticulous {PREMIUM_PLAN.name}</h3>
              <p><strong className="text-4xl tabular-nums text-[color:var(--rupy-orange)]">{inr(yearly ? PREMIUM_PLAN.yearly : PREMIUM_PLAN.monthly)}</strong> / {yearly ? 'year' : 'month'}</p>
              <p className="mt-card__body text-sm">WhatsApp reminders on every booking</p>
            </div>
            <div className="mt-card mt-card--blush">
              <h3 className="text-lg font-bold text-[color:var(--fg-brand)]">Sloth Active</h3>
              <p><strong className="text-4xl tabular-nums">{yearly ? sloth.yearlyPrice : sloth.monthlyPrice}</strong> / {yearly ? 'year' : 'month'}</p>
              <p className="text-sm">WhatsApp reminders included</p>
            </div>
          </div>
          <div className="mt-card mt-5">
            <h3 className="text-lg font-bold text-[color:var(--fg-brand)]">At {inr(exampleRevenue)} in monthly paid bookings</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                [`Meeticulous ${FREE_PLAN.name} at ${commission.free} appointment commission`, exampleCommission],
                [`Book A Sloth free plan at ${slothRate}% commission`, slothExampleCommission],
                [`Meeticulous ${PREMIUM_PLAN.name}`, inr(PREMIUM_PLAN.monthly)],
                ['Sloth Active', sloth.monthlyPrice],
              ].map(([label, cost]) => (
                <div key={label} className="rounded-[var(--radius-lg)] bg-[var(--bg-page)] p-4">
                  <dt className="text-sm">{label}</dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums">{cost}</dd>
                </div>
              ))}
            </dl>
            <p className="text-sm">
              Staying on a free plan? Theirs takes {slothRate}%, ours {starterRate}%. Past about {PRICES.breakEvenMonthly} a month,
              our {PREMIUM_PLAN.name} at {inr(PREMIUM_PLAN.monthly)} costs less than our {starterRate}%. Past about {proBreakEven(slothRate)}, it costs less than their {slothRate}%.
            </p>
            <p className="text-sm">Example assumes appointment bookings, monthly billing, and excludes payment gateway fees.</p>
            <Link to="/earnings-calculator" className="self-start font-semibold text-[color:var(--fg-brand)] underline underline-offset-2">
              Estimate your Meeticulous fees
            </Link>
          </div>
        </section>

        <section className={sectionSpacing} aria-labelledby="choosing">
          <h2 id="choosing" className={sectionHeading}>
            Which booking platform{' '}<span className={headingAccent}>fits your business?</span>
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div className="mt-card mt-card--blush">
              <h3 className="text-lg font-bold text-[color:var(--fg-brand)]">Choose Meeticulous for a lower paid subscription</h3>
              <p className="mt-2 leading-relaxed">
                If you want {proAppointmentRate} commission on appointments and WhatsApp reminders on every booking,
                Meeticulous {PREMIUM_PLAN.name} includes both at a lower monthly and yearly price.
                It also includes client notes and history, follow-ups, and unlimited digital products.
              </p>
            </div>
            <div className="mt-card mt-card--outline">
              <h3 className="text-lg font-bold text-[color:var(--fg-brand)]">Keep Book A Sloth if your current setup works</h3>
              <p className="mt-2 leading-relaxed">
                If clients already book through your SlothPage, factor in the time it takes to update those links
                and rebuild your services. Sloth Active already includes client notes, rebooking follow-ups,
                and unlimited digital products.
              </p>
            </div>
          </div>
        </section>

        <section className={sectionSpacing} aria-labelledby="switching">
          <h2 id="switching" className={sectionHeading}>
            <span className={headingAccent}>How to switch</span>{' '}from Book A Sloth
          </h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {switchingSteps.map(([title, detail], index) => (
              <li key={title} className="mt-card mt-card--outline">
                <span aria-hidden="true" className="mt-badge mt-badge--brand self-start">Step {index + 1}</span>
                <h3 className="font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed">{detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={sectionSpacing} aria-labelledby="host-testimonials-heading">
          <h2 id="host-testimonials-heading" className={sectionHeading}>
            What{' '}<span className={headingAccent}>Meeticulous hosts</span>{' '}say
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {hostTestimonials.map(({ quote, name, role, avatar }) => (
              <figure key={name} className="mt-card mt-card--outline">
                <blockquote className="flex-1 text-sm leading-relaxed">&ldquo;{quote}&rdquo;</blockquote>
                <figcaption className="flex items-center gap-3 text-sm">
                  <img src={avatar} alt="" width="40" height="40" loading="lazy" className="shrink-0 rounded-full" />
                  <span><span className="block font-semibold">{name}</span>{role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>



        <PageByline className="" />
        <section id="faq" className={sectionSpacing} aria-labelledby="faq-heading">
          <h2 id="faq-heading" className={sectionHeading}>
            Frequently asked{' '}<span className={headingAccent}>questions</span>
          </h2>
          <div className="mt-5 divide-y divide-[color:var(--border-1)] rounded-[var(--radius-card)] bg-[var(--bg-surface)] px-5 sm:px-8">
            {faqs.map(({ q, a }) => (
              <details key={q} name="faq" className="group py-2">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-[var(--radius-md)] py-2 font-semibold text-[color:var(--fg-brand)] focus-visible:shadow-[var(--focus-ring)] [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
                </summary>
                <p className="max-w-3xl pb-3 leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className={sectionSpacing} aria-labelledby="related-comparisons-heading">
          <h2 id="related-comparisons-heading" className={sectionHeading}>
            More <span className={headingAccent}>comparisons</span>
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {COMPETITOR_LIST.filter(({ key }) => key !== 'bookasloth').map(({ key, path, domain, name }) => (
              <li key={key}>
                <Link to={path} className="flex h-full min-h-14 items-center gap-3 rounded-[var(--radius-card)] border border-[color:var(--border-1)] bg-[var(--bg-surface)] p-4 text-sm font-semibold hover:no-underline hover:text-[color:var(--fg-brand)]">
                  <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`} alt="" width="20" height="20" loading="lazy" className="shrink-0 rounded-full" />
                  Meeticulous vs {name}
                  <ArrowRight size={15} className="ml-auto shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
            <li>
              <Link to="/compare" className="flex h-full min-h-14 items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-[color:var(--border-1)] p-4 text-sm font-semibold hover:no-underline hover:text-[color:var(--fg-brand)]">
                All booking tool comparisons
                <ArrowRight size={15} className="ml-auto shrink-0" aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
