// /compare/tidycal-alternative, section 1 (docs/compare-tidycal-redesign.md).
// Centred copy between two columns of calendar-slot tiles that run off the page edges.

import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { FREE_PLAN, PREMIUM_PLAN, PLATFORM_FEE_LABEL } from '../../../data/plans';
import { C, HEADING, DS, STARTER_NOTE, inr, keepTogether } from './shared';
import './hero.css';

const ILLO = `${DS}/04-illustrations/mt-illo`;

function Tile({ i, shape, tone, children }) {
  return <div className={`tc-tile tc-tile--${shape} ${tone}`} style={{ '--i': i }}>{children}</div>;
}
const Illo = ({ name }) => <img src={`${ILLO}-${name}.svg`} alt="" width="240" height="160" loading="lazy" className="w-[132%] max-w-none" />;
// Slot states from the kit: open = soft rose with a rose edge, booked = maroon with the pink dot.
const OpenSlot = ({ i, time }) => (
  <Tile i={i} shape="square" tone="border-2 border-[color:var(--status-open-line)] bg-[var(--status-open)]">
    <span className="whitespace-nowrap text-sm font-semibold text-maroon lg:text-base">{time}</span>
  </Tile>
);
const BookedSlot = ({ i, time }) => (
  <Tile i={i} shape="square" tone="bg-maroon">
    <span className="flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-white lg:gap-2 lg:text-base">
      <span className="h-2.5 w-2.5 rounded-full bg-pink" />{time}
    </span>
  </Tile>
);
const Pal = () => <img src="/about/mascot-pal.png" alt="" width="400" height="400" loading="lazy" className="w-[86%] self-end" />;

export default function Hero({ lead }) {
  const prices = [
    ['Meeticulous', `${inr(FREE_PLAN.monthly)} on ${FREE_PLAN.name}, ${inr(PREMIUM_PLAN.monthly)} / month on ${PREMIUM_PLAN.name}`],
    [C.name, C.priceSummary],
  ];

  return (
    <section className="relative overflow-hidden" aria-labelledby="page-title">
      <div className="tc-tiles tc-tiles--side tc-tiles--left hidden lg:grid" aria-hidden="true">
        <Tile i={0} shape="tall tc-tile--arch" tone="bg-maroon"><Pal /></Tile>
        <OpenSlot i={1} time="10:30 am" />
        <Tile i={2} shape="square tc-tile--quarter" tone="bg-rose" />
      </div>
      <div className="tc-tiles tc-tiles--side tc-tiles--right hidden lg:grid" aria-hidden="true">
        <Tile i={1} shape="tall tc-tile--dome" tone="bg-maroon-dark"><Illo name="reminder-dark" /></Tile>
        <BookedSlot i={2} time="4:00 pm" />
      </div>

      <div className="relative mx-auto max-w-[60rem] px-5 pb-12 pt-14 text-center sm:px-8 sm:pt-20 lg:pb-20 lg:pt-24">
        <nav aria-label="Breadcrumb" className="text-sm">
          <ol className="flex flex-wrap items-center justify-center gap-2">
            <li><Link to="/" className="-my-3 inline-block py-3">Home</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li><Link to="/compare" className="-my-3 inline-block py-3">Compare</Link></li>
            <li aria-hidden="true"><ChevronRight size={14} /></li>
            <li aria-current="page" className="font-semibold text-[color:var(--fg-brand)]">{HEADING}</li>
          </ol>
        </nav>
        <h1 id="page-title" className="mb-0 mt-5 text-balance font-display text-[clamp(2.25rem,5vw,4rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-maroon">
          {HEADING} for India
        </h1>
        <p className="mx-auto mt-6 max-w-[38rem] text-pretty text-base leading-relaxed text-[color:var(--fg-2)] sm:text-lg">{lead}</p>

        <div className="mx-auto mt-9 max-w-[24rem]">
          <Link to="/become-a-host" className="mt-btn mt-btn--primary mt-btn--l mt-btn--block hover:no-underline">Start free</Link>
          <p className="mb-0 mt-3 text-sm text-[color:var(--fg-2)]">{STARTER_NOTE}</p>
        </div>
        <div className="mx-auto mt-6 flex max-w-[36rem] items-center gap-4 text-sm text-[color:var(--fg-2)]" aria-hidden="true">
          <span className="h-px flex-1 bg-[var(--border-1)]" />or<span className="h-px flex-1 bg-[var(--border-1)]" />
        </div>
        <a href="#comparison" className="mt-btn mt-btn--ghost mt-2 hover:no-underline">Compare side by side</a>

        <h2 id="hero-prices" className="sr-only">What each one costs</h2>
        <dl aria-labelledby="hero-prices" className="mx-auto mb-0 mt-9 grid max-w-[40rem] gap-6 sm:grid-cols-2 sm:gap-0 sm:divide-x-2 sm:divide-[color:var(--border-1)]">
          {prices.map(([name, price]) => (
            <div key={name} className="sm:px-6">
              <dt className="text-sm text-[color:var(--fg-2)]">{name}</dt>
              <dd className="mb-0 ml-0 mt-1 text-balance font-semibold text-ink">{keepTogether(price)}</dd>
            </div>
          ))}
        </dl>
        <p className="mb-0 mt-5 text-sm text-[color:var(--fg-2)]">Subscription prices only. Commission and the {PLATFORM_FEE_LABEL} are separate, and so is the payment charge on Meeticulous {PREMIUM_PLAN.name} and {C.name}.</p>
      </div>

      <div className="tc-tiles tc-tiles--row grid pb-8 lg:hidden" aria-hidden="true">
        <OpenSlot i={0} time="10:30 am" />
        <Tile i={1} shape="square" tone="bg-maroon"><Pal /></Tile>
        <Tile i={2} shape="square" tone="bg-blush"><Illo name="availability-light" /></Tile>
        <Tile i={3} shape="square" tone="bg-maroon-dark"><Illo name="reminder-dark" /></Tile>
        <BookedSlot i={4} time="4:00 pm" />
      </div>
    </section>
  );
}
