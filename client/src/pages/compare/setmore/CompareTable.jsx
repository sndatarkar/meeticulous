// Section 3: the side-by-side table. One real <table> in three groups, each opened by
// a white header bar that repeats the two column names. On phones every row stacks into
// a label and two named values, so nothing scrolls sideways.
import { Bell, Check, CreditCard, ReceiptIndianRupee } from 'lucide-react';
import { CHECKED_LABEL } from '../../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN } from '../../../data/plans';
import { S, SET_FREE, cap, commission, inr } from './facts';

// Rows: [label, Meeticulous, Setmore]. true/false → Yes/No, null → Not listed.
const GROUPS = [
  {
    Icon: ReceiptIndianRupee,
    name: 'Plans and price',
    rows: [
      ['Free plan', `Yes: unlimited bookings, ${commission.free} on paid bookings, payment charge and tax included`, S.freePlan],
      ['Paid plan from', `${inr(PREMIUM_PLAN.monthly)} / month (${inr(PREMIUM_PLAN.yearly)} / year), ${PREMIUM_PLAN.name}`, S.paidFrom],
      ['Billing currency', 'INR, GST included', S.currency],
      ['Commission on appointments', `${commission.free} on ${FREE_PLAN.name}, ${commission.premium} on ${PREMIUM_PLAN.name}`, S.commission],
      ['Users on the free plan', 'One host per account (no team seats)', cap(SET_FREE[0])],
    ],
  },
  {
    Icon: CreditCard,
    name: 'Payments',
    rows: [
      ['Taking payments', 'UPI and cards, through Razorpay', S.payments],
      ['UPI at booking', true, S.upi],
    ],
  },
  {
    Icon: Bell,
    name: 'Reminders',
    rows: [
      ['WhatsApp reminders', `On ${PREMIUM_PLAN.name}; ${FREE_PLAN.name} gets them for the first 14 days of bookings, then email`, S.whatsapp],
      ['SMS reminders', 'WhatsApp and email instead', S.sms],
    ],
  },
];

// The answer is bold; anything after a colon, semicolon or bracket is regular weight.
export function Value({ value }) {
  if (value == null) return <span className="text-muted">Not listed</span>;
  if (value === false) return <b>No</b>;
  if (value === true) return <b className="inline-flex items-center gap-2 align-top"><Check size={20} className="text-primary" aria-hidden />Yes</b>;
  const [, lead, detail] = value.match(/^(.*?[:;]|.*?(?= \()|.*)(.*)$/);
  return <><b>{lead}</b>{detail}</>;
}

// The CSS lays table parts out as grids, which drops their built-in semantics in some
// browsers, so every part also carries its role.
export default function CompareTable() {
  return (
    <section id="side-by-side" aria-labelledby="side-by-side-title" className="scroll-mt-20 bg-canvas px-5 py-16 sm:px-8 sm:py-20 lg:py-32">
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col items-start gap-5 md:flex-row md:items-end md:justify-between md:gap-10">
          <h2 id="side-by-side-title" className="mb-0 text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary lg:text-[40px]">
            How much does {S.name} cost, <span className="md:block">side by side?</span>
          </h2>
          <p className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-medium text-ink">Last checked {CHECKED_LABEL}</p>
        </div>

        <table role="table" aria-describedby="side-by-side-note" className="smx-table mt-10 lg:mt-14">
          <caption className="sr-only">Meeticulous compared with {S.name}: plans, prices and payments</caption>
          {GROUPS.map(({ Icon, name, rows }) => (
            <tbody key={name} role="rowgroup">
              <tr role="row" className="smx-table__bar">
                <th role="rowheader" scope="rowgroup"><Icon size={20} className="shrink-0 text-primary" aria-hidden />{name}</th>
                <th role="columnheader" scope="col" className="smx-table__name text-primary">Meeticulous</th>
                <th role="columnheader" scope="col" className="smx-table__name">{S.name}</th>
              </tr>
              {rows.map(([label, ours, theirs]) => (
                <tr key={label} role="row" className="smx-table__row">
                  <th role="rowheader" scope="row">{label}</th>
                  {[['Meeticulous', ours, 'is-ours'], [S.name, theirs]].map(([who, value, tone]) => (
                    <td key={who} role="cell" className={tone}>
                      {/* Phones only. Hidden from screen readers: the column header already says it. */}
                      <span className="smx-table__who" aria-hidden="true">{who}</span>
                      <Value value={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>

        <div className="mt-10 grid gap-3 text-pretty text-sm leading-relaxed text-muted lg:mt-12 lg:grid-cols-[2.2fr_1.2fr] lg:gap-0">
          <p id="side-by-side-note" className="max-w-2xl">
            Checked against {S.name}&rsquo;s pricing page in {CHECKED_LABEL}. Prices as published, in their currency.{' '}
            <a href={S.source} target="_blank" rel="noopener noreferrer nofollow" className="py-3 font-semibold text-primary underline underline-offset-4">Read {S.name}&rsquo;s pricing page</a>.
            {' '}SMS countries come from <a href={S.smsSource} target="_blank" rel="noopener noreferrer nofollow" className="py-3 font-semibold text-primary underline underline-offset-4">{S.name}&rsquo;s SMS policy</a>.
            {' '}&ldquo;Not listed&rdquo; means the pages of theirs we read don&rsquo;t say.
          </p>
          <p className="lg:pl-7">{S.name} is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with {S.name}.</p>
        </div>
      </div>
    </section>
  );
}
