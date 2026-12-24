// Pieces the sections of /compare/simplybook-alternative have in common.

import { SB, favicon } from './facts';

export const SECTION = 'px-5 py-16 sm:px-8 sm:py-20 lg:py-[100px]';
export const TITLE = 'm-0 text-balance text-center font-display text-[34px] font-extrabold leading-[1.08] tracking-[-0.03em] text-maroon sm:text-[44px]';

/* Rates and counts never split over two lines: "€11.90 / month", "10 bookings / month",
   "$4 per 100", "7 days". For running text in cards: the table's cells on a phone are too
   narrow for it, and the FAQ must keep its characters as the JSON-LD has them. */
export const glue = (s) => s
  .replace(/ \/ /g, '\u00a0/\u00a0')
  .replace(/ per /g, '\u00a0per\u00a0')
  .replace(/(\d) (?=\w)/g, '$1\u00a0');

/* Decorative: the product's name is always written beside it. */
export function PlanMark({ ours = false }) {
  return (
    <img
      src={ours ? '/brand/ds/01-logo/icon/mt-icon-color.svg' : favicon(SB.domain)}
      alt="" width="28" height="28" loading="lazy" className="h-7 w-7 shrink-0"
    />
  );
}
