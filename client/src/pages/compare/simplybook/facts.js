// Facts shared by the sections of /compare/simplybook-alternative. Derived, never typed:
// theirs come from data/competitors.js, ours from data/plans.js.

import { COMPETITORS } from '../../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT } from '../../../data/plans';

export const SB = COMPETITORS.simplybook;

export const inr = (n) => `₹${n.toLocaleString('en-IN')}`;
export const commission = { free: `${STARTER_COMMISSION_PCT}%`, premium: `${PRO_COMMISSION_PCT}%` };
export const FREE = FREE_PLAN.name;
export const PREM = PREMIUM_PLAN.name;
export const MONTHLY = inr(PREMIUM_PLAN.monthly);
export const YEARLY = inr(PREMIUM_PLAN.yearly);
export const FREE_MONTHLY = inr(FREE_PLAN.monthly);

// ponytail: the cap is parsed from the published free-plan line ("Yes: 10 bookings / month, 1 provider")
// so a re-check stays one edit in competitors.js; the page test pins the parsed value.
export const SB_FREE = SB.freePlan.replace(/^Yes:\s*/, '');
export const CAP = Number(SB.freePlan.match(/(\d+)\s*bookings/)?.[1]);
export const TRIAL = SB.trial.replace(/(\d+) days/, '$1-day'); // "7 days" → "7-day"

export const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
