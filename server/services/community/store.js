'use strict';
// Community data access: one function per DB action, all through run()/runCount(),
// which turn "table missing" (v3.185 not applied yet) into code COMMUNITY_UNAVAILABLE.
// Counters, last_activity_at and member counts are DB-trigger owned: never written here.

const { supabaseAdmin } = require('../../config/supabase');
const { computeIndexable } = require('./indexable');
const { bustSitemapCache } = require('../../utils/sitemapCache');
const { serializeItem, serializeComment } = require('./serialize');
const { tierRank, requiredRank, postToTeaser, hasAccessNow } = require('./entitlement');
const { signItems } = require('./privateMedia');
const { openingSoon } = require('../../lib/membershipBenefits');
const { readySellers } = require('../payoutEligibility');
const { closedHosts } = require('../hostPage');

const MISSING = /relation .* does not exist|Could not find the table/i;
const PROFILE_COLS = 'id, is_host, is_verified, created_at, username, name, first_name, profile_image, cover_image, profession, location, theme_color, is_banned';
const MEMBER_COLS = 'user_id, terms_version, terms_accepted_at, badge, banned_until, early_access, links_allowed, email_replies, post_count, comment_count';
const WEEK_MS = 7 * 24 * 3600 * 1000;

const db = (table) => supabaseAdmin.from(table);

function check(result) {
  const { error } = result;
  if (!error) return result;
  const e = new Error(error.message || 'Database error');
  e.code = error.code === '42P01' || MISSING.test(error.message || '') ? 'COMMUNITY_UNAVAILABLE' : error.code;
  throw e;
}
const run = async (query) => check(await query).data;
const runCount = async (query) => check(await query).count || 0;

const withEq = (query, eqs) => Object.entries(eqs).reduce((q, [k, v]) => q.eq(k, v), query);

// §10.3: links unlock for flagged members, verified hosts, or week-old accounts with >= 3
// VISIBLE posts/comments (member.post_count counts every status, so count live rows).
async function linksAllowed(profile, member) {
  if (member?.links_allowed) return true;
  if (profile?.is_host && profile?.is_verified) return true;
  if (!profile?.id || !(Date.now() - new Date(profile.created_at).getTime() >= WEEK_MS)) return false;
  let visible = 0;
  for (const table of ['community_posts', 'community_comments']) {
    visible += await runCount(db(table).select('id', { count: 'exact', head: true }).eq('author_id', profile.id).eq('status', 'visible'));
    if (visible >= 3) return true;
  }
  return false;
}

const getProfile = (id) => run(db('profiles').select(PROFILE_COLS).eq('id', id).maybeSingle());
const getMember = (userId) => run(db('community_members').select(MEMBER_COLS).eq('user_id', userId).maybeSingle());

const acceptTerms = (userId, version) => run(db('community_members')
  .upsert({ user_id: userId, terms_version: version, terms_accepted_at: new Date().toISOString() }, { onConflict: 'user_id' })
  .select(MEMBER_COLS).single());

// Update a member's notification preferences (email on replies/mentions).
// Upsert so a reader who never posted can still set it (a member row is created).
const updateMemberPrefs = (userId, patch) => run(db('community_members')
  .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
  .select(MEMBER_COLS).single());

const getSpaceByKey = (key) => run(db('community_spaces').select('*').eq('key', key).eq('is_active', true).maybeSingle());
const getSpaceById = (id) => run(db('community_spaces').select('*').eq('id', id).maybeSingle());

// Validate a membership tier belongs to `hostId` AND is live — the only tiers a host
// may gate a post to. Returns the tier row or null (incl. when v3.218 isn't applied).
async function getOwnedLiveTier(hostId, tierId) {
  if (!tierId) return null;
  try {
    const t = await run(db('community_membership_tiers')
      .select('id, status, type, price_inr, program:community_membership_programs!inner(host_id)')
      .eq('id', tierId).maybeSingle());
    if (!t || t.program?.host_id !== hostId || t.status !== 'live') return null;
    return t;
  } catch (e) { if (e.code === 'COMMUNITY_UNAVAILABLE') return null; throw e; }
}

async function insertPost(row, makeSlug) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await run(db('community_posts').insert({ ...row, slug: makeSlug() }).select('*').single());
    } catch (e) {
      if (e.code !== '23505' || attempt > 0) throw e; // slug collision: retry once with a fresh suffix
    }
  }
}
const getPost = (id) => run(db('community_posts').select('*').eq('id', id).maybeSingle());
// `where` adds guard columns (e.g. {status:'visible'}) so racing writers can't clobber state.
const updatePost = (id, patch, where = {}) => run(withEq(db('community_posts').update(patch).eq('id', id), where).select('*').maybeSingle());

const insertMedia = (rows) => (rows.length ? run(db('community_media').insert(rows).select('*')) : []);
const listMedia = async (postId) => (await run(db('community_media').select('*').eq('post_id', postId).order('position'))) || [];

const resolveUsernames = async (usernames) => (usernames.length
  ? (await run(db('profiles').select('id, username').in('username', usernames))) || []
  : []);
const insertMentions = (rows) => (rows.length ? run(db('community_mentions').insert(rows)) : null);

// Mentions of one member, newest first, with the source post (and comment author) resolved.
async function listMentions(userId, limit = 30) {
  const rows = (await run(db('community_mentions').select('id, post_id, comment_id, created_at')
    .eq('mentioned_user_id', userId).order('created_at', { ascending: false }).limit(limit))) || [];
  const cids = uniq(rows.map((r) => r.comment_id));
  const comments = cids.length
    ? (await run(db('community_comments').select('id, post_id, author_id').in('id', cids))) || [] : [];
  const cmap = new Map(comments.map((c) => [c.id, c]));
  const postIds = uniq(rows.map((r) => r.post_id || cmap.get(r.comment_id)?.post_id));
  const posts = postIds.length
    ? (await run(db('community_posts').select('id, slug, kind, title, status, author_id, audience, audience_tier_id').in('id', postIds))) || [] : [];
  const pmap = new Map(posts.map((p) => [p.id, p]));
  const open = await unlockedPostIds(posts, userId); // a title can be the secret; mentions outlive a membership
  const { profiles } = await loadAuthors([...posts.map((p) => p.author_id), ...comments.map((c) => c.author_id)]);
  return rows.map((r) => {
    const c = r.comment_id ? cmap.get(r.comment_id) : null;
    const p = pmap.get(r.post_id || c?.post_id);
    const a = profiles.get(c ? c.author_id : p?.author_id);
    return {
      id: r.id, created_at: r.created_at, source: c ? 'comment' : 'post',
      post: !p || ['deleted', 'removed'].includes(p.status) ? null
        : { id: p.id, slug: p.slug, title: open.has(p.id) ? p.title ?? null : null, url: `/community/${p.kind === 'thread' ? 't' : 'p'}/${p.slug}` },
      author: a ? { id: a.id, display_name: a.first_name || a.name || a.username || 'Member', username: a.username } : null,
    };
  });
}

// Host card stats for the community home left rail: lifetime bookings, active
// services, and the host's own rating (avg of reviews where they're the subject).
// Core tables (always present) queried directly; each count fails soft to 0/null
// so a hiccup never breaks the rail.
const hostCard = async (uid) => {
  const safe = (p) => Promise.resolve(p).then((r) => r || {}).catch(() => ({}));
  const [bk, sv, rv] = await Promise.all([
    safe(db('bookings').select('id', { count: 'exact', head: true }).eq('host_id', uid)),
    safe(db('services').select('id', { count: 'exact', head: true }).eq('host_id', uid)),
    safe(db('reviews').select('rating').eq('subject_id', uid)),
  ]);
  const ratings = (rv.data || []).map((r) => r.rating).filter((n) => Number.isFinite(n));
  const reviews = ratings.length;
  return {
    bookings: bk.count || 0,
    services: sv.count || 0,
    reviews,
    rating: reviews ? Math.round((ratings.reduce((s, n) => s + n, 0) / reviews) * 10) / 10 : null,
  };
};

// Taggable members for the @mention typeahead: hosts + the Meeticulous team
// (community_members.badge official/staff) + everyone who has joined the
// community (a community_members row). Empty `q` lists the first few.
// ponytail: fetch-then-filter in JS; fine at current scale. If the member set
// grows large, replace with an indexed OR-query / a materialised taggable view.
const searchMentionable = async (q, { limit = 8 } = {}) => {
  const term = String(q || '').trim().replace(/[^a-z0-9 ._-]/gi, '').slice(0, 30);
  const base = db('profiles')
    .select('id, username, name, first_name, profile_image, is_host')
    .eq('is_banned', false)
    .not('username', 'is', null);
  const [profiles, members, closed] = await Promise.all([
    run(term ? base.or(`username.ilike.*${term}*,name.ilike.*${term}*`).limit(40) : base.limit(60)),
    run(db('community_members').select('user_id, badge')),
    closedHosts(),
  ]);
  const badgeBy = new Map((members || []).map((m) => [m.user_id, m.badge]));
  const memberSet = new Set((members || []).map((m) => m.user_id));
  return (profiles || [])
    .filter((p) => (p.is_host || memberSet.has(p.id)) && !closed.ids.has(p.id))
    .slice(0, limit)
    .map((p) => ({
      id: p.id,
      username: p.username,
      name: p.name || p.first_name || p.username,
      avatar_url: p.profile_image || null,
      role: badgeBy.get(p.id) ? 'staff' : (p.is_host ? 'host' : 'guest'),
    }));
};

// The subset of `ids` that may be credited as collaborators: same rule as the
// @mention list (not banned, has a username, and is a host OR a community member).
// Returns [{ id, is_host }] for the valid ones; the controller rejects any id not here.
const mentionableByIds = async (ids) => {
  const list = [...new Set((ids || []).filter(Boolean))];
  if (!list.length) return [];
  const [profiles, members] = await Promise.all([
    run(db('profiles').select('id, is_host, is_banned, username').in('id', list)),
    run(db('community_members').select('user_id').in('user_id', list)),
  ]);
  const memberSet = new Set((members || []).map((m) => m.user_id));
  return (profiles || [])
    .filter((p) => !p.is_banned && p.username && (p.is_host || memberSet.has(p.id)))
    .map((p) => ({ id: p.id, is_host: !!p.is_host }));
};

const getComment = (id) => run(db('community_comments').select('*').eq('id', id).maybeSingle());
const insertComment = (row) => run(db('community_comments').insert(row).select('*').single());
// How many comments `authorId` has on a post — Tithi's first-responder dedup (0 = not yet replied).
const countCommentsByAuthorOnPost = (postId, authorId) => runCount(db('community_comments')
  .select('id', { count: 'exact', head: true }).eq('post_id', postId).eq('author_id', authorId));
// Tithi's comment-thread first-responder: dedup (replies by Tithi under a comment) and
// human-already-answered (any visible reply under a comment).
const countRepliesByAuthor = (commentId, authorId) => runCount(db('community_comments')
  .select('id', { count: 'exact', head: true }).eq('parent_id', commentId).eq('author_id', authorId));
const countReplies = (commentId) => runCount(db('community_comments')
  .select('id', { count: 'exact', head: true }).eq('parent_id', commentId).eq('status', 'visible'));
const updateComment = (id, patch, where = {}) => run(withEq(db('community_comments').update(patch).eq('id', id), where).select('*').maybeSingle());

async function addReaction(userId, targetType, targetId) {
  try {
    await run(db('community_reactions').insert({ user_id: userId, target_type: targetType, target_id: targetId }));
  } catch (e) {
    if (e.code !== '23505') throw e; // already liked: idempotent
  }
}
const removeReaction = (userId, targetType, targetId) => run(db('community_reactions').delete()
  .eq('user_id', userId).eq('target_type', targetType).eq('target_id', targetId));

// Save / unsave a post (bookmark). PK (user_id, post_id) makes a double-save idempotent;
// save_count is DB-trigger owned. Returns the save_count the trigger left on the post.
async function addSave(userId, postId) {
  try { await run(db('community_saves').insert({ user_id: userId, post_id: postId })); }
  catch (e) { if (e.code !== '23505') throw e; } // already saved: idempotent
  return (await getPost(postId))?.save_count ?? null;
}
const removeSave = async (userId, postId) => {
  await run(db('community_saves').delete().eq('user_id', userId).eq('post_id', postId));
  return (await getPost(postId))?.save_count ?? null;
};
const savedIds = async (userId, postIds) => {
  if (!userId || !postIds.length) return new Set();
  const rows = await run(db('community_saves').select('post_id').eq('user_id', userId).in('post_id', postIds));
  return new Set((rows || []).map((r) => r.post_id));
};

// Block / unblock a member. PK (blocker_id, blocked_id); self-block and dup are no-ops.
async function addBlock(blockerId, blockedId) {
  if (!blockedId || blockerId === blockedId) return false;
  try { await run(db('community_blocks').insert({ blocker_id: blockerId, blocked_id: blockedId })); return true; }
  catch (e) { if (e.code === '23505') return true; throw e; }
}
const removeBlock = (blockerId, blockedId) => run(db('community_blocks').delete()
  .eq('blocker_id', blockerId).eq('blocked_id', blockedId));

// true = new report, false = this reporter already reported this target.
async function insertReport(row) {
  try {
    await run(db('community_reports').insert(row));
    return true;
  } catch (e) {
    if (e.code === '23505') return false;
    throw e;
  }
}
const countOpenReports = (targetType, targetId) => runCount(db('community_reports')
  .select('id', { count: 'exact', head: true })
  .eq('target_type', targetType).eq('target_id', targetId).eq('status', 'open'));

async function authorBanned(authorId) {
  if (!authorId) return false;
  const [member, profile] = await Promise.all([
    run(db('community_members').select('banned_until').eq('user_id', authorId).maybeSingle()),
    run(db('profiles').select('is_banned').eq('id', authorId).maybeSingle()),
  ]);
  return !!profile?.is_banned || (!!member?.banned_until && new Date(member.banned_until).getTime() > Date.now());
}

// Context for visibility.canView: author ban + a block in either direction.
async function viewContext(viewerId, authorId) {
  const ctx = { viewerId, bannedAuthorIds: new Set(), blockedPairs: new Set() };
  if (!authorId) return ctx;
  if (await authorBanned(authorId)) ctx.bannedAuthorIds.add(authorId);
  if (viewerId && viewerId !== authorId) {
    const rows = await run(db('community_blocks').select('blocker_id, blocked_id')
      .or(`and(blocker_id.eq.${viewerId},blocked_id.eq.${authorId}),and(blocker_id.eq.${authorId},blocked_id.eq.${viewerId})`));
    for (const b of rows || []) ctx.blockedPairs.add(`${b.blocker_id}:${b.blocked_id}`);
  }
  return ctx;
}

// §7.5: recompute is_indexable from the stored row (comment_count = visible replies, trigger-kept).
async function refreshIndexable(postId) {
  const p = await getPost(postId);
  if (!p) return false;
  let others = db('community_comments').select('id', { count: 'exact', head: true }).eq('post_id', postId).eq('status', 'visible');
  if (p.author_id) others = others.or(`author_id.is.null,author_id.neq.${p.author_id}`);
  const next = computeIndexable({
    ...p,
    authorBanned: await authorBanned(p.author_id),
    visibleReplies: p.comment_count || 0,
    otherVisibleReplies: p.kind === 'thread' ? await runCount(others) : 0,
  });
  if (next !== p.is_indexable) {
    await run(db('community_posts').update({ is_indexable: next }).eq('id', postId));
    bustSitemapCache();
  }
  return next;
}

// ---- Reads (feed / spaces / detail / comments) ----
const uniq = (a) => [...new Set(a.filter(Boolean))];
const TTL = 60 * 1000;
const cache = { spaces: null, banned: null, pinned: null };
const fresh = (c) => c && Date.now() - c.at < TTL;
const resetReadCaches = () => { cache.spaces = null; cache.banned = null; cache.pinned = null; };

// All active spaces, cached 60s.
async function listSpaces() {
  if (fresh(cache.spaces)) return cache.spaces.v;
  const v = (await run(db('community_spaces').select('*').eq('is_active', true).order('position'))) || [];
  cache.spaces = { at: Date.now(), v };
  return v;
}

// Banned author ids (community ban window OR account ban), cached 60s. Ids only, never more.
async function bannedAuthorIds() {
  if (fresh(cache.banned)) return cache.banned.v;
  const [m, p] = await Promise.all([
    run(db('community_members').select('user_id').gt('banned_until', new Date().toISOString())),
    run(db('profiles').select('id').eq('is_banned', true)),
  ]);
  const v = new Set([...(m || []).map((r) => r.user_id), ...(p || []).map((r) => r.id)]);
  cache.banned = { at: Date.now(), v };
  return v;
}

// `cur` is a decodeCursor() result (strict ISO + UUID), so interpolating it here is safe.
const keyset = (q, cur, op, col = 'created_at') => (cur
  ? q.or(`${col}.${op}.${cur.ts},and(${col}.eq.${cur.ts},id.${op}.${cur.id})`)
  : q);

// For tithiContext: how many live posts a member has, her latest comments, and whose posts those were on.
const countVisiblePosts = (authorId) => runCount(db('community_posts')
  .select('id', { count: 'exact', head: true }).eq('author_id', authorId).eq('status', 'visible'));
const countVisibleComments = (authorId) => runCount(db('community_comments')
  .select('id', { count: 'exact', head: true }).eq('author_id', authorId).eq('status', 'visible'));
const listRecentComments = async (authorId, limit) => (await run(db('community_comments')
  .select('body, post_id, created_at').eq('author_id', authorId).eq('status', 'visible')
  .order('created_at', { ascending: false }).limit(limit))) || [];
// For tithiPosts: what she posted herself lately (slug `tithi-<date>-<slot>`), and today's ship post.
const listOwnPosts = async (authorId, limit) => ((await run(db('community_posts')
  .select('body').eq('author_id', authorId).like('slug', 'tithi-20%')
  .order('created_at', { ascending: false }).limit(limit))) || []).map((p) => p.body);
const countShipPosts = (authorId, since) => runCount(db('community_posts')
  .select('id', { count: 'exact', head: true }).eq('author_id', authorId).eq('status', 'visible')
  .like('slug', 'shipped-pr-%').gte('created_at', since));
const postAuthors = async (ids) => (await run(db('community_posts').select('id, author_id').in('id', ids))) || [];

// Feed pages, newest first. spaceId = one space's threads; updates = updates space OR announcements.
// sortCol: 'created_at' (feed) or 'last_activity_at' (space threads); the cursor encodes that column.
// withoutNotesIn = the updates space's id: leaves out Tithi's single release notes
// (`<title>-pr-<n>`), which live in the Updates tab. The one post per ship (`shipped-pr-<n>`) stays.
async function listFeedRows({ cur, limit, spaceId, updates, updatesSpaceId, withoutNotesIn, sortCol = 'created_at' }) {
  let q = db('community_posts').select('*').eq('status', 'visible');
  if (spaceId) q = q.eq('space_id', spaceId).eq('kind', 'thread');
  if (updates) {
    const scope = updatesSpaceId ? `or(space_id.eq.${updatesSpaceId},format.eq.announcement)` : 'format.eq.announcement';
    // One .or() so the scope and keyset groups are ANDed explicitly.
    q = cur
      ? q.or(`and(${scope},or(${sortCol}.lt.${cur.ts},and(${sortCol}.eq.${cur.ts},id.lt.${cur.id})))`)
      : q.or(scope);
  } else {
    if (withoutNotesIn) q = q.or(`space_id.is.null,space_id.neq.${withoutNotesIn},slug.not.like.*-pr-*,slug.like.shipped-pr-*`);
    q = keyset(q, cur, 'lt', sortCol);
  }
  return (await run(q.order(sortCol, { ascending: false }).order('id', { ascending: false }).limit(limit))) || [];
}

// Member-typed search text -> a safe ilike operand. It lands inside a PostgREST .or() string, so
// only letters, digits and a few harmless marks survive; LIKE's `_` wildcard is escaped.
const searchTerm = (q) => (typeof q === 'string' ? q : '')
  .slice(0, 80).replace(/[^\p{L}\p{M}\p{N} ._'&-]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/_/g, '\\_');

// Public search, newest first: post title/body, or posts by a host whose name matches.
// audience = public only: matching a members-only body would leak its text one guess at a time.
// Names are looked up for hosts only; a guest's full name is never public (serialize.js).
// ponytail: unindexed ilike, fine at current volume; add a pg_trgm index if it gets slow.
async function searchPostRows({ term, cur, limit }) {
  const p = `%${term}%`;
  const hosts = (await run(db('profiles').select('id').eq('is_host', true).eq('is_banned', false)
    .or(`name.ilike.${p},username.ilike.${p}`).limit(20))) || [];
  const match = [`title.ilike.${p}`, `body.ilike.${p}`];
  if (hosts.length) match.push(`author_id.in.(${hosts.map((h) => h.id).join(',')})`);
  const q = keyset(db('community_posts').select('*').eq('status', 'visible').eq('audience', 'public').or(match.join(',')), cur, 'lt');
  return (await run(q.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit))) || [];
}

// Currently pinned posts, cached 60s (a pin expiring mid-window is fine for a minute).
// Release notes that wait, hidden, for their ship, oldest first. One a moderator hid is theirs to decide.
const listHeldNotes = async (authorId, marker) => (await run(db('community_posts')
  .select('id, title, body, created_at').eq('author_id', authorId).eq('status', 'hidden').eq('admin_note', marker)
  .is('moderated_by', null).order('created_at', { ascending: true }).limit(200))) || [];

async function listPinned(limit = 5) {
  if (fresh(cache.pinned)) return cache.pinned.v;
  const nowIso = new Date().toISOString();
  const v = (await run(db('community_posts').select('*').eq('status', 'visible').eq('is_pinned', true)
    .or(`pinned_until.is.null,pinned_until.gt.${nowIso}`)
    .order('created_at', { ascending: false }).limit(limit))) || [];
  cache.pinned = { at: Date.now(), v };
  return v;
}

const getPostBySlug = (slug) => run(db('community_posts').select('*').eq('slug', slug).maybeSingle());

// One author's visible posts / comments, newest first (public-profile Feed).
// Keyset-paged on created_at like the main feed; visibility (author ban) is
// applied by the caller via filterVisible, so we over-fetch at the controller.
async function listAuthorPosts({ authorId, cur, limit }) {
  // A profile's feed = their own posts PLUS posts where they're a credited
  // collaborator. Fetch the collaborated post ids first (schema-fallback: author-only
  // before v3.226), then widen the selection.
  let collabPostIds = [];
  try {
    const rows = await run(db('community_post_collaborators').select('post_id').eq('profile_id', authorId));
    collabPostIds = (rows || []).map((r) => r.post_id);
  } catch (e) { if (e.code !== 'COMMUNITY_UNAVAILABLE') throw e; }
  const base = db('community_posts').select('*').eq('status', 'visible');
  const scoped = collabPostIds.length
    ? base.or(`author_id.eq.${authorId},id.in.(${collabPostIds.join(',')})`)
    : base.eq('author_id', authorId);
  const q = keyset(scoped, cur, 'lt');
  return (await run(q.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit))) || [];
}
async function listAuthorComments({ authorId, cur, limit }) {
  const q = keyset(db('community_comments').select('*').eq('status', 'visible').eq('author_id', authorId), cur, 'lt');
  return (await run(q.order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit))) || [];
}

// Minimal parent-post context (slug/kind/title/status) for a set of comment
// post_ids, so the Feed can link "replied on <title>". Never leaks body.
async function postContexts(postIds) {
  const ids = uniq(postIds);
  if (!ids.length) return new Map();
  const rows = (await run(db('community_posts').select('id, slug, kind, title, status, author_id, audience, audience_tier_id').in('id', ids))) || [];
  return new Map(rows.map((r) => [r.id, r]));
}

// Oldest first; tombstones (deleted/removed) are returned, visibility is applied by the caller.
async function listCommentRows(postId, cur, limit) {
  const q = keyset(db('community_comments').select('*').eq('post_id', postId), cur, 'gt');
  return (await run(q.order('created_at', { ascending: true }).order('id', { ascending: true }).limit(limit))) || [];
}

// The last few visible comments before a moment, oldest first: what was being said when
// someone tagged Tithi.
async function listCommentsBefore(postId, createdAt, limit = 6) {
  const rows = await run(db('community_comments').select('author_id, body')
    .eq('post_id', postId).eq('status', 'visible').lt('created_at', createdAt)
    .order('created_at', { ascending: false }).limit(limit));
  return (rows || []).reverse();
}

// Recent top-level comments (parent_id null), newest first — the Phase 2 comment-sweep's
// candidate questions. We trust the comment's own 'visible' status; parent-post visibility
// is left to the caller. ponytail: a visible comment under a removed post is rare.
async function listRecentTopLevelComments({ limit = 20 } = {}) {
  const rows = await run(db('community_comments')
    .select('id, post_id, author_id, body, status, parent_id, created_at')
    .is('parent_id', null).eq('status', 'visible')
    .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit));
  return rows || [];
}

// One profiles + one members query per page. Never selects phone/email.
// `dualIds` = host authors who have ALSO booked as a guest (bookings.guest_id),
// so the card can mark them 'host_guest'. One extra `.in()` on the host subset.
async function loadAuthors(ids) {
  const list = uniq(ids);
  if (!list.length) return { profiles: new Map(), members: new Map(), dualIds: new Set() };
  const [p, m] = await Promise.all([
    run(db('profiles').select('id, name, first_name, username, profile_image, profession, is_host, is_banned, theme_color').in('id', list)),
    run(db('community_members').select('user_id, badge').in('user_id', list)),
  ]);
  const closed = await closedHosts();
  const hostIds = (p || []).filter((r) => r.is_host).map((r) => r.id);
  const dualRows = hostIds.length
    ? await run(db('bookings').select('guest_id').in('guest_id', hostIds))
    : [];
  return {
    profiles: new Map((p || []).map((r) => [r.id, closed.ids.has(r.id) ? { ...r, page_closed: true } : r])),
    members: new Map((m || []).map((r) => [r.user_id, r])),
    dualIds: new Set((dualRows || []).map((r) => r.guest_id)),
  };
}

// Up to 2 per post, enforced in the controller. Position preserves the order the
// author picked them. No-op on empty.
async function insertCollaborators(postId, profileIds) {
  const ids = (profileIds || []).filter(Boolean);
  if (!ids.length) return;
  await run(db('community_post_collaborators')
    .insert(ids.map((profile_id, position) => ({ post_id: postId, profile_id, position }))));
}

// post_id -> ordered collaborator chips ({id, display_name, avatar_url, profile_url, is_verified}).
// Sorted by position in JS so the order holds regardless of DB ordering. Schema
// fallback: an empty map before v3.226 is applied (feature degrades to none).
async function loadCollaboratorsByPost(postIds) {
  const map = new Map();
  if (!postIds.length) return map;
  let rows;
  try {
    rows = await run(db('community_post_collaborators')
      .select('post_id, position, profile:profiles(id, name, first_name, username, profile_image, is_verified)')
      .in('post_id', postIds));
  } catch (e) {
    if (e.code === 'COMMUNITY_UNAVAILABLE') return map;
    throw e;
  }
  const closed = await closedHosts();
  for (const r of [...(rows || [])].sort((a, b) => (a.position || 0) - (b.position || 0))) {
    const p = r.profile || {};
    if (!map.has(r.post_id)) map.set(r.post_id, []);
    map.get(r.post_id).push({
      id: p.id,
      display_name: p.name || p.first_name || 'Member',
      avatar_url: p.profile_image || null,
      profile_url: p.username && !closed.ids.has(p.id) ? `/${p.username}` : null,
      is_verified: p.is_verified === true,
    });
  }
  return map;
}

async function loadMediaByPost(postIds) {
  const map = new Map();
  if (!postIds.length) return map;
  for (const m of (await run(db('community_media').select('*').in('post_id', postIds).order('position'))) || []) {
    if (!map.has(m.post_id)) map.set(m.post_id, []);
    map.get(m.post_id).push(m);
  }
  return map;
}

// Exactly one query per call; anonymous viewers never reach the table.
async function likedIds(userId, targetType, ids) {
  if (!userId || !ids.length) return new Set();
  const rows = await run(db('community_reactions').select('target_id')
    .eq('user_id', userId).eq('target_type', targetType).in('target_id', ids));
  return new Set((rows || []).map((r) => r.target_id));
}

// Polls (community_polls + community_poll_options + community_poll_votes).
async function insertPoll(postId, options, closesAt) {
  await run(db('community_polls').insert({ post_id: postId, closes_at: closesAt }));
  const rows = options.map((label, i) => ({ post_id: postId, label, position: i }));
  return (await run(db('community_poll_options').insert(rows).select('*'))) || [];
}

async function loadPollsByPost(postIds, viewerId) {
  const map = new Map();
  if (!postIds.length) return map;
  const polls = (await run(db('community_polls').select('post_id, closes_at, total_votes').in('post_id', postIds))) || [];
  if (!polls.length) return map;
  const pollPostIds = polls.map((p) => p.post_id);
  const [opts, votes] = await Promise.all([
    run(db('community_poll_options').select('id, post_id, label, position, vote_count').in('post_id', pollPostIds).order('position')),
    viewerId
      ? run(db('community_poll_votes').select('post_id, option_id').eq('user_id', viewerId).in('post_id', pollPostIds))
      : Promise.resolve([]),
  ]);
  const optsByPost = new Map();
  for (const o of opts || []) {
    if (!optsByPost.has(o.post_id)) optsByPost.set(o.post_id, []);
    optsByPost.get(o.post_id).push({ id: o.id, label: o.label, vote_count: o.vote_count || 0 });
  }
  const voteByPost = new Map((votes || []).map((v) => [v.post_id, v.option_id]));
  for (const p of polls) {
    map.set(p.post_id, {
      closes_at: p.closes_at,
      total_votes: p.total_votes || 0,
      viewer_option_id: voteByPost.get(p.post_id) || null,
      options: optsByPost.get(p.post_id) || [],
    });
  }
  return map;
}

async function votePoll(postId, optionId, userId) {
  try {
    await run(db('community_poll_votes').insert({ post_id: postId, option_id: optionId, user_id: userId }));
  } catch (e) {
    if (e.code !== '23505') throw e; // already voted on this poll — idempotent read back
  }
  const map = await loadPollsByPost([postId], userId);
  return map.get(postId) || null;
}

// Service + Slot Drop embeds (community_post_embeds).
// services stores these as thumbnail_url / type; aliased to the names the embed card uses.
const SERVICE_EMBED_COLS = 'id, title, description, duration, price, image_url:thumbnail_url, service_type:type, host_id, slug';
// Book now / slot tiles open the booking page directly (slot pre-picked via ?slot=);
// a service without a slug falls back to the host profile.
const serviceBookingUrl = (username, svc) => {
  if (!username) return null;
  return svc?.slug ? `/${username}/booking/${svc.slug}` : `/${username}`;
};
const getOwnedService = (hostId, serviceId) => run(db('services')
  .select(SERVICE_EMBED_COLS)
  .eq('id', serviceId).eq('host_id', hostId).maybeSingle());

const insertEmbeds = async (rows) => (rows.length
  ? ((await run(db('community_post_embeds').insert(rows).select('*'))) || [])
  : []);

async function loadEmbedsByPost(postIds, profilesById) {
  const services = new Map();
  const slotDrops = new Map();
  if (!postIds.length) return { services, slotDrops };
  // Embeds are an add-on: a missing table (its migration not applied yet) must not take the
  // whole feed / thread / crawler page down with it (prod 2026-12-10: feed empty, bots 404).
  let embeds;
  try {
    embeds = (await run(db('community_post_embeds')
      .select('post_id, kind, position, service_id, slot_start')
      .in('post_id', postIds).order('position'))) || [];
  } catch (e) {
    if (e.code !== 'COMMUNITY_UNAVAILABLE') throw e;
    return { services, slotDrops };
  }
  if (!embeds.length) return { services, slotDrops };

  const svcIds = uniq(embeds.map((e) => e.service_id));
  const svcRows = svcIds.length
    ? ((await run(db('services').select(SERVICE_EMBED_COLS).in('id', svcIds))) || [])
    : [];
  const svcById = new Map(svcRows.map((s) => [s.id, s]));

  // Live booked check for slot_drop embeds: mark any slot booked if an active booking
  // exists at that (host_id, scheduled_at) or if the slot time has already passed.
  const slotEmbeds = embeds.filter((e) => e.kind === 'slot' && e.slot_start);
  const bookedKeys = new Set();
  if (slotEmbeds.length) {
    const slotHostIds = uniq(slotEmbeds.map((e) => svcById.get(e.service_id)?.host_id));
    const slotTimes = uniq(slotEmbeds.map((e) => new Date(e.slot_start).toISOString()));
    if (slotHostIds.length && slotTimes.length) {
      const bRows = (await run(db('bookings')
        .select('host_id, scheduled_at, status')
        .in('host_id', slotHostIds)
        .in('scheduled_at', slotTimes)
        .not('status', 'in', '(cancelled,rejected)'))) || [];
      for (const b of bRows) {
        if (b.host_id && b.scheduled_at) {
          bookedKeys.add(`${b.host_id}:${new Date(b.scheduled_at).toISOString()}`);
        }
      }
    }
  }

  // Serialize a service record with its host booking URL.
  const shapeSvc = (s) => {
    if (!s) return null;
    const host = profilesById?.get(s.host_id);
    const bookingUrl = host?.page_closed ? null : serviceBookingUrl(host?.username, s);
    return {
      id: s.id,
      title: s.title,
      description: s.description || null,
      duration: s.duration || null,
      price: s.price ?? 0,
      image_url: s.image_url || null,
      service_type: s.service_type || null,
      booking_url: bookingUrl,
      theme_color: host?.theme_color || null,
    };
  };

  const nowMs = Date.now();
  for (const e of embeds) {
    if (e.kind === 'service' && !services.has(e.post_id)) {
      const shaped = shapeSvc(svcById.get(e.service_id));
      if (shaped) services.set(e.post_id, shaped);
    } else if (e.kind === 'slot' && e.slot_start) {
      const svc = svcById.get(e.service_id);
      if (!slotDrops.has(e.post_id)) {
        slotDrops.set(e.post_id, { service: shapeSvc(svc), slots: [] });
      }
      const iso = new Date(e.slot_start).toISOString();
      const isBooked = !!profilesById?.get(svc?.host_id)?.page_closed || new Date(iso).getTime() <= nowMs || (svc?.host_id ? bookedKeys.has(`${svc.host_id}:${iso}`) : false);
      slotDrops.get(e.post_id).slots.push({ start: e.slot_start, booked: isBooked });
    }
  }
  return { services, slotDrops };
}

// Batch-hydrate rows -> serialized items: one query each for authors, members, media, likes (+ cached spaces).
async function hydrateItems(rows, viewerId) {
  const ids = rows.map((r) => r.id);
  const [{ profiles, members, dualIds }, spaces, media, collabs, liked, saved, polls] = await Promise.all([
    loadAuthors(rows.map((r) => r.author_id)), listSpaces(), loadMediaByPost(ids),
    loadCollaboratorsByPost(ids), likedIds(viewerId, 'post', ids), savedIds(viewerId, ids),
    loadPollsByPost(ids, viewerId),
  ]);
  const { services, slotDrops } = await loadEmbedsByPost(ids, profiles);
  const spaceById = new Map(spaces.map((s) => [s.id, s]));
  const items = rows.map((r) => serializeItem(r, {
    author: profiles.get(r.author_id) || null,
    member: members.get(r.author_id) || null,
    space: spaceById.get(r.space_id) || null,
    media: media.get(r.id) || [],
    collaborators: collabs.get(r.id) || [],
    poll: polls.get(r.id) || null,
    service: services.get(r.id) || null,
    slot_drop: slotDrops.get(r.id) || null,
    viewer: { liked: liked.has(r.id), saved: saved.has(r.id) },
    dual: dualIds.has(r.author_id),
  }));
  return signItems(await gateItems(items, viewerId));
}

// What each gated post asks for and what this viewer holds, per host. One read for a whole page.
// `refs` = [{ audience, audience_tier_id, authorId }]. Throws on a failed read: callers lock.
async function loadGate(refs, viewerId) {
  const tierIds = uniq(refs.map((r) => r.audience_tier_id));
  const hostIds = uniq(refs.map((r) => r.authorId));
  const tierRows = tierIds.length
    ? (await run(db('community_membership_tiers').select('id, name, type, price_inr').in('id', tierIds))) || []
    : [];
  const tierById = Object.fromEntries(tierRows.map((t) => [t.id, t]));
  const rankByHost = {};
  if (viewerId && hostIds.length) {
    const subs = (await run(db('community_membership_subscriptions')
      .select('host_id, current_period_end, cancel_at_period_end, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(type, price_inr)')
      .eq('member_id', viewerId).in('host_id', hostIds).in('status', ['active', 'past_due']))) || [];
    for (const s of subs) {
      if (!hasAccessNow(s)) continue; // the paid period (and any grace) is over
      const r = tierRank(s.tier);
      if (r > (rankByHost[s.host_id] || 0)) rankByHost[s.host_id] = r;
    }
  }
  return { tierById, opens: (ref) => (rankByHost[ref.authorId] || 0) >= requiredRank(ref, tierById) };
}
const isGated = (row) => !!row.audience && row.audience !== 'public';

// Ids of the posts this viewer may open: public, their own, or covered by their membership.
// THE check for anything that touches a post without hydrating it (reply, like, save, vote,
// profile activity, crawler replies, mentions). `rows` = raw community_posts rows. Fails closed.
async function unlockedPostIds(rows, viewerId) {
  const own = (r) => !!viewerId && r.author_id === viewerId;
  const open = new Set(rows.filter((r) => !isGated(r) || own(r)).map((r) => r.id));
  const rest = rows.filter((r) => !open.has(r.id));
  if (!rest.length || !viewerId) return open;
  const ref = (r) => ({ audience: r.audience, audience_tier_id: r.audience_tier_id, authorId: r.author_id });
  try {
    const gate = await loadGate(rest.map(ref), viewerId);
    rest.forEach((r) => { if (gate.opens(ref(r))) open.add(r.id); });
  } catch (e) { console.error('[community] entitlement read failed:', e.message); }
  return open;
}

// Current members per host, for the locked card. One read for a whole page. Display only: it never
// decides access, and a failed read gives no number.
// ponytail: counts rows, so past the API's 1000-row limit it shows no number rather than a wrong
// one. Move to a grouped count in SQL when a page of hosts gets near that.
const MEMBER_ROWS_MAX = 1000;
async function memberCounts(hostIds) {
  try {
    const rows = (await run(db('community_membership_subscriptions')
      .select('host_id, current_period_end, cancel_at_period_end')
      .in('host_id', hostIds).in('status', ['active', 'past_due']))) || [];
    if (rows.length >= MEMBER_ROWS_MAX) return {};
    const counts = Object.fromEntries(hostIds.map((id) => [id, 0]));
    rows.filter((r) => hasAccessNow(r)).forEach((r) => { counts[r.host_id] += 1; });
    return counts;
  } catch (e) { console.error('[community] member count read failed:', e.message); return {}; }
}

// Tiers someone can join right now, for the locked card: what joinFree and loadJoinablePaidTier
// (membershipController) would accept. Display only: it never decides access. A failed read gives
// none, so the card shows no price rather than one checkout would refuse.
async function openTierIds(tierIds) {
  if (!tierIds.length) return new Set();
  try {
    // '*': benefits (v3.273) may not be there yet.
    const rows = (await run(db('community_membership_tiers')
      .select('*, program:community_membership_programs!inner(host_id, status)').in('id', tierIds))) || [];
    const closed = await closedHosts();
    const live = rows.filter((t) => t.status === 'live' && t.program?.status === 'live' && !closed.ids.has(t.program.host_id));
    const sellers = await readySellers(live.filter((t) => t.type === 'paid').map((t) => t.program.host_id));
    return new Set(live.filter((t) => !openingSoon(t, sellers.has(t.program.host_id))).map((t) => t.id));
  } catch (e) { console.error('[community] open tier read failed:', e.message); return new Set(); }
}

// Membership gate (M4): turn every post the viewer isn't entitled to into a locked
// teaser BEFORE it leaves the server. Runs on any hydrated list (feed/space/detail).
// Fail CLOSED — on any error, gated posts are withheld, never leaked (brief §4/§10).
async function gateItems(items, viewerId) {
  const ref = (it) => ({ audience: it.audience, audience_tier_id: it.audience_tier_id, authorId: it.author?.id });
  const locked = (it) => isGated(it) && !(viewerId && it.author?.id === viewerId); // the author always sees their own
  const gated = items.filter(locked);
  if (!gated.length) return items;
  const [gate, counts, openTiers] = await Promise.all([
    loadGate(gated.map(ref), viewerId).catch(() => ({ tierById: {}, opens: () => false })),
    memberCounts(uniq(gated.map((it) => it.author?.id))),
    openTierIds(uniq(gated.map((it) => it.audience_tier_id))),
  ]);
  return items.map((it) => (locked(it) && !gate.opens(ref(it))
    ? postToTeaser(it, {
      requiredTier: gate.tierById[it.audience_tier_id] || null, teaserLine: it.teaser_line,
      memberCount: counts[it.author?.id] ?? null, tierOpen: openTiers.has(it.audience_tier_id),
    })
    : it));
}

async function hydrateComments(rows, viewerId) {
  const [{ profiles, members, dualIds }, liked] = await Promise.all([
    loadAuthors(rows.map((r) => r.author_id)), likedIds(viewerId, 'comment', rows.map((r) => r.id)),
  ]);
  return rows.map((r) => serializeComment(r, {
    author: profiles.get(r.author_id) || null, member: members.get(r.author_id) || null,
    viewer: { liked: liked.has(r.id) }, dual: dualIds.has(r.author_id),
  }));
}

// Sitemap rows (spec §15): indexable visible items. Banned authors are filtered by the caller
// (a ban doesn't recompute is_indexable). ponytail: one query, capped by PostgREST max-rows;
// page with .range() once the community outgrows a single sitemap fetch.
const listIndexableRows = async () => (await run(db('community_posts')
  .select('kind, slug, author_id, space_id, last_activity_at').eq('status', 'visible').eq('is_indexable', true).eq('audience', 'public')
  .order('last_activity_at', { ascending: false }))) || [];

// Topic tags with their use_count, most-used first. Soft-fails to [] if the
// hashtag tables aren't present yet (community gate off / pre-migration).
const listTags = async () => (await run(db('community_hashtags')
  .select('tag, use_count').order('use_count', { ascending: false }))) || [];

// Visible threads carrying a tag, newest-activity first. Keyset-paged like the
// space feed. Two-step (links -> posts) to keep the query in the codebase's
// explicit style; each tag holds a small set, so .in() stays cheap.
async function listTagRows({ cur, limit, tag, sortCol = 'last_activity_at' }) {
  const links = (await run(db('community_post_hashtags').select('post_id').eq('tag', tag))) || [];
  const ids = links.map((r) => r.post_id);
  if (!ids.length) return [];
  let q = db('community_posts').select('*').eq('status', 'visible').eq('kind', 'thread').in('id', ids);
  q = keyset(q, cur, 'lt', sortCol);
  return (await run(q.order(sortCol, { ascending: false }).order('id', { ascending: false }).limit(limit))) || [];
}

module.exports = {
  hydrateItems, hydrateComments, gateItems, unlockedPostIds, listIndexableRows, listTags, listTagRows,
  listSpaces, bannedAuthorIds, listFeedRows, listHeldNotes, searchTerm, searchPostRows, listPinned, getPostBySlug, listCommentRows,
  listAuthorPosts, listAuthorComments, postContexts,
  countVisiblePosts, countVisibleComments, listRecentComments, postAuthors, listOwnPosts, countShipPosts,
  loadAuthors, loadMediaByPost, likedIds, resetReadCaches,
  linksAllowed, getProfile, getMember, acceptTerms, updateMemberPrefs, getSpaceByKey, getSpaceById, getOwnedLiveTier,
  insertPost, getPost, updatePost, insertMedia, listMedia, insertCollaborators, loadCollaboratorsByPost, mentionableByIds, resolveUsernames, insertMentions, listMentions, searchMentionable, hostCard,
  insertPoll, loadPollsByPost, votePoll, getOwnedService, insertEmbeds, loadEmbedsByPost, serviceBookingUrl,
  getComment, insertComment, countCommentsByAuthorOnPost, countReplies, countRepliesByAuthor,
  listRecentTopLevelComments, listCommentsBefore, updateComment, addReaction, removeReaction,
  addSave, removeSave, savedIds, addBlock, removeBlock,
  insertReport, countOpenReports, viewContext, refreshIndexable, run, runCount,
};
