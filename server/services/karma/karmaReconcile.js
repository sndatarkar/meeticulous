/**
 * karmaReconcile.js — bring karma_events in line with the source tables.
 *
 * Runs hourly right after badge-eval (server.js SCHEDULED_JOBS). Also the launch
 * backfill: the first run on an empty ledger writes the whole history.
 *
 *   1. load sources  2. deriveEvents() (pure)  3. diff against live ledger rows
 *   4. insert missing rows; reverse rows the sources no longer justify
 *   5. if the `karma` flag is on, notify hosts (level up, big loss)
 *
 * Manual rows (H42/G16 admin adjust) are never touched here.
 *
 * ponytail: full scan of every source table each run. Fine at today's volume
 * (hundreds of rows); switch to an updated_at high-water mark per table when
 * bookings pass ~50k (render-bandwidth lesson: set-based reads only, never one
 * query per host — which this already respects).
 */
const { supabaseAdmin } = require('../../config/supabase');
const { RULES, levelFor } = require('../../config/karmaRules');
const { deriveEvents, eventKey } = require('./karmaDerive');

const PAGE = 1000;
const MISSING_TABLE = /karma_events|does not exist|42P01|schema cache/i;

async function fetchAll(table, select, apply = (q) => q) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await apply(supabaseAdmin.from(table).select(select)).range(from, from + PAGE - 1);
    if (error) throw new Error(`${table} read failed: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

// A source table that is missing (older DB) contributes nothing instead of
// failing the whole run.
const optional = (p) => p.catch((e) => { console.warn(`karma: ${e.message} — skipped`); return []; });

async function loadSources() {
  const [hosts, profiles, bookings, reviews, disputes, services, kyc, platformReviews,
    badgeAwards, posts, comments, reactions, referrals, supportThreads] = await Promise.all([
    fetchAll('profiles', 'id, email, phone, created_at, profile_image, bio, primary_category, location, google_id, linkedin_verified_at, business_email_verified_at, google_calendar_connected, calendar_connected', (q) => q.eq('role', 'host')),
    fetchAll('profiles', 'id, role, created_at'),
    fetchAll('bookings', 'id, host_id, guest_id, guest_name, guest_email, guest_phone, status, payment_status, customer_total, scheduled_at, completed_at, cancelled_at, cancelled_by, reschedule_status, reschedule_count, created_at, updated_at'),
    fetchAll('reviews', 'id, booking_id, reviewer_id, host_id, rating, comment, direction, status, created_at, moderated_at, moderated_by'),
    optional(fetchAll('booking_disputes', 'id, booking_id, raised_by, status, payout_action, resolved_at, updated_at')),
    fetchAll('services', 'host_id, created_at, is_active'),
    optional(fetchAll('kyc_submissions', 'user_id, status, reviewed_at, updated_at')),
    optional(fetchAll('platform_reviews', 'user_id, created_at, updated_at, moderated_at', (q) => q.eq('status', 'approved').eq('consent_public', true))),
    fetchAll('vendor_badges', 'id, vendor_id, assigned_at, badges!inner(slug, name, rarity, is_negative)', (q) => q.is('revoked_at', null)),
    optional(fetchAll('community_posts', 'id, author_id, status, is_pinned, accepted_comment_id, admin_note, created_at, moderated_at, deleted_at')),
    optional(fetchAll('community_comments', 'id, author_id, status, created_at, moderated_at, deleted_at')),
    optional(fetchAll('community_reactions', 'user_id, target_type, target_id, kind, created_at')),
    optional(fetchAll('referrals', 'id, referrer_id, status, qualified_at, updated_at')),
    optional(fetchAll('support_threads', 'id, user_id, participant_type, conduct, reopen_count, reopened_at, created_at, updated_at')),
  ]);
  return {
    hosts,
    profiles,
    guests: profiles.filter((p) => p.role !== 'host' && p.role !== 'superadmin'),
    bookings, reviews, disputes, services, kyc, platformReviews,
    badgeAwards: badgeAwards.map((a) => ({ ...a, badge: a.badges })),
    posts, comments, reactions, referrals, supportThreads,
  };
}

const loadLive = () => fetchAll('karma_events',
  'id, profile_id, subject, rule, points, ref, reason, occurred_at',
  (q) => q.is('reverses', null).is('reversed_by', null));

/** Pure diff — exported for tests. */
function diff(desired, live) {
  const want = new Map(desired.map((e) => [eventKey(e), e]));
  const have = new Map();
  for (const r of live) if (!RULES[r.rule]?.manual) have.set(eventKey(r), r);
  const toInsert = [...want.entries()].filter(([k]) => !have.has(k)).map(([, e]) => e);
  const toReverse = [...have.entries()].filter(([k]) => !want.has(k)).map(([, r]) => r);
  return { toInsert, toReverse };
}

async function insertChunks(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await supabaseAdmin.from('karma_events').insert(rows.slice(i, i + 500)).select('id, profile_id, subject, rule, points, reason, occurred_at');
    if (error) throw new Error(`karma insert failed: ${error.message}`);
    out.push(...(data || []));
  }
  return out;
}

async function reverse(rows) {
  const written = [];
  for (const r of rows) {
    const { data, error } = await supabaseAdmin.from('karma_events').insert({
      profile_id: r.profile_id, subject: r.subject, rule: r.rule, ref: r.ref,
      points: -r.points, reverses: r.id, occurred_at: r.occurred_at,
      reason: `Reversed: ${r.reason || RULES[r.rule]?.label || r.rule}`,
    }).select('id, profile_id, subject, rule, points, reason, occurred_at').single();
    if (error) { console.error(`karma reverse ${r.id} failed:`, error.message); continue; }
    await supabaseAdmin.from('karma_events').update({ reversed_by: data.id }).eq('id', r.id);
    written.push(data);
  }
  return written;
}

const lifetimeByHost = (live) => {
  const m = new Map();
  for (const r of live) if (r.subject === 'host') m.set(r.profile_id, (m.get(r.profile_id) || 0) + r.points);
  return m;
};

async function notify(before, changed) {
  const { inAppNotify } = require('../../utils/inAppNotify');
  const after = new Map(before);
  for (const e of changed) if (e.subject === 'host') after.set(e.profile_id, (after.get(e.profile_id) || 0) + e.points);
  const recent = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const [hostId, total] of after) {
    const was = levelFor(before.get(hostId) || 0);
    const now = levelFor(total);
    if (now.level > was.level) {
      inAppNotify({
        userId: hostId, role: 'host', type: 'KARMA_LEVEL_UP', link: '/dashboard/grow/karma',
        title: `You're now ${now.name}`,
        body: now.next ? `${now.next.needed} karma to ${now.next.name}.` : 'The top level. Legendary.',
        dedupeKey: `karma_level:${hostId}:${now.level}`,
      });
    }
  }
  for (const e of changed) {
    if (e.subject !== 'host' || e.points > -20 || new Date(e.occurred_at).getTime() < recent) continue;
    inAppNotify({
      userId: e.profile_id, role: 'host', type: 'KARMA_LOST', link: '/dashboard/grow/karma',
      title: `${e.points} karma`,
      body: `${e.reason}. See how to earn it back.`,
      dedupeKey: `karma_lost:${e.id}`,
    });
  }
}

async function run({ dryRun = false } = {}) {
  let live;
  try {
    live = await loadLive();
  } catch (e) {
    if (MISSING_TABLE.test(e.message)) return { skipped: 'karma_events missing (apply v3.247)' };
    throw e;
  }
  const desired = deriveEvents(await loadSources());
  const { toInsert, toReverse } = diff(desired, live);
  if (dryRun) return { dryRun: true, wouldInsert: toInsert.length, wouldReverse: toReverse.length, desired: desired.length };
  const inserted = await insertChunks(toInsert);
  const reversed = await reverse(toReverse);

  const { isFeatureEnabled } = require('../featureFlags');
  if ((inserted.length || reversed.length) && await isFeatureEnabled('karma')) {
    await notify(lifetimeByHost(live), [...inserted, ...reversed]).catch((e) => console.error('karma notify:', e.message));
  }
  return { inserted: inserted.length, reversed: reversed.length, desired: desired.length };
}

module.exports = { run, diff, loadSources };
