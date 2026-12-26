// /compare/tidycal-alternative, section 4: eight facts in one card, Meeticulous as the filled column.
// Below md each row becomes a block with the two answers side by side. Changing display drops the
// browser's own table semantics, so every part also carries its ARIA role.

import { Fragment } from 'react';
import { Check } from 'lucide-react';
import { CHECKED_LABEL, STRIPE_INDIA, STRIPE_INDIA_SOURCE } from '../../../data/competitors';
import {
  FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT,
  STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL,
} from '../../../data/plans';
import { C, GUTTER, STARTER_WHATSAPP_DAYS, TITLE, inr, tidy } from './shared';

const US = 'Meeticulous';

// "Yes: unlimited bookings" -> ["Yes", "Unlimited bookings"]: a short answer, then the rest of the
// sentence from competitors.js. null = their pages don't say, so it is never shown as "No".
function answer(value) {
  if (value == null) return null;
  if (typeof value === 'boolean') return [value ? 'Yes' : 'No'];
  const [, head, rest] = value.match(/^(.+?)(?:: |, )(.+)$/) ?? [null, value];
  return rest ? [head, rest[0].toUpperCase() + rest.slice(1)] : [head];
}

// [label, explainer, Meeticulous [answer, detail], TidyCal]
const ROWS = [
  ['Free plan', 'What you can use without paying for a plan.',
    ['Yes', `Unlimited bookings on ${FREE_PLAN.name}`], C.freePlan],
  ['Paid plans', 'The price of the plan itself, before any commission.',
    [`${inr(PREMIUM_PLAN.monthly)} / month on ${PREMIUM_PLAN.name}`, `Or ${inr(PREMIUM_PLAN.yearly)} / year`], C.paidFrom],
  ['Billing currency', 'The currency your plan is priced in.',
    ['INR', 'GST included'], C.currency],
  ['Commission on appointments', 'The percentage taken from each paid appointment.',
    [`${STARTER_COMMISSION_PCT}% on ${FREE_PLAN.name}, ${PRO_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}`, `Clients also pay a ${inr(PLATFORM_FEE_INR)} ${PLATFORM_FEE_LABEL} from ${inr(PLATFORM_FEE_FLOOR_INR)}`], C.commission],
  ['Booking payments', 'How clients can pay you when they book.',
    ['UPI and cards', 'Through Razorpay'], C.payments],
  ['UPI at booking', 'Clients pay from any UPI app when they book.',
    ['Yes', 'On both plans'], C.upi],
  ['WhatsApp reminders', 'A WhatsApp message before the appointment.',
    [`Every booking on ${PREMIUM_PLAN.name}`, `First ${STARTER_WHATSAPP_DAYS} days of bookings on ${FREE_PLAN.name}`], C.whatsapp],
  ['Digital products and courses', 'Things clients can buy without booking a time.',
    ['On both plans', `${STARTER_GOODS_COMMISSION_PCT}% commission on ${FREE_PLAN.name}, ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}`], C.digitalProducts],
];

const LINE = 'md:border-0 md:border-b md:border-solid md:border-[color:var(--border-1)] md:group-last:border-b-0';
const HEAD = 'px-4 py-4 text-center text-[0.9375rem] font-semibold';

// A detail that needs two lines breaks after its comma first.
const Detail = ({ text }) => text.split(', ').map((part, i, all) => (
  <Fragment key={part}>{i > 0 && ' '}<span className="inline-block">{tidy(part)}{i < all.length - 1 && ','}</span></Fragment>
));

function Answer({ name, value, ours = false }) {
  const [head, detail] = value ?? [];
  return (
    <td role="cell" className={`py-3 pl-2.5 align-middle max-md:rounded-lg md:px-2 md:py-3 lg:px-4 lg:py-4 md:text-center ${LINE} ${ours ? 'bg-blush pr-2.5 md:group-last:rounded-b-lg' : ''}`}>
      <span aria-hidden="true" className={`mb-1 block text-xs font-medium md:hidden ${ours ? 'text-maroon' : 'text-[color:var(--fg-2)]'}`}>{name}</span>
      {value ? (
        <>
          <span className="block text-pretty text-[0.9375rem] font-semibold leading-snug text-ink md:text-balance">
            {head === 'Yes' && <Check size={18} aria-hidden="true" className="mr-1.5 inline-block align-[-0.2em] text-maroon" />}
            {tidy(head)}
          </span>
          {detail && <span className="mt-1 block text-pretty text-[0.8125rem] leading-snug text-[color:var(--fg-2)] md:text-balance"><Detail text={detail} /></span>}
        </>
      ) : <span className="block text-[0.9375rem] leading-snug text-[color:var(--fg-2)]">Not listed</span>}
    </td>
  );
}

export default function ComparisonTable() {
  return (
    // Margin, not padding, above: #comparison links then land on the heading, not on empty space.
    <section id="comparison" className={`mt-16 scroll-mt-24 sm:mt-20 lg:mt-24 ${GUTTER}`} aria-labelledby="comparison-heading">
      <div className="mx-auto max-w-[62rem]">
        <h2 id="comparison-heading" className={TITLE}>{US} vs {C.name}: pricing and features</h2>
        <div className="mt-9 rounded-xl bg-[var(--bg-surface)] px-3 py-2 [box-shadow:var(--shadow-md)] sm:mt-12 sm:px-6 md:py-6">
          <table role="table" aria-labelledby="comparison-caption" className="block w-full border-separate border-spacing-0 text-left md:table md:table-fixed">
            <caption id="comparison-caption" className="sr-only">{US} and {C.name} compared on price, payments and features</caption>
            <thead role="rowgroup" className="sr-only md:not-sr-only">
              <tr role="row">
                <th role="columnheader" scope="col" className={`${HEAD} !px-0 !text-left !font-medium text-[color:var(--fg-2)] md:w-[40%] ${LINE}`}>Feature</th>
                <th role="columnheader" scope="col" className={`${HEAD} rounded-t-lg bg-maroon text-white`}>{US}</th>
                <th role="columnheader" scope="col" className={`${HEAD} text-ink ${LINE}`}>{C.name}</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="block divide-y divide-[color:var(--border-1)] md:table-row-group md:divide-y-0">
              {ROWS.map(([label, explainer, ours, theirs]) => (
                <tr key={label} role="row" className="group grid grid-cols-2 gap-x-2 py-3 md:table-row">
                  <th role="rowheader" scope="row" className={`col-span-2 pb-2.5 text-left align-middle font-normal md:py-3 md:pr-6 lg:py-4 ${LINE}`}>
                    <span className="block text-[0.9375rem] font-semibold leading-snug text-ink">{label}</span>
                    <span className="mt-1 block text-balance text-[0.8125rem] leading-snug text-[color:var(--fg-2)]">{explainer}</span>
                  </th>
                  <Answer name={US} value={ours} ours />
                  <Answer name={C.name} value={answer(theirs)} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mx-auto mb-0 mt-6 max-w-[45rem] text-pretty text-center text-sm leading-relaxed text-[color:var(--fg-2)]">
          &ldquo;Not listed&rdquo; means the {C.name} pages we read don&rsquo;t say. It doesn&rsquo;t mean they can&rsquo;t.
          Our {STARTER_COMMISSION_PCT}% on {FREE_PLAN.name} appointments covers the payment charge and tax; on {PREMIUM_PLAN.name}, you pay them. {STRIPE_INDIA} See{' '}
          <a href={STRIPE_INDIA_SOURCE} target="_blank" rel="nofollow noopener noreferrer" className="underline underline-offset-2">Stripe&rsquo;s India page</a>.
          Prices checked {CHECKED_LABEL} on{' '}
          <a href={C.source} target="_blank" rel="nofollow noopener noreferrer" className="underline underline-offset-2">{C.name} pricing</a>.
          Meeticulous is not affiliated with {C.name}.
        </p>
      </div>
    </section>
  );
}
