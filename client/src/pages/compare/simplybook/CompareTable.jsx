// "Side by side" table on /compare/simplybook-alternative (docs/compare-simplybook-redesign.md, step 3).
//
// Layout follows simplybook.me's "vs Calendly" table: centred heading and intro, one framed
// table with hairline rows, our own column lightly tinted. Under 640px each row restacks to
// its label, then the two values side by side, so nothing scrolls sideways.

import { Check } from 'lucide-react';
import { CHECKED_LABEL } from '../../../data/competitors';
import { CAP, FREE, MONTHLY, PREM, SB, YEARLY, commission } from './facts';
import { PlanMark, SECTION, TITLE } from './shared';
import '../simplybookComparison.css';

// Table rows: [label, Meeticulous (plans.js / verified facts), SimplyBook.me (competitors.js)].
const ROWS = [
  ['Free plan', `Yes: unlimited bookings, ${commission.free} commission, payment charge and tax included`, SB.freePlan],
  ['Bookings a month on the free plan', 'No cap', `Up to ${CAP}`],
  ['Paid plan from', `${MONTHLY} / month (${YEARLY} / year)`, SB.paidFrom],
  ['Billing currency', 'INR, GST included', SB.currency],
  ['Commission on bookings', `${commission.free} on ${FREE}, ${commission.premium} on ${PREM}`, SB.commission],
  ['Taking payments', 'UPI and cards, through Razorpay', SB.payments],
  ['UPI at booking', true, SB.upi],
  ['WhatsApp reminders', `Yes, on ${PREM} (first 14 days of bookings on ${FREE})`, SB.whatsapp],
  ['Free trial', `Not needed: ${FREE} is free`, SB.trial],
];

const HAIRLINE = 'border-[color:var(--border-1)]';

function Cell({ value }) {
  if (value === true) return <span className="flex items-center gap-1.5"><Check size={20} className="text-maroon" aria-hidden="true" />Yes</span>;
  // No row holds `false` today, but it is a legal value in competitors.js.
  if (value === false) return <span>No</span>;
  if (value == null) return <span>Not listed</span>;
  // No line starts with a slash, and a number stays with what follows: "₹199 / month", "0% on Pro".
  // "bookings / month" may still break after its slash: in one piece it is too wide for a phone.
  return <span>{value.replace(/ \//g, '\u00a0/').replace(/(\d%?|\d\u00a0\/) /g, '$1\u00a0')}</span>;
}

/* The product name shows on phones only, where the header row is out of sight. It is hidden
   from screen readers at every size: they already get it from the column header. */
function ValueCell({ name, value, ours }) {
  return (
    <td role="cell" className={`text-pretty break-words p-3 max-[359px]:px-2 sm:text-balance sm:px-5 sm:py-3.5 lg:px-6 ${ours ? 'bg-pink-100 text-ink max-sm:rounded-md' : 'text-muted'}`}>
      <span aria-hidden="true" className={`mb-0.5 block text-[13px] font-medium leading-5 sm:hidden ${ours ? 'text-maroon' : 'text-muted'}`}>{name}</span>
      <Cell value={value} />
    </td>
  );
}

function ProductHeader({ name, ours }) {
  return (
    <th role="columnheader" scope="col" className={`px-5 py-4 font-semibold text-ink lg:px-6 ${ours ? 'bg-blush' : ''}`}>
      <span className="flex items-center gap-3"><PlanMark ours={ours} />{name}</span>
    </th>
  );
}

/* Restacking changes `display` on the table parts, which can drop their built-in roles, so
   every part states its role: it stays one table to assistive tech at every size. */
export default function CompareTable() {
  return (
    <section id="side-by-side" aria-labelledby="side-by-side-title" className={`scroll-mt-24 bg-white ${SECTION}`}>
      <h2 id="side-by-side-title" className={TITLE}>How much does SimplyBook.me cost <span className="text-rose">in India?</span></h2>
      <p className="mx-auto mt-5 max-w-[680px] text-balance text-center text-base leading-relaxed text-ink sm:text-lg sm:leading-relaxed">
        SimplyBook.me publishes its prices in euros; Meeticulous bills in rupees. &ldquo;Not listed&rdquo; means
        their pricing page doesn&rsquo;t say, not that they can&rsquo;t.
      </p>
      <p className="mx-auto mt-6 w-fit rounded-full bg-blush px-4 py-2 text-sm font-medium text-maroon">Last checked {CHECKED_LABEL}</p>

      <div className={`relative mx-auto mt-10 max-w-[1080px] overflow-hidden rounded-xl border bg-white lg:mt-12 ${HAIRLINE}`}>
        <table role="table" className="block w-full border-collapse text-left text-[15px] leading-6 sm:table sm:table-fixed lg:text-base">
          <caption className="sr-only">SimplyBook.me and Meeticulous compared: plans, prices, payments and reminders</caption>
          <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
            <tr role="row" className={`border-b sm:h-[62px] ${HAIRLINE}`}>
              <th role="columnheader" scope="col" className="w-[28%] px-5 py-4 font-medium text-muted lg:px-6">What you get</th>
              <ProductHeader name="Meeticulous" ours />
              <ProductHeader name={SB.name} />
            </tr>
          </thead>
          <tbody role="rowgroup" className="block sm:table-row-group">
            {ROWS.map(([label, ours, theirs]) => (
              <tr key={label} role="row" className={`grid grid-cols-2 border-b p-2 last:border-b-0 max-[359px]:p-1 sm:table-row sm:h-[62px] ${HAIRLINE}`}>
                <th role="rowheader" scope="row" className="col-span-2 text-balance px-3 pb-2.5 pt-2 text-base max-[359px]:px-2 max-[359px]:pt-3 font-semibold text-ink sm:px-5 sm:py-3.5 sm:text-[15px] sm:leading-6 lg:px-6 lg:text-base">{label}</th>
                <ValueCell name="Meeticulous" value={ours} ours />
                <ValueCell name={SB.name} value={theirs} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mx-auto mt-6 max-w-[720px] text-balance text-center text-[13px] leading-relaxed text-muted">
        Checked against SimplyBook.me&rsquo;s pricing page in {CHECKED_LABEL}. Prices as published, in their currency.{' '}
        <a href={SB.source} target="_blank" rel="noopener noreferrer nofollow" className="sbx-link text-muted underline underline-offset-2 hover:text-maroon">
          Source: SimplyBook.me pricing page
        </a>
        . SimplyBook.me is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with SimplyBook.me.
      </p>
    </section>
  );
}
