// /compare/cal-com-alternative: "Pricing and features side by side".
//
// Layout follows cal.com's open feature breakdown: no box round the table, plan name and button
// above the answers, quiet rules. Our column is one continuous blush strip.
//
// On phones each row becomes a block: the label, then the two answers side by side with their
// names. Changing `display` drops native table semantics in some browsers, hence the ARIA roles.
//
// Rows come from sharedRows(), which reads data/plans.js and data/competitors.js. A null there
// means their pages don't say, so it shows "Not listed", never "No".

import { Link } from 'react-router-dom';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from '../../../data/plans';
import { CHECKED_LABEL, STRIPE_INDIA } from '../../../data/competitors';
import { sharedRows, cell } from '../BookingToolComparison';
import { C, FOCUS, TITLE, SECTION, COLUMN } from './shared';

const NAME = 'font-display text-xl font-extrabold leading-tight tracking-[-0.03em] sm:text-2xl lg:text-3xl';
const ANSWER = 'p-3 text-sm leading-relaxed text-ink sm:border-t-2 sm:px-5 sm:py-5 lg:px-8 lg:text-base';

// The column's name above each answer, phones only. Screen readers already get it from the column
// header, so it is aria-hidden, and drawn with CSS so the cell text stays the answer alone.
const Name = ({ of, className }) => (
  <span aria-hidden="true" data-name={of} className={`mb-1 block text-xs font-semibold before:content-[attr(data-name)] sm:hidden ${className}`} />
);

export default function Table() {
  return (
    <section id="comparison" aria-labelledby="comparison-heading" className={`${SECTION} scroll-mt-20`}>
      <div className={COLUMN}>
        <h2 id="comparison-heading" className={TITLE}>Pricing and features side by side</h2>

        <table
          role="table"
          aria-label={`Meeticulous and ${C.name}: pricing and features`}
          className="mt-8 block w-full border-separate border-spacing-0 text-left sm:mt-10 sm:table sm:table-fixed lg:mt-14"
        >
          <thead role="rowgroup" className="block pb-5 sm:table-header-group">
            <tr role="row" className="relative block sm:table-row">
              <th role="columnheader" scope="col" className="absolute p-0 sm:static sm:w-[28%] lg:w-[34%]">
                <span className="sr-only">Feature</span>
              </th>
              <th
                role="columnheader"
                scope="col"
                aria-labelledby="col-meeticulous"
                className="block rounded-t-xl bg-blush px-3 py-4 align-top max-sm:rounded-b-xl sm:table-cell sm:px-5 sm:pb-6 sm:pt-7 lg:px-8 lg:pb-8 lg:pt-9"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-start sm:gap-5">
                  <span id="col-meeticulous" className={`${NAME} text-maroon`}>Meeticulous</span>
                  <Link to="/become-a-host" className="mt-btn hover:text-white hover:no-underline">Start free</Link>
                </div>
              </th>
              <th role="columnheader" scope="col" className="absolute p-0 align-top sm:static sm:px-5 sm:pt-7 lg:px-8 lg:pt-9">
                <span className={`sr-only sm:not-sr-only ${NAME} text-ink`}>{C.name}</span>
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="block sm:table-row-group">
            {sharedRows(C).map(([label, ours, theirs]) => (
              <tr key={label} role="row" className="group grid grid-cols-2 gap-x-2 border-t-2 border-neutral-200 py-5 sm:table-row">
                <th role="rowheader" scope="row" className="col-span-2 p-0 pb-3 align-top text-base font-semibold leading-relaxed text-ink sm:border-t-2 sm:border-neutral-200 sm:py-5 sm:pr-5 sm:text-sm lg:text-base">
                  {label}
                </th>
                <td
                  role="cell"
                  className={`${ANSWER} bg-blush align-top font-medium max-sm:rounded-md sm:border-pink-300 sm:group-last:rounded-b-xl sm:group-last:pb-8`}
                >
                  <Name of="Meeticulous" className="text-maroon" />
                  {ours}
                </td>
                <td role="cell" className={`${ANSWER} align-top sm:border-neutral-200`}>
                  <Name of={C.name} className="text-neutral-700" />
                  {cell(theirs)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-neutral-700 sm:mt-8">
          &ldquo;Not listed&rdquo; means the {C.name} pages we read don&rsquo;t say. It doesn&rsquo;t mean they can&rsquo;t.
          Our {STARTER_COMMISSION_PCT}% on {FREE_PLAN.name} appointments covers the payment charge and tax; on {PREMIUM_PLAN.name}, you pay them. {STRIPE_INDIA} Prices checked {CHECKED_LABEL} on{' '}
          <a href={C.source} target="_blank" rel="nofollow noopener noreferrer" className={`rounded-xs underline underline-offset-2 ${FOCUS}`}>{C.name} pricing<span className="sr-only"> (opens in a new tab)</span></a>.
          Meeticulous is not affiliated with {C.name}.
        </p>
      </div>
    </section>
  );
}
