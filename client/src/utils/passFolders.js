// How a guest's memberships are sorted into folders, and what each pass says. Pure, so
// every case is unit-tested; a subscription is memberView from the server.
import { passView } from './memberPass';
import { billingView, rupees } from './membershipPricing';

export const isLive = (s) => ['active', 'past_due'].includes(s.status);

// What they pay: their own approved amount when known, else the tier's price today.
export const priceOf = (s) => {
  if (s.tier?.type !== 'paid') return 'Free';
  return s.renewal_inr ? `${rupees(s.renewal_inr)}/${s.billing_cadence === 'annual' ? 'yr' : 'mo'}` : billingView(s.tier, s.billing_cadence).short;
};

export const subPass = (sub) => {
  const v = passView({ tier: sub.tier || { name: 'Membership' }, program: sub.program, host: sub.host, membership: sub });
  // "Member since Sept 2026" is cut off beside the price at gallery card widths.
  return { ...v, fact: v.fact.replace('Member since', 'Since'), price: priceOf(sub) };
};

const FOLDERS = [
  { id: 'free', title: 'Free', caption: 'Free for as long as you stay.' },
  { id: 'monthly', title: 'Monthly', caption: 'Billed every month.' },
  { id: 'yearly', title: 'Yearly', caption: 'Billed once a year.' },
  { id: 'past', title: 'Past', caption: 'Memberships that have ended.' },
];

const folderOf = (s) => {
  if (!isLive(s)) return 'past';
  if (!(s.tier ? s.tier.type === 'paid' : s.paid)) return 'free';
  return s.billing_cadence === 'annual' ? 'yearly' : 'monthly';
};

const shortDay = (ms) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const earliestEnd = (subs) => Math.min(...subs.filter((s) => s.current_period_end).map((s) => Date.parse(s.current_period_end)));

function badgeOf(id, subs) {
  if (!subs.length) return 'Empty';
  if (id === 'free') return 'No expiry';
  if (id === 'past') return 'Ended';
  if (subs.some((s) => s.status === 'past_due')) return 'Payment due';
  const next = earliestEnd(subs.filter((s) => !s.cancel_at_period_end));
  if (Number.isFinite(next)) return `Next: ${shortDay(next)}`;
  const end = earliestEnd(subs);
  return Number.isFinite(end) ? `Ends ${shortDay(end)}` : 'Active';
}

// A host you left and rejoined is one membership, not two: Past keeps only hosts with
// nothing live, and only their newest row.
function withoutStale(subs) {
  const liveHosts = new Set(subs.filter(isLive).map((s) => s.host_id));
  const newest = new Map();
  subs.filter((s) => !isLive(s) && !liveHosts.has(s.host_id)).forEach((s) => {
    const kept = newest.get(s.host_id);
    if (!kept || Date.parse(s.started_at) > Date.parse(kept.started_at)) newest.set(s.host_id, s);
  });
  const keep = new Set(newest.values());
  return subs.filter((s) => isLive(s) || keep.has(s));
}

export function passFolders(subs) {
  const shown = withoutStale(subs);
  return FOLDERS.map((f) => {
    const inside = shown.filter((s) => folderOf(s) === f.id);
    return { ...f, badge: badgeOf(f.id, inside), subs: inside };
  }).filter((f) => f.id !== 'past' || f.subs.length);
}
