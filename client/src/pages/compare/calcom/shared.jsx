// Facts and class names shared by the sections of /compare/cal-com-alternative.
import { COMPETITORS } from '../../../data/competitors';

const { commission, discover } = COMPETITORS.calcom;
export const C = { ...COMPETITORS.calcom, commission: `${commission}. ${discover}` };
export const inr = (n) => `₹${n.toLocaleString('en-IN')}`;

export const FOCUS = 'focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]';
// Section headings (h2) and card headings (h3).
export const TITLE = 'mb-0 text-balance font-display text-[clamp(2.125rem,4.6vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.04em] text-maroon';
export const H3 = 'font-sans text-xl font-semibold leading-snug text-ink';
export const LEAD = 'text-base leading-relaxed text-neutral-700 sm:text-lg';
// Every section after the hero: same side padding, same gap above, same 1280 column inside.
export const SECTION = 'px-5 pt-20 sm:px-8 sm:pt-24 lg:pt-32';
export const COLUMN = 'mx-auto max-w-7xl';
