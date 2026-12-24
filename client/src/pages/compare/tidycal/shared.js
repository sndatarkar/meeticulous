// Facts and class names shared by the sections of /compare/tidycal-alternative.
import { COMPETITORS } from '../../../data/competitors';
import { FREE_PLAN } from '../../../data/plans';

export const C = COMPETITORS.tidycal;
export const HEADING = `${C.name} alternative`;
export const DS = '/brand/ds';
export const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
// "₹199 / month" and "one-time" never break across lines.
export const keepTogether = (s) => s.replace(/ \/ /g, '\u00a0/\u00a0').replace('one-time', 'one\u2011time');
// Also keeps "14 days", "0% on Pro" and "Platform Fee" on one line.
export const tidy = (s) => keepTogether(s).replace(/(\d%?| on|Platform) (?=\w)/g, '$1\u00a0');
// The line under every "Start free" button.
export const STARTER_NOTE = tidy(`${FREE_PLAN.name} is ${inr(FREE_PLAN.monthly)} a month, with unlimited bookings.`);
// Starter's WhatsApp window. Mirrors the line in FREE_PLAN.features (data/plans.js).
export const STARTER_WHATSAPP_DAYS = 14;

// Section heading and side padding used by every redesigned section below the hero.
export const TITLE = 'mb-0 text-balance text-center font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-extrabold leading-[1.1] tracking-[-0.03em] text-maroon';
export const INTRO = 'mx-auto mb-0 mt-4 max-w-[60ch] text-balance text-center text-base leading-relaxed text-[color:var(--fg-2)] sm:text-lg';
export const GUTTER = 'px-5 sm:px-8';
