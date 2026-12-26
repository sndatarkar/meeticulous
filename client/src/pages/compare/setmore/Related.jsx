// Section 10: the answer to "Setmore alternatives". Every tool we compare in one table,
// tools that take UPI first, each linking to its own comparison. Facts come from
// data/competitors.js. It shares the cream ground of the questions above, so a hairline
// the width of the page's content opens it.
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { COMPETITORS, COMPETITOR_LIST, CHECKED_LABEL, STRIPE_INDIA } from '../../../data/competitors';
import { FREE_PLAN } from '../../../data/plans';
import { Value } from './CompareTable';
import { commission } from './facts';

const upiRank = ({ upi }) => (upi === true ? 0 : upi ? 1 : 2);
const OTHERS = COMPETITOR_LIST.filter((c) => c.key !== 'setmore').sort((a, b) => upiRank(a) - upiRank(b));
const TAKES_UPI = OTHERS.filter((c) => c.upi === true).map((c) => c.name).join(' and ');
const { zoho, calcom, tidycal } = COMPETITORS;

const LINK = 'inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-4';

export default function Related() {
  return (
    <section id="alternatives" aria-labelledby="related-title" className="scroll-mt-20 bg-canvas px-5 pb-16 sm:px-8 sm:pb-20 lg:pb-32">
      <div className="mx-auto max-w-[1160px] border-t border-ink/10 pt-12 sm:pt-16 lg:pt-20">
        <h2 id="related-title" className="mb-0 max-w-3xl text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary lg:text-[40px]">
          What are the best Setmore alternatives in India?
        </h2>
        <p className="mt-5 max-w-3xl text-pretty text-base leading-relaxed text-ink lg:text-lg">
          It depends on how your clients pay. For UPI at booking, look at Meeticulous, {TAKES_UPI}, or {zoho.name}, which takes
          UPI through Razorpay on its Premium plan. If your clients pay by international card, {calcom.name} and {tidycal.name} both
          have free plans that take Stripe or PayPal. {STRIPE_INDIA}
        </p>

        <table role="table" aria-describedby="alternatives-note" className="smx-table mt-10 lg:mt-14">
          <caption className="sr-only">Setmore alternatives compared: UPI at booking and free plans</caption>
          <tbody role="rowgroup">
            <tr role="row" className="smx-table__bar">
              <th role="columnheader" scope="col">Booking tool</th>
              <th role="columnheader" scope="col" className="smx-table__name">UPI at booking</th>
              <th role="columnheader" scope="col" className="smx-table__name">Free plan</th>
            </tr>
            {[{ key: 'ours', name: 'Meeticulous', upi: true, freePlan: `Yes: unlimited bookings, ${commission.free} on paid bookings, payment charge and tax included (${FREE_PLAN.name})` }, ...OTHERS].map((c) => (
              <tr key={c.key} role="row" className="smx-table__row">
                <th role="rowheader" scope="row">
                  {c.path ? (
                    <Link to={c.path} className="-my-2.5 inline-block py-2.5 text-ink underline decoration-primary/40 underline-offset-4 hover:text-primary hover:decoration-primary">
                      <b>{c.name}</b> <span className="whitespace-nowrap">vs Meeticulous</span>
                    </Link>
                  ) : <b className="text-primary">{c.name}</b>}
                </th>
                {[['UPI at booking', c.upi], ['Free plan', c.freePlan]].map(([label, value]) => (
                  <td key={label} role="cell">
                    {/* Phones only. Hidden from screen readers: the column header already says it. */}
                    <span className="smx-table__who" aria-hidden="true">{label}</span>
                    <Value value={value} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 flex flex-col items-start gap-3 text-sm leading-relaxed text-muted md:flex-row md:items-center md:justify-between md:gap-10">
          <p id="alternatives-note" className="max-w-2xl text-pretty">
            From each tool&rsquo;s own pages, checked in {CHECKED_LABEL}. &ldquo;Not listed&rdquo; means the pages we read don&rsquo;t say.
          </p>
          <Link to="/compare" className={`${LINK} shrink-0 gap-2 text-base`}>All booking tool comparisons<ArrowRight size={18} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}
