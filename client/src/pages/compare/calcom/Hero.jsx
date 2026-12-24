// /compare/cal-com-alternative: hero.
//
// Layout follows cal.com's own hero (centred headline with small product chips set between
// the words, then a wide panel holding a product window). Everything in it is Meeticulous:
// our type, colours, mascots, the page's one ee thread and our real checkout, played by BookingDemo.
//
// The chips are drawn with CSS content (data-text), so the h1 text stays exactly
// "Cal.com alternative for India" for search engines and screen readers.

import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { FREE_PLAN, PREMIUM_PLAN } from '../../../data/plans';
import BookingDemo from './BookingDemo';
import { inr } from './shared';


const CHIP = 'relative -top-[0.08em] mr-[0.18em] inline-flex h-[0.8em] items-center gap-[0.12em] rounded-sm px-[0.2em] align-middle sm:rounded-md';
const CHIP_TEXT = 'font-sans text-[max(0.25em,12px)] font-semibold leading-none tracking-normal before:content-[attr(data-text)]';

function Headline() {
  return (
    <h1 id="page-title" className="mx-auto mb-0 mt-6 max-w-[980px] text-balance font-display text-[clamp(2.625rem,6.6vw,5rem)] font-extrabold leading-[1.08] tracking-[-0.04em] text-maroon">
      Cal.com{' '}
      <span aria-hidden="true" className={`${CHIP} bg-maroon text-white`}>
        <span className="h-[0.16em] w-[0.16em] rounded-full bg-pink" />
        <span data-text="Thu 4:30" className={CHIP_TEXT} />
      </span>
      alternative for{' '}
      <span aria-hidden="true" className={`${CHIP} bg-blush text-maroon`}>
        {/* Rupy looks after money (BRAND_RULES mascots). */}
        <img src="/home/pay-180.webp" alt="" width="180" height="154" className="-my-[0.2em] h-[0.95em] w-auto max-w-none" />
        <span data-text="UPI" className={CHIP_TEXT} />
      </span>
      India
    </h1>
  );
}

export default function Hero() {
  return (
    <section aria-labelledby="page-title" className="px-3 pt-10 sm:px-6 sm:pt-16 lg:pt-20">
      <div className="mx-auto max-w-5xl px-2 text-center">
        <nav aria-label="Breadcrumb" className="text-sm">
          <ol className="flex flex-wrap items-center justify-center gap-2">
            <li><Link to="/" className="-my-3 inline-block py-3">Home</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li><Link to="/compare" className="-my-3 inline-block py-3">Compare</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li aria-current="page" className="font-semibold text-maroon">Cal.com alternative</li>
          </ol>
        </nav>
        <Headline />
        <p className="mx-auto mt-6 max-w-[720px] text-pretty text-base leading-relaxed text-ink sm:text-lg">
          Cal.com is free for one person and takes booking payments through Stripe, PayPal or Cal Pay. Meeticulous is built for professionals in India: clients pay by UPI or card when they book, and plans are priced in rupees with GST included.
        </p>
        <div className="mx-auto mt-8 grid max-w-[560px] gap-3 sm:grid-cols-2 sm:gap-4">
          <Link to="/become-a-host" className="mt-btn mt-btn--l hover:text-white hover:no-underline">
            {/* White disc: Google's colours are lost on maroon. Hosts sign up with Google on the next page. */}
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white">
              <img src="/assets/brands/google.svg" alt="" width="18" height="18" />
            </span>
            Get Started - Free
          </Link>
          <a href="#comparison" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">Compare Side by Side</a>
        </div>
        <p className="mt-4 text-sm text-neutral-700">
          {inr(FREE_PLAN.monthly)} on {FREE_PLAN.name}. {inr(PREMIUM_PLAN.monthly)} a month on {PREMIUM_PLAN.name}.
        </p>
      </div>
      <div className="relative mx-auto mt-10 max-w-7xl overflow-hidden rounded-xl bg-maroon px-3 pb-6 pt-20 sm:mt-14 sm:rounded-3xl sm:px-8 sm:pb-8 sm:pt-24 xl:px-12">
        <img src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" width="820" height="101" className="absolute right-[-250px] top-5 h-16 w-auto max-w-none sm:h-20" />
        {/* Pal looks after bookings, and stands on the window. */}
        <img src="/about/mascot-pal.png" alt="" width="400" height="400" className="absolute left-6 top-3 h-20 w-auto sm:left-12 sm:top-2 sm:h-[104px] xl:left-24" />
        <div className="relative"><BookingDemo /></div>
      </div>
    </section>
  );
}
