'use strict';
/**
 * hostReviews.js: has this host turned guest reviews off (profiles.reviews_enabled = false, v3.282)?
 *
 * Off = guests are not asked for a review, new guest-to-host reviews are refused, and nothing
 * public shows the host's reviews, ratings, testimonials or Five Star badge. Rows are kept.
 * Still allowed: the host reads past reviews and rates guests, a guest edits their own review.
 * Ranking (Explore, karma) keeps using the ratings; only showing them stops.
 *
 * ponytail: every host who is off is held in memory for a minute, like services/hostPage.js.
 * A change made here shows at once; another server instance learns of it after that minute.
 */
const { fetchAll } = require('../lib/fetchAll');
const responseCache = require('./responseCache');
const { bustPublicReadCaches } = require('./publicCacheBust');

const TTL_MS = 60_000;
const RETRY_MS = 5_000; // after a failed read
const WAIT_MS = 2_000; // the longest a request waits, and only when there is no answer yet
const CODE = 'HOST_REVIEWS_OFF';
const MESSAGE = "This host doesn't take reviews.";
const RATING_BADGE = 'five-star-host'; // earned from guest ratings, so it shows the rating

const db = () => require('../config/supabase').supabaseAdmin; // lazy: pure page builders load this file too
const lower = (s) => String(s || '').toLowerCase();
// v3.282 not applied yet: nobody is off.
const isMissingColumn = (e) => /reviews_enabled/.test(e?.message || '') && /does not exist|could not find/i.test(e.message);

const index = (rows) => ({
  rows,
  ids: new Set(rows.map((p) => p.id)),
  usernames: new Set(rows.filter((p) => p.username).map((p) => lower(p.username))),
});

let known = index([]); // the last good answer
let answered = false;
let freshUntil = 0;
let loading = null;

function clear() { known = index([]); answered = false; freshUntil = 0; loading = null; }

// Never rejects: a failed read is logged and leaves the last answer in place.
function load() {
  const mine = (async () => {
    let next = null;
    try {
      const { data, error } = await fetchAll(() => db().from('profiles').select('id, username').eq('reviews_enabled', false).order('id'));
      if (error && !isMissingColumn(error)) throw error;
      next = index(data || []);
    } catch (e) {
      console.error('[hostReviews] read failed, keeping the last answer:', e.message);
    }
    if (loading !== mine) return; // a host changed the setting while we were reading
    loading = null;
    answered = true;
    if (next) known = next;
    freshUntil = Date.now() + (next ? TTL_MS : RETRY_MS);
  })();
  loading = mine;
}

/** Every host with reviews off: { ids, usernames (lower case) }. Never throws. */
async function reviewsOffHosts() {
  if (Date.now() >= freshUntil && !loading) load();
  if (!answered && loading) {
    let timer;
    await Promise.race([loading, new Promise((ok) => { timer = setTimeout(ok, WAIT_MS); timer.unref(); })]);
    clearTimeout(timer);
  }
  return known;
}

async function reviewsOff({ id, username } = {}) {
  const off = await reviewsOffHosts();
  return off.ids.has(id) || off.usernames.has(lower(username));
}

/** For a new guest review: answers 403 and returns true when the host takes none. */
async function refuseReview(res, hostId) {
  if (!(await reviewsOff({ id: hostId }))) return false;
  res.status(403).json({ message: MESSAGE, code: CODE });
  return true;
}

/** Turn on or off. { ok: true, reviews_enabled } or { ok: false } before v3.282; other errors throw. */
async function setReviewsEnabled(hostId, enabled) {
  const { data, error } = await db().from('profiles')
    .update({ reviews_enabled: enabled, updated_at: new Date().toISOString() })
    .eq('id', hostId).select('id, username').single();
  if (isMissingColumn(error)) return enabled ? { ok: true, reviews_enabled: true } : { ok: false };
  if (error) throw error;
  const others = known.rows.filter((p) => p.id !== hostId);
  known = index(enabled ? others : [...others, { id: hostId, username: data?.username }]);
  loading = null; // a read that started before this change must not undo it
  freshUntil = 0;
  bustPublicReadCaches();
  await responseCache.bust('explore:');
  return { ok: true, reviews_enabled: enabled };
}

// Professions whose rules may limit client reviews (founder, 2026-12-26). `categories` slugs.
const STARTS_OFF = new Set(['doctor', 'dentist', 'dermatologist', 'advocate', 'chartered-accountant']);

/**
 * The starting position, set by the profession picked at sign-up. It follows a changed pick
 * until sign-up is finished; after that the switch in Settings is the host's alone.
 */
async function setReviewsDefault(hostId, category) {
  const { data } = await db().from('profiles').select('reviews_enabled, onboarding_completed').eq('id', hostId).maybeSingle();
  const on = !STARTS_OFF.has(category);
  if (!data || data.onboarding_completed || (data.reviews_enabled !== false) === on) return;
  await setReviewsEnabled(hostId, on);
}

/** A ranked host (leaderboard, weekly list), by the username it carries. */
const isOff = (off, host) => off.usernames.has(lower(host.username));
/** The same ranked host with nothing that came from a review. */
const withoutRating = (h) => ({
  ...h, rating: null, reviews_off: true,
  ...(h.badges && { badges: h.badges.filter((b) => b.slug !== RATING_BADGE) }),
  ...('review_count' in h && { review_count: 0 }),
  ...('quote' in h && { quote: null }),
});

module.exports = { isOff, withoutRating, reviewsOffHosts, reviewsOff, refuseReview, setReviewsEnabled, setReviewsDefault, clear, RATING_BADGE, CODE };
