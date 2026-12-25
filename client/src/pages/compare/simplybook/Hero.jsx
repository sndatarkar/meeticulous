// Hero of /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 1).
//
// Layout follows simplybook.me's homepage hero: centred copy, a badge above, two pill
// buttons, pale circles, then one large product window. Everything drawn is ours.
// Facts come in as props from the page, which derives them from competitors.js / plans.js.

import { Link } from 'react-router-dom';
import { ArrowDown, BadgeCheck, Check } from 'lucide-react';
import { CHECKED_LABEL } from '../../../data/competitors';
import '../simplybookComparison.css';

const DIAL_MAX = 200; // bookings a month at the far end, the same scale as the meter further down
const CRUMB = 'inline-block py-1 text-muted hover:text-maroon hover:no-underline';

/* 0 to DIAL_MAX bookings a month. The ink stub is where SimplyBook.me's free plan
   stops, the maroon arc is ours and runs all the way round. Decorative, so the same two
   limits are always written out beside it. */
function LimitDial({ cap }) {
  const arc = (r) => `M${160 - r} 156 A${r} ${r} 0 0 1 ${160 + r} 156`;
  return (
    <svg viewBox="0 0 320 172" className="block h-auto w-full" aria-hidden="true" focusable="false">
      <path className="sbx-dial__track" d={arc(112)} pathLength="100" />
      <path className="sbx-dial__cap" d={arc(112)} pathLength="100" strokeDasharray={`${(cap / DIAL_MAX) * 100} 100`} />
      <path className="sbx-dial__ours" d={arc(138)} pathLength="100" />
    </svg>
  );
}

function PlanLimit({ name, mark, limit, ours }) {
  return (
    <li className={`flex items-center justify-between gap-2 rounded-xl p-4 sm:flex-col sm:items-start sm:justify-center sm:gap-4 sm:p-6 ${ours ? 'bg-blush' : 'bg-cream'}`}>
      <span className="flex items-center gap-2 text-sm leading-snug text-muted sm:gap-3">
        <img src={mark} alt="" width="28" height="28" className="h-6 w-6 shrink-0 max-[359px]:hidden sm:h-7 sm:w-7" />
        <span><span className="block font-semibold text-ink">{name} </span>free plan</span>
      </span>
      <span className="text-right sm:text-left">
        <span className={`block whitespace-nowrap font-display text-2xl font-extrabold leading-none tracking-[-0.03em] sm:text-[34px] ${ours ? 'text-maroon' : 'text-ink'}`}>{limit} </span>
        {/* On a phone the heading right above already says it. */}
        <span className="mt-2 hidden text-sm text-muted sm:block">bookings a month</span>
      </span>
    </li>
  );
}

export default function Hero({ rival, rivalMark, cap, freePlan, proPlan, commission, monthly }) {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-white px-5 pb-16 pt-6 sm:px-8 sm:pt-8 lg:pb-20">
      <span aria-hidden="true" className="sbx-circle sbx-circle--a" />
      <span aria-hidden="true" className="sbx-circle sbx-circle--b" />
      <span aria-hidden="true" className="sbx-circle sbx-circle--c" />
      <span aria-hidden="true" className="sbx-circle sbx-circle--d" />

      <div className="mx-auto max-w-[860px] text-center">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center justify-center gap-1.5 text-[13px] text-muted">
            <li><Link to="/" className={CRUMB}>Home</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link to="/compare" className={CRUMB}>Compare</Link></li>
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="font-medium text-ink">SimplyBook Alternative</li>
          </ol>
        </nav>

        <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-blush px-4 py-2 text-sm font-medium text-maroon lg:mt-10">
          <BadgeCheck size={16} aria-hidden="true" /> Facts checked {CHECKED_LABEL}
        </p>

        <h1 id="hero-title" className="mb-0 mt-5 text-balance text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] sm:text-[52px] lg:text-[60px]">
          SimplyBook.me alternative with <span className="text-rose">no booking cap</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[680px] text-pretty text-base leading-relaxed text-ink sm:text-lg">
          Meeticulous is a SimplyBook.me alternative built for India. Its free {freePlan} plan has no monthly
          booking cap (SimplyBook.me&rsquo;s free plan covers {cap}), takes UPI and cards at booking and bills in rupees.
        </p>

        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Link to="/become-a-host" className="mt-btn mt-btn--l hover:text-white hover:no-underline">Start free</Link>
          <a href="#side-by-side" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">
            See the comparison <ArrowDown size={20} aria-hidden="true" />
          </a>
        </div>

        <p className="mx-auto mt-5 max-w-[680px] text-pretty text-sm leading-relaxed text-muted">
          You pay {commission.free} per paid booking, payment charge and tax included, or {monthly} a month on {proPlan} for {commission.premium} commission on appointments.
        </p>
      </div>

      <div className="relative mx-auto mt-12 max-w-[1040px] lg:mt-16">
        <div className="sbx-window">
          <div className="sbx-window__cover">
            <img src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" width="820" height="101" className="sbx-thread" />
          </div>
          <div className="sbx-window__body">
            <div className="sbx-window__dial">
              <p id="hero-limits" className="text-center text-base font-semibold text-ink">Free-plan bookings per month</p>
              <div className="relative mt-3">
                <LimitDial cap={cap} />
                <p aria-hidden="true" className="absolute inset-x-0 bottom-1 text-center">
                  <span className="block font-display text-[34px] font-extrabold leading-none tracking-[-0.03em] text-maroon sm:text-[40px]">No cap</span>
                  <span className="mt-1.5 block text-xs text-muted sm:text-sm">on the free {freePlan} plan</span>
                </p>
              </div>
            </div>
            <ul role="list" aria-labelledby="hero-limits" className="sbx-window__plans">
              <PlanLimit name={rival.name} mark={rivalMark} limit={`Up to ${cap}`} />
              <PlanLimit name="Meeticulous" mark="/brand/ds/01-logo/icon/mt-icon-color.svg" limit="Unlimited" ours />
            </ul>
          </div>
        </div>
      </div>

      <ul role="list" className="mx-auto mt-8 flex max-w-[1040px] flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm font-medium text-ink">
        {['Free plan, no booking cap', 'UPI via Razorpay'].map((t) => (
          <li key={t} className="inline-flex items-center gap-2"><Check size={16} className="text-maroon" aria-hidden="true" />{t}</li>
        ))}
      </ul>
    </section>
  );
}
