// Side-by-side table on /compare/zoho-bookings-alternative (redesign step 3, 2026-12-23).
// Layout follows the comparison sheet on zoho.com/bookings: centred heading, the date on the
// right above one white sheet, a big price at the top of each column, tinted group rows and
// roomy rows with hairlines.
// Below md the same table becomes label-over-two-values blocks. Changing `display` drops the
// table semantics in some browsers, so every part carries its ARIA role.

import { CHECKED_LABEL } from '../../../data/competitors';

// The names row stays in view while the rows scroll. On phones it tucks 12px behind the
// floating nav, whose rounded corners would otherwise show rows passing underneath.
// Side spacing on phones is in px, so enlarged text gets the width instead of the padding.
const HEAD = 'sticky top-[calc(var(--public-nav-h)-12px)] z-10 block rounded-t-md bg-white pt-5 md:table-header-group md:top-[var(--public-nav-h)]';
const ROW = 'grid grid-cols-2 gap-x-[8px] md:table-row';
// White behind each rounded name tab, so rows don't show in its corners while it is pinned.
const NAME = 'block bg-white p-0 md:table-cell';
const TAB = 'block h-full rounded-t-md px-[12px] py-3 text-[15px] font-semibold leading-snug sm:px-5 md:h-auto md:py-4 md:text-[17px]';
const OURS = 'bg-pink-100';
const THEIRS = 'bg-neutral-50 md:bg-white';

function Cell({ value, ours, line, end }) {
  const missing = value == null || value === 'Not listed';
  const edge = line ? `md:border-t ${ours ? 'md:border-pink-300' : 'md:border-neutral-200'}` : '';
  return (
    <td role="cell" className={`block px-[12px] py-3 max-md:rounded-md [overflow-wrap:anywhere] [text-wrap:balance] sm:px-5 md:table-cell md:py-6 md:align-top md:[text-wrap:pretty] ${ours ? OURS : THEIRS} ${edge} ${end ? 'md:rounded-b-md' : ''} ${missing ? 'text-muted' : ''}`}>
      {missing ? 'Not listed' : value}
    </td>
  );
}

function Price({ amount, line, ours }) {
  return (
    <td role="cell" className={`block px-[12px] pb-4 pt-3 align-top sm:px-5 max-md:rounded-b-md md:table-cell md:pb-8 md:pt-5 ${ours ? OURS : THEIRS}`}>
      <span className={`block font-display text-[2.25rem] font-extrabold leading-none tracking-[-0.03em] md:text-[3rem] ${ours ? 'text-maroon' : 'text-ink'}`}>{amount}</span>
      <span className="mt-2 block text-[13px] leading-normal text-muted md:max-w-[220px] md:text-sm">{line}</span>
    </td>
  );
}

export default function CompareTable({ rival, source, prices, groups }) {
  const lastGroup = groups.length - 1;
  return (
    <section id="side-by-side" className="scroll-mt-20 bg-blush px-[20px] py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[980px]">
        <div className="text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">How much does Zoho Bookings cost in India?</h2>
          <p className="mx-auto mt-4 max-w-[760px] text-[17px] leading-relaxed text-ink [text-wrap:balance]">
            &ldquo;Not listed&rdquo; means the pages of theirs we read don&rsquo;t say. It doesn&rsquo;t mean they can&rsquo;t.
          </p>
        </div>
        <p className="mt-10 text-right text-sm text-muted lg:mt-[50px]">Last checked {CHECKED_LABEL}</p>
        <div className="mt-3 rounded-xl bg-white px-[12px] pb-5 min-[360px]:px-[16px] md:p-[30px]">
          <table role="table" className="block border-separate border-spacing-0 text-left text-ink md:table md:table-fixed">
            <caption className="sr-only">Meeticulous compared with {rival}: pricing, commission, payments and reminders</caption>
            <thead role="rowgroup" className={HEAD}>
              <tr role="row" className={ROW}>
                <th role="columnheader" scope="col" className="max-md:sr-only md:w-[32%] lg:w-[38%]"><span className="sr-only">Feature</span></th>
                <th role="columnheader" scope="col" className={NAME}><span className={`${TAB} bg-maroon text-white`}>Meeticulous</span></th>
                <th role="columnheader" scope="col" className={NAME}><span className={`${TAB} bg-neutral-200 text-ink`}>{rival}</span></th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="block md:table-row-group">
              <tr role="row" className={ROW}>
                <th role="rowheader" scope="row" className="max-md:sr-only"><span className="sr-only">Monthly price</span></th>
                <Price {...prices.ours} ours />
                <Price {...prices.theirs} />
              </tr>
            </tbody>
            {groups.map((g, gi) => (
              <tbody key={g.name} role="rowgroup" className="block md:table-row-group">
                <tr role="row" className="block max-md:pt-5 md:table-row">
                  <th role="rowheader" scope="rowgroup" colSpan={3} className="block rounded-sm bg-blush px-[12px] py-3 sm:px-5 text-[17px] font-semibold text-maroon md:table-cell md:h-14 md:py-0 md:text-lg">{g.name}</th>
                </tr>
                {g.rows.map(([label, ours, theirs], i) => {
                  const line = i > 0;
                  const end = gi === lastGroup && i === g.rows.length - 1;
                  return (
                    <tr key={label} role="row" className={`${ROW} pt-5 text-sm leading-relaxed md:text-[15px]`}>
                      <th role="rowheader" scope="row" className={`col-span-2 block px-[12px] pb-2 sm:px-5 text-[15px] font-semibold md:table-cell md:py-6 md:align-top md:text-base md:font-medium ${line ? 'md:border-t md:border-neutral-200' : ''}`}>{label}</th>
                      <Cell value={ours} ours line={line} end={end} />
                      <Cell value={theirs} line={line} />
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
        <p className="mx-auto mt-6 max-w-[760px] text-center text-[13px] leading-relaxed text-muted">
          Checked against the {rival} pricing page in {CHECKED_LABEL}. Prices as published, in their currency, and they may
          have changed since. Source:{' '}
          <a href={source} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-maroon underline underline-offset-2 hover:text-maroon-dark">{rival} pricing page</a>.{' '}
          {rival} is a trademark of its owner. Meeticulous isn&rsquo;t affiliated with {rival}.
        </p>
      </div>
    </section>
  );
}
