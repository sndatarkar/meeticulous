import { priorityOf } from './supportSla';

// Support team routing. Two teams: CXO owns money + bugs/technical; Support owns
// everything else. Derived from the conversation's subject/summary (no migration) —
// so an agent can filter to their team's queue. Keep in step with the reason
// taxonomy: money reasons (pay_*, host_payout, host_subscription) + product_bug → CXO.
const CXO_RE = /\b(payout|payment|refund|charg(?:e|ed|es)?|invoice|receipt|settle|money|earning|subscription|renew|upgrade|plan|bug|error|broke|not working|glitch|crash|500|failed)\b/i;

export const teamForText = (text) => (CXO_RE.test(text || '') ? 'cxo' : 'support');
export const TEAM_LABEL = { cxo: 'CXO', support: 'Support' };

// Intake categories the host picks before a person is called in (audit U3). Ids
// mirror server/config/supportCategories.js and the v3.238 CHECK — change together.
// `team`/`priority` route the topic in the admin inbox ahead of the subject regex.
export const SUPPORT_CATEGORIES = [
  { id: 'payout',   label: 'Payout',             team: 'cxo',     priority: 'high' },
  { id: 'kyc',      label: 'KYC',                team: 'cxo',     priority: 'high' },
  { id: 'bookings', label: 'Bookings',           team: 'support', priority: 'normal' },
  { id: 'billing',  label: 'Plan & billing',     team: 'cxo',     priority: 'high' },
  { id: 'bug',      label: "Something's broken", team: 'cxo',     priority: 'normal' },
];
export const CATEGORY_BY_ID = Object.fromEntries(SUPPORT_CATEGORIES.map((c) => [c.id, c]));

// Route a thread: its intake category first; topics without one (bot-only, older
// threads, pre-v3.238) fall back to the subject regex.
export const teamFor = (t) => CATEGORY_BY_ID[t?.category]?.team || teamForText(t?.subject);
export const priorityFor = (t) => CATEGORY_BY_ID[t?.category]?.priority || priorityOf(t?.subject);

export const TEAM_FILTERS = [
  { id: 'all', label: 'All teams' },
  { id: 'cxo', label: 'CXO' },
  { id: 'support', label: 'Support' },
];
