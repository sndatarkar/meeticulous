// What a member pass shows, worked out from a tier (+ the host's program, + the
// viewer's membership when they hold it). Pure, so every state is unit-tested;
// MemberPass.jsx only lays it out. Server gives the numbers (member_no, pass_id).
import { passStyleFor } from './passStyles';
import { billingView } from './membershipPricing';

const TZ = 'Asia/Kolkata';
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
const monthYear = (iso) => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: TZ });
const mmyy = (iso) => {
  const parts = new Intl.DateTimeFormat('en-IN', { month: '2-digit', year: '2-digit', timeZone: TZ }).formatToParts(new Date(iso));
  return `${parts.find((p) => p.type === 'month').value}/${parts.find((p) => p.type === 'year').value}`;
};
const initialsOf = (name) => String(name || '').trim().split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '·';

function statusOf(m) {
  if (!m) return { tone: 'preview', label: 'Preview' };
  if (m.status === 'past_due') return { tone: 'due', label: 'Payment due' };
  if (!['active', 'past_due'].includes(m.status)) return { tone: 'ended', label: 'Ended' };
  if (m.cancel_at_period_end) return { tone: 'cancelling', label: 'Cancels soon' };
  return { tone: 'active', label: 'Active' };
}

/**
 * @param {object} p
 * @param {object} p.tier        public tier (name, type, price_inr, price_inr_yearly, perks, pass_colourway, position, max_members, badge, description)
 * @param {object} [p.program]   { pass_family }
 * @param {object} p.host        { name, username, avatar_url }
 * @param {object} [p.membership] viewer's membership (status, started_at, current_period_end, billing_cadence, cancel_at_period_end, member_no, pass_id, seat_no)
 * @param {string} [p.billing]   'monthly' | 'yearly' — the toggle, for a preview
 */
export function passView({ tier, program, host, membership = null, billing = 'monthly', now = new Date() }) {
  const m = membership;
  const free = tier.type === 'free' || !(Number(tier.price_inr) > 0);
  const cadence = m ? (m.billing_cadence === 'annual' ? 'yearly' : 'monthly') : billing;
  const bv = billingView(tier, cadence);
  const status = statusOf(m);
  const perks = Array.isArray(tier.perks) ? tier.perks.filter(Boolean) : [];

  let expiry;
  // A paid membership ended early keeps its future period end, which is not the day it ended.
  if (status.tone === 'ended') expiry = m.current_period_end && new Date(m.current_period_end) <= now ? `Ended ${day(m.current_period_end)}` : 'Ended';
  else if (free) expiry = 'No expiry · Free forever';
  else if (!m) expiry = bv.billing === 'yearly' ? 'Renews yearly · cancel anytime' : 'Renews monthly · cancel anytime';
  else if (status.tone === 'due') expiry = 'Payment due';
  else if (status.tone === 'cancelling') expiry = m.current_period_end ? `Cancels ${day(m.current_period_end)}` : 'Cancels at period end';
  else expiry = m.current_period_end
    ? `Renews ${day(m.current_period_end)}${bv.billing === 'yearly' ? ' · Yearly' : ''}`
    : 'Active';

  const cap = Number(tier.max_members) > 0 ? Number(tier.max_members) : null;
  return {
    styleKey: passStyleFor(program?.pass_family, tier.pass_colourway, tier.position || 0),
    tierName: tier.name,
    badge: tier.badge || null,
    hostName: host?.name || 'Host',
    hostUsername: host?.username || null,
    avatarUrl: host?.avatar_url || null,
    initials: initialsOf(host?.name),
    fact: m?.started_at ? `Member since ${monthYear(m.started_at)}` : m ? 'Member' : 'Instant access on join',
    price: free ? 'Free' : bv.short,
    summary: perks.length ? perks.slice(0, 3).join(' · ') : (tier.description || ''),
    perks,
    expiry,
    status,
    numberLine: m?.member_no ? `No. ${m.member_no}${m.started_at ? ` · ${mmyy(m.started_at)}` : ''}` : null,
    passId: m?.pass_id || null,
    seat: cap && m?.seat_no ? `Seat ${String(m.seat_no).padStart(2, '0')} of ${cap}` : null,
    memberSince: m?.started_at ? day(m.started_at) : null,
    billingLabel: free ? 'Free' : bv.billing === 'yearly' ? 'Yearly' : 'Monthly',
  };
}
