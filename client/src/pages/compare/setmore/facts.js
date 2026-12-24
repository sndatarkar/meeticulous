// Values shared by the sections of /compare/setmore-alternative. Every Setmore fact
// comes from data/competitors.js, every Meeticulous one from data/plans.js.
import { COMPETITORS } from '../../../data/competitors';
import { STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../../data/plans';

export const S = COMPETITORS.setmore;

export const commission = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };
export const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Splits competitors.js freePlan ("Yes: up to 4 users, unlimited appointments")
// into lines, so a re-check there updates this page.
export const SET_FREE = S.freePlan.replace(/^Yes:\s*/, '').split(/,\s*/);
export const PAY_OR = S.payments.replace(/, (?=[^,]*$)/, ' or ');
