/**
 * Marketing push slice 4: conversions (founder 2026-12-20).
 * A conversion = the host's FIRST paid Pro payment within 7 days after tapping
 * the push. A host who had paid for Pro before the tap is renewing, not upgrading.
 * Only taps count (not sends): the honest measure of what the push caused.
 */
const { normalizeSlug } = require('../planService');

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * @param recipients campaign_recipients rows: { id, user_id, clicked_at }
 * @param payments   paid subscription_payments rows: { vendor_id, plan_type, paid_at }
 * @returns Set of recipient ids that converted
 */
function proConversions(recipients, payments) {
  const proByHost = new Map(); // host → sorted Pro paid_at ms
  for (const p of payments || []) {
    if (normalizeSlug(p.plan_type) !== 'pro' || !p.paid_at) continue;
    if (!proByHost.has(p.vendor_id)) proByHost.set(p.vendor_id, []);
    proByHost.get(p.vendor_id).push(Date.parse(p.paid_at));
  }
  const out = new Set();
  for (const r of recipients || []) {
    if (!r.clicked_at || !r.user_id) continue;
    const pays = proByHost.get(r.user_id);
    if (!pays) continue;
    const tap = Date.parse(r.clicked_at);
    const first = Math.min(...pays);
    if (first > tap && first <= tap + WINDOW_MS) out.add(r.id);
  }
  return out;
}

module.exports = { proConversions, WINDOW_MS };
