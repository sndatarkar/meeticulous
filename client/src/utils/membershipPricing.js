// Display maths for membership tiers: which price the Monthly/Yearly toggle shows,
// what yearly saves, and when the plan renews. The server decides what is charged
// (server/lib/membershipCadence.js); this only labels it, so a tier without a
// yearly price always reads monthly here too.
import { tierAnchors } from './seo';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const normBilling = (b) => (b === 'yearly' || b === 'annual' ? 'yearly' : 'monthly');

export function billingView(tier, billing) {
  const free = tier?.type === 'free' || !(Number(tier?.price_inr) > 0);
  if (free) {
    return { billing: 'monthly', free: true, amount: 0, unit: '/ forever', short: 'Free', label: 'Free', hasYearly: false, savingsInr: 0, savingsPct: 0, perMonth: 0 };
  }
  const monthly = Number(tier.price_inr);
  const yearly = Number(tier.price_inr_yearly) > 0 ? Number(tier.price_inr_yearly) : null;
  const savingsInr = yearly ? Math.max(0, monthly * 12 - yearly) : 0;
  const savingsPct = yearly ? Math.round((savingsInr / (monthly * 12)) * 100) : 0;
  const b = yearly && normBilling(billing) === 'yearly' ? 'yearly' : 'monthly';
  const amount = b === 'yearly' ? yearly : monthly;
  return {
    billing: b,
    free: false,
    amount,
    unit: b === 'yearly' ? '/ year' : '/ month',
    short: `${inr(amount)}/${b === 'yearly' ? 'yr' : 'mo'}`,
    label: inr(amount),
    perMonth: b === 'yearly' ? Math.floor(yearly / 12) : monthly,
    hasYearly: !!yearly,
    savingsInr,
    savingsPct,
  };
}

/** The day the plan next charges, started on `from`. Month ends clamp (31 Jan → 28 Feb). */
export function nextRenewal(billing, from = new Date()) {
  const d = new Date(from);
  if (normBilling(billing) === 'yearly') {
    d.setFullYear(d.getFullYear() + 1);
    return d;
  }
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

/** The tier a /membership/:tierSlug URL names — the same slugs as the page anchors. */
export function findTierBySlug(tiers = [], slug) {
  const s = String(slug || '').toLowerCase();
  const anchors = tierAnchors(tiers);
  const i = anchors.indexOf(s);
  if (i >= 0) return tiers[i];
  return tiers.find((t) => String(t.id) === String(slug)) || null;
}

/** URL path of a tier's detail page. */
export const tierSlugFor = (tiers = [], tier) => {
  const i = tiers.findIndex((t) => t.id === tier?.id);
  return i >= 0 ? tierAnchors(tiers)[i] : tier?.id;
};

export const formatInr = inr;

/**
 * What moving up from a paid tier costs today: a preview only. It mirrors
 * server/lib/membershipProration.js quoteUpgrade; the server's own quote (sent back
 * when the order is made) is the amount charged, and the page re-checks against it.
 */
export function previewUpgrade({ currentPriceInr = 0, newPriceInr, periodEndIso, now = new Date(), cycleDays = 30 }) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const cur = Math.max(0, Number(currentPriceInr) || 0);
  const next = Number(newPriceInr) || 0;
  const end = new Date(periodEndIso).getTime();
  const left = Number.isFinite(end) ? Math.ceil((end - now.getTime()) / 86400000) : 0;
  const days = left > 0 ? Math.min(left, cycleDays) : 0;
  const creditInr = cur > 0 ? Math.min(cur, r2((cur * days) / cycleDays)) : 0;
  return { creditInr, dueNowInr: Math.max(0, r2(next - creditInr)), remainingDays: days };
}
