// Hero of /compare/zoho-bookings-alternative (redesign step 1, 2026-12-23).
// Layout follows zoho.com/bookings: a dark band, a big left-aligned headline, a white
// card on the right and one line drawing along the bottom edge. Centred on tablets,
// left-aligned again on phones. Colours, type and artwork are Meeticulous's own.
// No scroll or load animation: the h1 is the LCP element.

import { Link } from 'react-router-dom';
import { CalendarPlus, Smartphone, Receipt, Landmark, Check } from 'lucide-react';
import { COMPETITORS } from '../../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN } from '../../../data/plans';

const FREE_MO = `₹${FREE_PLAN.monthly.toLocaleString('en-IN')}`;
const CRUMB = 'inline-flex min-h-[44px] items-center text-blush hover:text-white hover:no-underline';

// The three times shown on step 1. The booked one carries the pink dot (BRAND_RULES: pink dot = booked).
const SLOTS = [['10 am'], ['11 am', true], ['12 pm']];

function FlowCard({ payout }) {
  // Same worked example as the FAQ and /host-fees: ₹1,000 on Pro, plus the client's flat ₹10 Platform Fee.
  const steps = [
    {
      icon: CalendarPlus, t: 'Client picks a slot', s: 'On your booking page',
      extra: (
        <span className="mt-3 flex gap-2">
          {SLOTS.map(([time, booked]) => (
            <span
              key={time}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-sm border-2 text-[13px] font-medium ${booked ? 'border-maroon bg-maroon text-white' : 'border-pink-300 bg-pink-100 text-maroon'}`}
            >
              {booked && <span className="h-1.5 w-1.5 rounded-full bg-pink" />}{time}
            </span>
          ))}
        </span>
      ),
    },
    { icon: Smartphone, t: 'Pays by UPI or card', s: 'Through Razorpay', value: '₹1,010' },
    { icon: Receipt, t: 'Meeticulous collects it', s: 'No gateway of your own' },
    { icon: Landmark, t: 'Settled to your bank', s: 'After a one-time KYC' },
  ];

  return (
    <div className="mx-auto w-full max-w-[488px] rounded-xl bg-white p-6 text-left sm:p-8">
      <p className="text-lg font-semibold text-ink">How a paid booking flows</p>
      <p className="mt-0.5 text-sm text-muted">Example: a ₹1,000 session on {PREMIUM_PLAN.name}</p>
      <ol className="mt-6" aria-label="How a paid booking flows on Meeticulous">
        {steps.map((f, i) => (
          <li key={f.t} className="relative flex gap-4 pb-5 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[19px] top-10 w-0.5 bg-blush" />}
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush text-maroon">
              <f.icon size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block text-[15px] font-semibold leading-snug text-ink">{f.t}</span>
                  <span className="block text-[13px] leading-normal text-muted">{f.s}</span>
                </span>
                {f.value && <span className="text-[15px] font-semibold tabular-nums text-ink">{f.value}</span>}
              </span>
              {f.extra && <span aria-hidden className="block">{f.extra}</span>}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 rounded-md bg-blush px-5 py-4">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-ink">Indicative payout</span>
          <span className="text-2xl font-semibold tabular-nums text-maroon">{payout}</span>
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">On Pro, after the payment charge of {PRICES.gatewayFull} and {PRICES.tds} TDS. On Starter, you get {PRICES.starterOn1000}: our {PRICES.starterCut} covers both.</p>
      </div>
    </div>
  );
}

export default function Hero({ payout }) {
  return (
    <section className="relative isolate overflow-hidden bg-maroon px-5 pb-24 pt-4 sm:px-8 sm:pb-28 xl:px-10 xl:pb-32 xl:pt-8">
      <img
        src="/brand/ds/02-ee/mt-ee-thread-rose.svg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-3 left-1/2 -z-10 w-[1100px] max-w-none -translate-x-1/2 opacity-30 xl:left-[-6%] xl:w-[112%] xl:translate-x-0"
      />
      <div className="mx-auto grid w-full max-w-[1280px] items-center gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,488px)] xl:gap-14">
        <div className="sm:text-center xl:text-left">
          <nav aria-label="Breadcrumb" className="text-[13px] text-blush">
            <ol className="flex flex-wrap items-center gap-x-2 sm:justify-center xl:justify-start">
              <li><Link to="/" className={CRUMB}>Home</Link></li>
              <li aria-hidden>›</li>
              <li><Link to="/compare" className={CRUMB}>Compare</Link></li>
              <li aria-hidden>›</li>
              <li><span aria-current="page" className="font-medium text-white">{COMPETITORS.zoho.name}</span></li>
            </ol>
          </nav>
          <h1 className="mt-3 max-w-[732px] text-[clamp(2.75rem,5vw,4.5rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-white [text-wrap:balance] sm:mx-auto xl:mx-0">
            Zoho Bookings alternative with UPI{' '}
            <span className="whitespace-nowrap text-pink">built in</span>
          </h1>
          <p className="mt-5 max-w-[570px] text-[17px] leading-relaxed text-blush sm:mx-auto xl:mx-0 xl:text-[19px] xl:leading-[1.6]">
            Meeticulous is a Zoho Bookings alternative built for India. Clients pay by UPI or card when they book, and we
            collect the money and settle it to your bank after a one-time KYC, so you don&rsquo;t need your own payment
            gateway. The {FREE_PLAN.name} plan costs {FREE_MO} a month.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center xl:justify-start">
            <Link to="/become-a-host" className="mt-btn mt-btn--l mt-btn--onbrand hover:no-underline">Start free</Link>
            <a
              href="#side-by-side"
              className="mt-btn mt-btn--l [--_bd:var(--mt-pink)] [--_bg:transparent] hover:no-underline hover:[--_bg:var(--mt-maroon-dark)] active:[--_bg:var(--maroon-800)]"
            >
              See the side-by-side
            </a>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-blush sm:justify-center xl:justify-start">
            {[`${FREE_PLAN.name} plan: ${FREE_MO} a month`, 'UPI + cards via Razorpay'].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5"><Check size={16} className="text-pink" aria-hidden />{t}</li>
            ))}
          </ul>
        </div>
        <FlowCard payout={payout} />
      </div>
    </section>
  );
}
