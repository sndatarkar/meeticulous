/**
 * badgeEngine.js — rules-driven badge evaluation service.
 *
 * Holds ZERO badge-specific logic. Reads rules from badge_rules, metric
 * snapshots from the vendor_metrics view (one batched query — no N+1),
 * evaluates, and upserts vendor_badges.
 *
 * Evaluation semantics:
 *   - Rules are grouped by group_id. Within a group, rules are ANDed.
 *   - Groups are combined with badges.rule_logic ('AND' | 'OR').
 *     A single-group badge therefore behaves exactly as its rule_logic
 *     suggests for the common case.
 *   - Operators: =, >, <, >=, <=
 *
 * Award/revoke:
 *   - pass + not holding  → insert award (assigned_by = null = engine)
 *   - fail + holding      → revoke ONLY if engine-awarded (assigned_by null).
 *     Manually-assigned badges are never auto-revoked.
 *   - Revocation is soft: sets revoked_at; history rows are preserved.
 */

const { supabaseAdmin } = require('../config/supabase');

const METRIC_FIELDS = [
  'completed_bookings', 'revenue', 'avg_rating', 'review_count',
  // login_streak + avg_response_time_minutes removed 2026-12-11: the view hard-codes
  // both to 0, so a rule on them could never pass (no live rule used them).
  'five_star_reviews', 'one_star_reviews',
  'active_days', 'repeat_customers', 'customer_count',
  'cancellation_count', 'inactive_days', 'account_age_days',
  // Attribute metrics (0/1) — account facts, not activity counts. Power the
  // Google/LinkedIn verification badges (rule: field = 1). See v3.173.
  'has_google_identity', 'linkedin_verified',
  // Founding-100 Pro member with a live subscription (v3.184) — drives the
  // automatic "Founding Member" badge, revoked if they cancel and lapse.
  'is_founding_member',
  // Computed in code by enrichSnapshots (not view columns):
  // host signs in with an email on their own domain (not gmail/yahoo/…),
  // and host's platform review is live on the testimonials page.
  'has_custom_domain_email', 'featured_testimonial',
  // Bookings the HOST cancelled in the last 90 days (bookings.cancelled_by,
  // v3.235). Guest and system cancellations never count.
  'host_cancellations_90d',
  // Ratings from guest_to_host, visible reviews only (the vendor_metrics view
  // also counts host_to_guest reviews, i.e. the host rating their guests).
  // recent_* = the host's latest RECENT_REVIEWS reviews, so a host who improves
  // sheds "Needs Improvement" as new reviews push old ones out.
  'guest_review_count', 'guest_avg_rating', 'guest_five_star_reviews',
  'recent_review_count', 'recent_avg_rating',
];

const RECENT_REVIEWS = 10;

const HOST_CANCEL_WINDOW_DAYS = 90;
const isMissingColumn = (err) => /Could not find the|column.*does not exist/i.test(err?.message || '');

// ponytail: short list of consumer mail domains; extend when a host slips through.
const FREE_MAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'ymail.com',
  'rocketmail.com', 'rediffmail.com', 'rediff.com', 'hotmail.com', 'outlook.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me',
  'protonmail.com', 'zoho.com', 'zohomail.in', 'gmx.com', 'mail.com', 'yandex.com',
]);

const isCustomDomainEmail = (email) => {
  const domain = String(email || '').trim().toLowerCase().split('@')[1];
  return !!domain && domain.includes('.') && !FREE_MAIL_DOMAINS.has(domain);
};

const OPERATORS = {
  '=':  (a, b) => a === b,
  '>':  (a, b) => a > b,
  '<':  (a, b) => a < b,
  '>=': (a, b) => a >= b,
  '<=': (a, b) => a <= b,
};

/** Evaluate one rule against a metric snapshot. Unknown field/op → false. */
const evaluateRule = (snapshot, rule) => {
  const fn = OPERATORS[rule.operator];
  if (!fn || !(rule.field in snapshot)) return false;
  const actual = Number(snapshot[rule.field]);
  const expected = Number(rule.value);
  if (Number.isNaN(actual) || Number.isNaN(expected)) return false;
  return fn(actual, expected);
};

/** Evaluate a badge's full rule set against a snapshot. No rules → false. */
const evaluateBadge = (snapshot, badge, rules) => {
  if (!rules || rules.length === 0) return false;
  const groups = new Map();
  for (const r of rules) {
    const g = r.group_id || 0;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  }
  const groupResults = [...groups.values()].map((groupRules) =>
    groupRules.every((r) => evaluateRule(snapshot, r))
  );
  return (badge.rule_logic === 'OR')
    ? groupResults.some(Boolean)
    : groupResults.every(Boolean);
};

/**
 * Login email + verified business email (v3.241). Before v3.241 the business
 * columns are missing: fall back to the login email alone.
 */
const loadProfileEmails = async (ids) => {
  const full = await supabaseAdmin.from('profiles')
    .select('id, email, business_email, business_email_verified_at').in('id', ids);
  if (full.error && isMissingColumn(full.error)) {
    return supabaseAdmin.from('profiles').select('id, email').in('id', ids);
  }
  return full;
};

/** Own-domain login email, or a business email the host proved by code. */
const hasCustomDomainEmail = (p) => !!p && (isCustomDomainEmail(p.email)
  || (!!p.business_email_verified_at && isCustomDomainEmail(p.business_email)));

/** Load metric snapshots — all vendors or a specific set (one query). */
const loadSnapshots = async (vendorIds = null) => {
  let q = supabaseAdmin.from('vendor_metrics').select('*');
  if (vendorIds && vendorIds.length) q = q.in('vendor_id', vendorIds);
  const { data, error } = await q;
  if (error) throw new Error(`vendor_metrics read failed: ${error.message}`);
  return enrichSnapshots(data || []);
};

/**
 * Add the code-computed attribute metrics (two batched queries, no N+1).
 * A failed read throws like every other engine read: a pass with a missing
 * field would revoke every engine-awarded badge that depends on it.
 */
const enrichSnapshots = async (snaps) => {
  if (snaps.length === 0) return snaps;
  const ids = snaps.map((s) => s.vendor_id);
  const since = new Date(Date.now() - HOST_CANCEL_WINDOW_DAYS * 864e5).toISOString();
  const [emails, reviews, cancels, ratings] = await Promise.all([
    loadProfileEmails(ids),
    supabaseAdmin.from('platform_reviews').select('user_id')
      .in('user_id', ids).eq('status', 'approved').eq('consent_public', true),
    supabaseAdmin.from('bookings').select('host_id')
      .in('host_id', ids).eq('cancelled_by', 'host').gte('cancelled_at', since),
    supabaseAdmin.from('reviews').select('host_id, rating, created_at')
      .in('host_id', ids).eq('direction', 'guest_to_host').eq('status', 'visible'),
  ]);
  if (ratings.error) throw new Error(`reviews read failed: ${ratings.error.message}`);
  const ratingsByHost = new Map();
  for (const r of ratings.data || []) {
    if (!ratingsByHost.has(r.host_id)) ratingsByHost.set(r.host_id, []);
    ratingsByHost.get(r.host_id).push(r);
  }
  const avg = (rs) => (rs.length ? Math.round((rs.reduce((t, r) => t + Number(r.rating), 0) / rs.length) * 100) / 100 : 0);
  const ratingStats = (hostId) => {
    const rs = ratingsByHost.get(hostId) || [];
    const recent = [...rs].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, RECENT_REVIEWS);
    return {
      guest_review_count: rs.length,
      guest_avg_rating: avg(rs),
      guest_five_star_reviews: rs.filter((r) => Number(r.rating) === 5).length,
      recent_review_count: recent.length,
      recent_avg_rating: avg(recent),
    };
  };
  // Before v3.235 the column is missing: leave the field out (its rules just fail).
  if (cancels.error && !isMissingColumn(cancels.error)) {
    throw new Error(`bookings cancel read failed: ${cancels.error.message}`);
  }
  const hostCancels = new Map();
  if (!cancels.error) for (const b of cancels.data || []) hostCancels.set(b.host_id, (hostCancels.get(b.host_id) || 0) + 1);
  if (emails.error) throw new Error(`profiles email read failed: ${emails.error.message}`);
  if (reviews.error) throw new Error(`platform_reviews read failed: ${reviews.error.message}`);
  const profById = new Map((emails.data || []).map((p) => [p.id, p]));
  const featured = new Set((reviews.data || []).map((r) => r.user_id));
  return snaps.map((s) => ({
    ...s,
    has_custom_domain_email: hasCustomDomainEmail(profById.get(s.vendor_id)) ? 1 : 0,
    featured_testimonial: featured.has(s.vendor_id) ? 1 : 0,
    ...ratingStats(s.vendor_id),
    ...(!cancels.error && { host_cancellations_90d: hostCancels.get(s.vendor_id) || 0 }),
  }));
};

/** Load active automatic badges with their rules (two queries total). */
const loadActiveAutomaticBadges = async () => {
  const { data: badges, error } = await supabaseAdmin
    .from('badges')
    .select('*')
    .eq('badge_type', 'automatic')
    .eq('status', 'active');
  if (error) throw new Error(`badges read failed: ${error.message}`);
  if (!badges || badges.length === 0) return [];

  const { data: rules, error: rErr } = await supabaseAdmin
    .from('badge_rules')
    .select('*')
    .in('badge_id', badges.map((b) => b.id));
  if (rErr) throw new Error(`badge_rules read failed: ${rErr.message}`);

  const byBadge = new Map(badges.map((b) => [b.id, []]));
  for (const r of rules || []) byBadge.get(r.badge_id)?.push(r);
  return badges.map((b) => ({ badge: b, rules: byBadge.get(b.id) || [] }));
};

/** Load all ACTIVE (non-revoked) vendor_badges rows (one query). */
const loadActiveAwards = async (vendorIds = null) => {
  let q = supabaseAdmin
    .from('vendor_badges')
    .select('id, vendor_id, badge_id, assigned_by')
    .is('revoked_at', null);
  if (vendorIds && vendorIds.length) q = q.in('vendor_id', vendorIds);
  const { data, error } = await q;
  if (error) throw new Error(`vendor_badges read failed: ${error.message}`);
  return data || [];
};

/**
 * Run a full evaluation pass.
 * @param {string[]|null} vendorIds  null = all vendors
 * @param {string|null}   badgeId    restrict to one badge (e.g. on publish)
 * @returns {{ evaluated, awarded, revoked }}
 */
const evaluate = async ({ vendorIds = null, badgeId = null } = {}) => {
  let badgeSets = await loadActiveAutomaticBadges();
  if (badgeId) badgeSets = badgeSets.filter((s) => s.badge.id === badgeId);
  if (badgeSets.length === 0) return { evaluated: 0, awarded: 0, revoked: 0 };

  const [snapshots, awards] = await Promise.all([
    loadSnapshots(vendorIds),
    loadActiveAwards(vendorIds),
  ]);

  const held = new Map(); // `${vendor}:${badge}` → award row
  for (const a of awards) held.set(`${a.vendor_id}:${a.badge_id}`, a);

  const toAward = [];
  const toRevoke = [];
  const awardedNotes = []; // { vendorId, badge } — for host notifications
  const revokedNotes = [];

  for (const snap of snapshots) {
    for (const { badge, rules } of badgeSets) {
      const key = `${snap.vendor_id}:${badge.id}`;
      const passes = evaluateBadge(snap, badge, rules);
      const existing = held.get(key);
      if (passes && !existing) {
        toAward.push({ vendor_id: snap.vendor_id, badge_id: badge.id, assigned_by: null, reason: null });
        awardedNotes.push({ vendorId: snap.vendor_id, badge });
      } else if (!passes && existing && existing.assigned_by === null) {
        // Auto-revoke only engine-awarded badges
        toRevoke.push(existing.id);
        revokedNotes.push({ vendorId: snap.vendor_id, badge });
      }
    }
  }

  if (toAward.length) {
    const { error } = await supabaseAdmin.from('vendor_badges').insert(toAward);
    if (error && !/duplicate key/i.test(error.message)) {
      throw new Error(`badge award insert failed: ${error.message}`);
    }
  }
  if (toRevoke.length) {
    const { error } = await supabaseAdmin
      .from('vendor_badges')
      .update({ revoked_at: new Date().toISOString(), revocation_reason: 'Rules no longer satisfied (engine)' })
      .in('id', toRevoke);
    if (error) throw new Error(`badge revoke failed: ${error.message}`);
  }

  // Tell hosts what changed. After the writes, so a failed write never notifies;
  // never throws (a notification must not fail the engine pass).
  if (awardedNotes.length || revokedNotes.length) {
    require('./badgeNotify').notifyBadgeChanges({ awarded: awardedNotes, revoked: revokedNotes })
      .catch((e) => console.error('badge notify failed (non-fatal):', e.message));
  }

  return {
    evaluated: snapshots.length * badgeSets.length,
    awarded: toAward.length,
    revoked: toRevoke.length,
  };
};

/** Preview: how many current vendors would earn this rule set right now. */
const previewRuleSet = async (badgeLike, rules) => {
  const snapshots = await loadSnapshots();
  return snapshots.filter((s) => evaluateBadge(s, badgeLike, rules)).length;
};

module.exports = {
  METRIC_FIELDS, OPERATORS,
  evaluateRule, evaluateBadge,
  loadSnapshots, evaluate, previewRuleSet, isCustomDomainEmail, hasCustomDomainEmail, RECENT_REVIEWS, HOST_CANCEL_WINDOW_DAYS,
};
