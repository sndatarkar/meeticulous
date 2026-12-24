'use strict';
// Membership entitlement — the SINGLE source of truth for "who can see what" (brief §3).
// Every surface (common feed, membership feed, membership space, single post) MUST call
// isUnlocked() before serving a post, and postToTeaser() when it is locked. Never ship a
// post body/media/comments the viewer is not entitled to.
//
// Audience ladder (ranks are comparable integers; higher = more access):
//   public viewer .......... 0
//   free subscriber ........ 1
//   paid tier .............. 1000 + price_inr   (all paid tiers sit above any free tier;
//                                                 price orders the paid tiers)
// A post is unlocked iff viewerMaxRank >= requiredRank(post).
// ponytail: paid tiers ranked by price — two paid tiers at the SAME price rank equal and
// unlock each other. Add an explicit tier_level column if a host ever prices two tiers equally.

const FREE_RANK = 1;
const PAID_BASE = 1000;

// After a failed renewal a paid membership keeps access for this long past
// current_period_end while Razorpay retries the charge; a successful retry
// (subscription.charged) moves current_period_end forward and access never lapses.
// Past it, access ends — decided at read time, so no sweep job is needed and a
// late successful retry restores access by itself.
const MEMBERSHIP_GRACE_DAYS = 3;
const GRACE_MS = MEMBERSHIP_GRACE_DAYS * 24 * 3600 * 1000;

/**
 * Does a current (active|past_due) subscription row still grant access right now?
 * Free rows carry no current_period_end and never lapse. A paid row lapses
 * GRACE past its period end. Unparseable dates fail closed.
 */
function hasAccessNow(row, now = Date.now()) {
  if (!row?.current_period_end) return true;
  // The grace covers a renewal being retried. Someone who cancelled has none coming.
  const grace = row.cancel_at_period_end ? 0 : GRACE_MS;
  return Date.parse(row.current_period_end) + grace > now;
}

/** Rank a tier row ({ type, price_inr }). Unknown/null -> public floor. */
function tierRank(tier) {
  if (!tier) return 0;
  if (tier.type === 'free') return FREE_RANK;
  if (tier.type === 'paid') return PAID_BASE + (tier.price_inr || 0);
  return 0;
}

/**
 * Required rank to unlock a post.
 * @param {object} post            community_posts row: { audience, audience_tier_id }
 * @param {Map|object} tierById    lookup from tier id -> tier row (for 'tier' audience)
 */
function requiredRank(post, tierById) {
  const aud = post.audience || 'public';
  if (aud === 'public') return 0;
  if (aud === 'free_subscribers') return FREE_RANK;
  if (aud === 'tier') {
    const get = tierById instanceof Map ? (k) => tierById.get(k) : (k) => tierById && tierById[k];
    const tier = get(post.audience_tier_id);
    // A gated post whose tier is missing/deleted fails closed (nobody but rank>=PAID_BASE... ) —
    // use the paid floor so it can never leak to free/public. ponytail: fail-closed on missing tier.
    return tier ? tierRank(tier) : PAID_BASE;
  }
  return PAID_BASE; // unknown audience -> fail closed
}

/** True when the viewer may see the full post. */
function isUnlocked(post, viewerMaxRank, tierById) {
  return viewerMaxRank >= requiredRank(post, tierById);
}

/**
 * Viewer's highest rank for one host, from their current (active|past_due) subscriptions.
 * Reads the DB; the branch-y logic above is unit-tested, this is a thin query.
 * @returns {Promise<number>} 0 if public / no current subscription.
 */
async function maxTierRank(supabaseAdmin, { hostId, viewerId }) {
  if (!viewerId || !hostId) return 0;
  const { data, error } = await supabaseAdmin
    .from('community_membership_subscriptions')
    // Two FKs point at tiers (tier_id, seat_tier_id since v3.255): the embed must name one.
    .select('current_period_end, cancel_at_period_end, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(type,price_inr)')
    .eq('member_id', viewerId)
    .eq('host_id', hostId)
    .in('status', ['active', 'past_due']);
  if (error) console.error('[membership] entitlement read failed:', error.message);
  if (error || !data?.length) return 0; // fail closed: no proof of entitlement -> public rank
  return Math.max(0, ...data.filter((r) => hasAccessNow(r)).map((r) => tierRank(r.tier)));
}

// Whole minutes at 200 words a minute, never less than 1.
const readMinutes = (body) => Math.max(1, Math.round(String(body || '').split(/\s+/).filter(Boolean).length / 200));

/**
 * Turn an already-serialized post into a locked teaser: who wrote it, its title, its counts and
 * the lock. Everything inside is withheld by name — body, photos, poll, linked service, open
 * slots — and so is any preview the host did not write. `requiredTier` = { name, type, price_inr }.
 * `tierOpen` = can someone join that tier right now; when not, its price is left out.
 * `lock` may only carry counts and labels (how many photos, how long a read), never the content.
 */
function postToTeaser(item, { requiredTier = null, teaserLine = null, memberCount = null, tierOpen = null } = {}) {
  return {
    ...item,
    locked: true,
    body: '',
    media: [],
    poll: null,
    service: null,
    slot_drop: null,
    accepted_comment_id: null,
    is_indexable: false,
    teaser: teaserLine || 'Members-only post',
    lock: {
      audience: item.audience || 'tier',
      tier_name: requiredTier?.name || null,
      // Free tiers store no price: 0 = free, null = we don't know, or nobody can join it now.
      tier_price_inr: tierOpen === false ? null : requiredTier?.type === 'free' ? 0 : requiredTier?.price_inr ?? null,
      tier_open: requiredTier ? tierOpen : null,
      media_count: item.media?.length || 0,
      read_minutes: readMinutes(item.body),
      member_count: memberCount,
    },
  };
}

module.exports = { hasAccessNow, MEMBERSHIP_GRACE_DAYS, tierRank, requiredRank, isUnlocked, maxTierRank, postToTeaser, FREE_RANK, PAID_BASE };
