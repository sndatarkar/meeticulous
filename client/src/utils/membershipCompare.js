// The comparison table's rows, from the tiers themselves. A benefit is written once, on the
// lowest tier that has it, and every dearer tier has it too (server/lib/membershipBenefits.js).
const rank = (t) => (t.type === 'free' ? 0 : Number(t.price_inr) || 0);

export const inOrder = (tiers = []) => [...tiers].sort((a, b) => rank(a) - rank(b));

/** [{ text, note, status, from }], `from` = index of the first tier (cheapest first) that has it. */
export function compareRows(tiers = []) {
  return inOrder(tiers).flatMap((t, from) => (t.benefits || []).map((b) => ({ text: b.text, note: b.note || null, status: b.status, from })));
}

/** 'no' | 'yes' | 'coming' for the tier at index i. */
export const cellFor = (row, i) => (i < row.from ? 'no' : row.status === 'active' ? 'yes' : 'coming');
