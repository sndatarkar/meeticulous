// The comparison table's rows, from the tiers themselves. A benefit is written once, on the
// lowest tier that has it, and every dearer tier has it too (server/lib/membershipBenefits.js).
const rank = (t) => (t.type === 'free' ? 0 : Number(t.price_inr) || 0);

export const inOrder = (tiers = []) => [...tiers].sort((a, b) => rank(a) - rank(b));

/** [{ text, note, status, from, cells }], one cell per tier, cheapest first: 'no' | 'yes' | 'coming'.
 *  Two tiers at the same price do not include each other. */
export function compareRows(tiers = []) {
  const ordered = inOrder(tiers);
  return ordered.flatMap((t, from) => {
    const has = ordered.map((x) => x === t || rank(x) > rank(t));
    return (t.benefits || []).map((b) => ({
      text: b.text, note: b.note || null, status: b.status, from,
      cells: has.map((h) => (!h ? 'no' : b.status === 'active' ? 'yes' : 'coming')),
    }));
  });
}
