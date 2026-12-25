'use strict';
// /api/community write handlers (spec §6 spaces, §7 content model, §10 writing rules).
// Route chain: protect, communityGate, requireWrites, requireTerms (sets req.communityMember), limiter.
// Errors are {code, message}; a missing community table -> 503 COMMUNITY_UNAVAILABLE.

const store = require('../services/community/store');
const notify = require('../services/community/notify');
const tithi = require('../services/community/tithi');
const teamProfile = require('../services/community/teamProfile');
const { validateDraft, validateComment, checkSafety, makeSlug, extractMentions } = require('../services/community/text');
const { serializeItem, serializeComment } = require('../services/community/serialize');
const { canView, filterVisible, filterVisibleComments } = require('../services/community/visibility');
const { encodeCursor, decodeCursor } = require('../services/community/cursor');
const { setPublicCache } = require('../utils/httpCache');
const { CURRENT_TERMS_VERSION } = require('../middleware/communityGate');
const { bustSitemapCache } = require('../utils/sitemapCache');
const { adminAlert } = require('../utils/adminAlert');
const { isFeatureEnabled } = require('../services/featureFlags');
const membershipNotify = require('../services/community/membershipNotify');
const privateMedia = require('../services/community/privateMedia');

const PHASE1_FORMATS = ['text', 'question', 'announcement', 'poll', 'service', 'slot_drop'];
const POLL_DURATIONS_H = new Set([24, 72, 168]);
const CARD_THEMES = new Set(['blush', 'maroon', 'cream', 'ink']);
// Spec §6/§13: the `official` space policy and announcements are for badge 'official' only.
// Staff keep early access and moderation (communityGate), not announcement rights.
const isOfficial = (member) => member?.badge === 'official';
const EDITABLE = ['visible', 'hidden'];
const REPORT_REASONS = ['spam', 'harassment', 'hate', 'sexual', 'violence', 'off_platform', 'defamation', 'illegal', 'other'];
const AUTO_HIDE_AT = 3; // distinct open reports before a visible target is hidden for review
const MAX_MEDIA = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES = {
  INVALID_KIND: 'Choose a post or a thread.',
  FORMAT_NOT_AVAILABLE: "That kind of post isn't available yet.",
  FORMAT_NOT_ALLOWED: 'Only official accounts can post announcements.',
  SPACE_REQUIRED: 'Pick a space for your thread.',
  SPACE_NOT_FOUND: "That space doesn't exist.",
  SPACE_NOT_ALLOWED: "You can't start a thread in this space.",
  REPLY_NOT_ALLOWED: 'Only hosts can reply in this space.',
  MEDIA_NOT_ALLOWED: 'Add up to 10 photos uploaded from Meeticulous.',
  NOT_FOUND: 'Not found.',
  FORBIDDEN: 'You can only change your own content.',
  NOT_EDITABLE: "This can't be changed any more.",
  NOT_A_QUESTION: 'Only questions can have an accepted answer.',
  INVALID_COMMENT: 'Pick a visible reply on this question.',
  INVALID_PARENT: "That reply isn't part of this conversation.",
  INVALID_TARGET: 'Invalid target.',
  INVALID_MONTH: 'Choose a month, like 2026-12.',
  INVALID_REASON: 'Choose a reason for the report.',
  INVALID_DETAILS: 'Report details can be at most 1000 characters.',
  CANNOT_REPORT_SELF: "You can't report yourself.",
  MEMBERS_ONLY: 'This is a members-only post. Join to take part.',
  PRIVATE_MEDIA_UNAVAILABLE: 'Photos on members-only posts are not available right now. Post without photos, or try again later.',
  COMMUNITY_BANNED: 'You are banned from the community.',
  COMMUNITY_UNAVAILABLE: 'The community is not available right now.',
  SERVER_ERROR: 'Something went wrong. Please try again.',
};
const fail = (res, status, code, message) => res.status(status).json({ code, message: message || MESSAGES[code] || code });

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e.code === 'COMMUNITY_UNAVAILABLE') return fail(res, 503, 'COMMUNITY_UNAVAILABLE');
    console.error('[community]', e.message);
    return fail(res, 500, 'SERVER_ERROR');
  }
};

// Fire-and-forget: a notify failure must never fail the write.
const bg = (fn) => Promise.resolve().then(fn).catch((e) => console.error('[community] notify', e.message));
// Indexability is best-effort after the write landed; the column defaults to false (safe).
const safeRefresh = (postId) => store.refreshIndexable(postId).catch((e) => {
  console.error('[community] refreshIndexable', e.message);
  return false;
});
const now = () => new Date().toISOString();
const isBanned = (m) => !!m?.banned_until && new Date(m.banned_until).getTime() > Date.now();

// Load a row by :id and require the caller to be its author. Responds and returns null on failure.
async function loadOwned(res, load, id, uid) {
  const row = UUID.test(String(id)) ? await load(id) : null;
  if (!row) { fail(res, 404, 'NOT_FOUND'); return null; }
  if (row.author_id !== uid) { fail(res, 403, 'FORBIDDEN'); return null; }
  return row;
}

// Reading a post is gated in store.hydrateItems; anything that acts on a raw row asks here.
const mayOpen = async (item, uid) => (await store.unlockedPostIds([item], uid)).has(item.id);

function mayPost(space, profile, member) {
  if (space.post_policy === 'official') return isOfficial(member);
  if (space.post_policy === 'hosts') return !!profile?.is_host;
  return true;
}

const dim = (v) => (Number.isInteger(v) && v > 0 && v <= 20000 ? v : null);
// Only our own community upload folder; null = reject.
function parseMedia(media) {
  if (media == null || (Array.isArray(media) && !media.length)) return [];
  if (!Array.isArray(media) || media.length > MAX_MEDIA || !process.env.SUPABASE_URL) return null;
  const prefix = `${process.env.SUPABASE_URL}/storage/v1/object/public/images/community/`;
  const rows = [];
  for (const m of media) {
    const url = typeof m?.url === 'string' ? m.url : '';
    if (!url.startsWith(prefix) || url.includes('..')) return null;
    const alt = typeof m.alt === 'string' && m.alt.trim() ? m.alt.trim().slice(0, 300) : null;
    rows.push({ url, width: dim(m.width), height: dim(m.height), alt });
  }
  return rows;
}

// → true when Tithi was tagged.
async function recordMentions({ item, comment, text, actorId }) {
  const usernames = extractMentions(text);
  if (!usernames.length) return false;
  try {
    // ponytail: exact-case username match; usernames are stored lowercase.
    const users = (await store.resolveUsernames(usernames)).filter((u) => u.id !== actorId);
    if (!users.length) return false;
    // @tithi anywhere (post, comment, reply at any depth) -> she answers or hands to the team.
    const tagged = users.some((u) => u.id === tithi._tithiUserId());
    if (tagged) bg(() => tithi.replyToMention({ item, comment }));
    const target = comment ? { comment_id: comment.id } : { post_id: item.id };
    await store.insertMentions(users.map((u) => ({ ...target, mentioned_user_id: u.id })));
    bg(() => notify.onMentions({ item, comment, usernames: users.map((u) => u.username), actorId }));
    return tagged;
  } catch (e) {
    console.error('[community] mentions', e.message); // the item itself is saved; mentions are extra
    return false;
  }
}

// POST /terms — accept the current guidelines (no requireTerms on this route).
const acceptTerms = handle(async (req, res) => {
  const uid = req.user.id;
  const existing = req.communityMember !== undefined ? req.communityMember : await store.getMember(uid);
  if (isBanned(existing)) return fail(res, 403, 'COMMUNITY_BANNED');
  const member = await store.acceptTerms(uid, CURRENT_TERMS_VERSION);
  req.communityMember = member;

  // Fire welcome on the FIRST acceptance only (any later terms-version bump
  // is an upsert that keeps the row but is not a re-join). isFirstAcceptance
  // = no prior row existed OR the prior row had no terms_accepted_at.
  const isFirstAcceptance = !existing || !existing.terms_accepted_at;
  if (isFirstAcceptance) {
    const profile = await store.getProfile(uid).catch(() => null);
    if (profile) require('../services/community/onboardingSequence')
      .sendWelcome(profile, { isFirstAcceptance: true }).catch(() => null);
  }

  return res.json({ member });
});

// POST /items
const createItem = handle(async (req, res) => {
  const uid = req.user.id;
  const { kind, format = 'text', title, body, space_key: spaceKey, media } = req.body || {};
  if (!['post', 'thread'].includes(kind)) return fail(res, 400, 'INVALID_KIND');
  if (!PHASE1_FORMATS.includes(format)) return fail(res, 400, 'FORMAT_NOT_AVAILABLE');
  const member = req.communityMember || null;
  if (format === 'announcement' && !isOfficial(member)) return fail(res, 403, 'FORMAT_NOT_ALLOWED');
  let mediaRows = parseMedia(media);
  if (!mediaRows) return fail(res, 400, 'MEDIA_NOT_ALLOWED');

  const profile = await store.getProfile(uid);
  const linksAllowed = await store.linksAllowed(profile, member);
  const draft = validateDraft({ kind, format, title, body }, { linksAllowed });
  if (!draft.ok) return fail(res, 400, draft.code, draft.message);
  const altIssue = checkSafety(mediaRows.map((m) => m.alt || '').join('\n'), { linksAllowed });
  if (altIssue) return fail(res, 400, altIssue.code, altIssue.message);
  if (kind === 'thread' && !spaceKey) return fail(res, 400, 'SPACE_REQUIRED');

  let space = null;
  if (spaceKey) {
    space = await store.getSpaceByKey(String(spaceKey));
    if (!space) return fail(res, 400, 'SPACE_NOT_FOUND');
    if (!mayPost(space, profile, member)) return fail(res, 403, 'SPACE_NOT_ALLOWED');
  }

  // Membership audience gate (M3). Honored only while community_memberships is on;
  // otherwise every post is public. 'tier' must name one of the author's OWN live tiers.
  let audience = 'public', audienceTierId = null, teaserLine = null;
  if (await isFeatureEnabled('community_memberships')) {
    const reqAud = String((req.body && req.body.audience) || 'public');
    if (!['public', 'free_subscribers', 'tier'].includes(reqAud)) return fail(res, 400, 'INVALID_AUDIENCE', 'Invalid audience');
    if (reqAud === 'tier') {
      const tier = await store.getOwnedLiveTier(uid, req.body.audience_tier_id);
      if (!tier) return fail(res, 400, 'TIER_NOT_ALLOWED', 'Pick one of your own published tiers');
      audience = 'tier'; audienceTierId = tier.id;
    } else {
      audience = reqAud;
    }
    if (audience !== 'public' && req.body.teaser_line) teaserLine = String(req.body.teaser_line).slice(0, 200);
  }

  // Collaborators (community_collaborators): up to 2 credited co-authors, instant
  // credit (no accept step). Validated BEFORE the post is written so a bad request
  // leaves no orphan row. `collaborators` carries is_host so the notify lands in the
  // right bell.
  let collaborators = [];
  if (await isFeatureEnabled('community_collaborators')) {
    const raw = Array.isArray(req.body?.collaborator_ids) ? req.body.collaborator_ids : [];
    const self = String(uid).toLowerCase();
    // Lowercase so dedupe + self-exclusion match the case-insensitive uuid lookup
    // (a client can't self-credit by sending its own id uppercased).
    const ids = [...new Set(raw.map((x) => String(x).toLowerCase()).filter(Boolean))].filter((id) => id !== self);
    if (ids.length > 2) return fail(res, 400, 'COLLAB_LIMIT', 'You can add up to 2 collaborators.');
    if (ids.length) {
      const valid = await store.mentionableByIds(ids);
      if (valid.length !== ids.length) return fail(res, 400, 'COLLAB_INVALID', 'Pick community members as collaborators.');
      // Keep the author's pick order (mentionableByIds returns DB order) so stored
      // position — and the "with A & B" display — follows what they chose.
      const byId = new Map(valid.map((c) => [c.id, c]));
      collaborators = ids.map((id) => byId.get(id)).filter(Boolean);
    }
  }

  // Validate Poll / Service / Slot Drop payloads BEFORE writing the post row.
  let pollSpec = null;
  let ownedService = null;
  let slotStarts = [];
  if (format === 'poll') {
    const rawOpts = Array.isArray(req.body?.poll?.options) ? req.body.poll.options : [];
    const cleanOpts = rawOpts.map((s) => String(s || '').trim()).filter(Boolean);
    if (cleanOpts.length < 2 || cleanOpts.length > 4) {
      return fail(res, 400, 'INVALID_POLL', 'Add between 2 and 4 poll options.');
    }
    if (cleanOpts.some((s) => s.length > 80)) {
      return fail(res, 400, 'INVALID_POLL', 'Poll options can be up to 80 characters.');
    }
    const durH = Number(req.body?.poll?.duration_hours) || 24;
    const hours = POLL_DURATIONS_H.has(durH) ? durH : 24;
    pollSpec = { options: cleanOpts, closesAt: new Date(Date.now() + hours * 3600 * 1000).toISOString() };
  }
  if (format === 'service' || format === 'slot_drop') {
    if (!profile?.is_host) return fail(res, 403, 'HOSTS_ONLY', 'Only hosts can attach services or slot drops.');
    const svcId = String(req.body?.service_id || '').trim();
    if (!UUID.test(svcId)) return fail(res, 400, 'SERVICE_REQUIRED', 'Pick one of your services.');
    ownedService = await store.getOwnedService(uid, svcId);
    if (!ownedService) return fail(res, 400, 'SERVICE_NOT_FOUND', 'Pick one of your own services.');
    if (format === 'slot_drop') {
      const rawSlots = Array.isArray(req.body?.slots) ? req.body.slots : [];
      const parsed = rawSlots
        .map((x) => (typeof x === 'string' ? x : x?.start))
        .map((iso) => new Date(iso))
        .filter((d) => !Number.isNaN(d.getTime()))
        .map((d) => d.toISOString());
      slotStarts = [...new Set(parsed)].slice(0, 6);
      if (!slotStarts.length) return fail(res, 400, 'SLOTS_REQUIRED', 'Add at least 1 open time slot.');
    }
  }

  const rawTheme = String(req.body?.card_theme || '').trim();
  const cardTheme = (
    CARD_THEMES.has(rawTheme)
    && kind === 'post'
    && (format === 'text' || format === 'question')
    && mediaRows.length === 0
    && draft.body.length <= 140
  ) ? rawTheme : null;

  const postRow = {
    kind, format, author_id: uid, space_id: space?.id || null, title: draft.title, body: draft.body,
    audience, audience_tier_id: audienceTierId, teaser_line: teaserLine,
    ...(cardTheme ? { card_theme: cardTheme } : {}),
    // Shadow-ban competitor links: author still sees their post, never shown on public feed or indexed.
    ...(draft.shadowBanned ? { status: 'hidden', is_indexable: false } : {}),
  };
  // Members-only photos leave the public bucket. Before the post exists: if this fails there is
  // no post, rather than a gated post with public photos.
  const publicMedia = audience !== 'public' ? mediaRows : [];
  if (publicMedia.length) {
    try { mediaRows = await privateMedia.copyToPrivate(publicMedia, uid); } catch (e) {
      if (!['MEDIA_NOT_ALLOWED', 'PRIVATE_MEDIA_UNAVAILABLE'].includes(e.code)) throw e;
      return fail(res, e.code === 'MEDIA_NOT_ALLOWED' ? 400 : 503, e.code);
    }
  }
  let item;
  try {
    item = await store.insertPost(postRow, () => makeSlug(draft.title || draft.body));
  } catch (e) {
    // Graceful fallback if v3.235_community_card_theme.sql hasn't been applied yet.
    if (cardTheme && (e.code === '42703' || /card_theme/i.test(e.message || ''))) {
      const { card_theme: _drop, ...fallbackRow } = postRow;
      item = await store.insertPost(fallbackRow, () => makeSlug(draft.title || draft.body));
    } else {
      throw e;
    }
  }
  let savedMedia;
  try {
    savedMedia = await store.insertMedia(mediaRows.map((m, i) => ({ post_id: item.id, kind: 'image', ...m, position: i })));
  } catch (e) {
    // No half-posts: retire the row (never visible/indexable) before the 500.
    await store.updatePost(item.id, { status: 'deleted', deleted_at: now() }).catch(() => null);
    throw e;
  }
  if (publicMedia.length) await privateMedia.removePublic(publicMedia);
  // Credit collaborators + notify them. Same no-half-post guard as media.
  if (collaborators.length) {
    try {
      await store.insertCollaborators(item.id, collaborators.map((c) => c.id));
    } catch (e) {
      await store.updatePost(item.id, { status: 'deleted', deleted_at: now() }).catch(() => null);
      throw e;
    }
    notify.onCollaboratorsAdded({ item, collaboratorIds: collaborators.map((c) => c.id), actorId: uid });
  }

  let savedPoll = null;
  if (pollSpec) {
    try {
      const savedOpts = await store.insertPoll(item.id, pollSpec.options, pollSpec.closesAt);
      savedPoll = {
        closes_at: pollSpec.closesAt,
        total_votes: 0,
        viewer_option_id: null,
        options: savedOpts.map((o) => ({ id: o.id, label: o.label, vote_count: 0 })),
      };
    } catch (e) {
      await store.updatePost(item.id, { status: 'deleted', deleted_at: now() }).catch(() => null);
      throw e;
    }
  }

  let savedService = null;
  let savedSlotDrop = null;
  if (ownedService) {
    const embedRows = format === 'slot_drop'
      ? slotStarts.map((iso, i) => ({ post_id: item.id, kind: 'slot', position: i, service_id: ownedService.id, slot_start: iso }))
      : [{ post_id: item.id, kind: 'service', position: 0, service_id: ownedService.id }];
    try {
      await store.insertEmbeds(embedRows);
    } catch (e) {
      await store.updatePost(item.id, { status: 'deleted', deleted_at: now() }).catch(() => null);
      throw e;
    }
    const shapedSvc = {
      id: ownedService.id,
      title: ownedService.title,
      description: ownedService.description || null,
      duration: ownedService.duration || null,
      price: ownedService.price ?? 0,
      image_url: ownedService.image_url || null,
      service_type: ownedService.service_type || null,
      booking_url: store.serviceBookingUrl(profile?.username, ownedService),
    };
    if (format === 'slot_drop') savedSlotDrop = { service: shapedSvc, slots: slotStarts.map((start) => ({ start, booked: false })) };
    else savedService = shapedSvc;
  }

  if (!draft.shadowBanned) {
    await recordMentions({ item, comment: null, text: `${draft.title || ''}\n${draft.body}`, actorId: uid });
    item.is_indexable = await safeRefresh(item.id);
    bustSitemapCache();

    // New members-only post → notify entitled members (batched, fire-and-forget).
    if (audience !== 'public') membershipNotify.newPost(item);
  } else {
    item.is_indexable = false;
  }

  // Admin ping: a brand-new account's first post is the spam / sock-puppet canary.
  // member.post_count is the pre-insert value (counted from community_members),
  // so 0 here means this is their first. 24h is the "brand new" window.
  if ((member?.post_count || 0) === 0 && profile?.created_at) {
    const ageHours = (Date.now() - new Date(profile.created_at).getTime()) / 3600000;
    if (ageHours < 24) {
      adminAlert({
        subject: `[Review] First post from a new member (${ageHours.toFixed(1)}h old)`,
        lines: [
          `Member: ${profile.name || profile.username || profile.id}`,
          `Age: ${ageHours.toFixed(1)}h`,
          `Space: ${space?.name || '—'}`,
          `Preview: ${(draft.title || draft.body || '').slice(0, 200)}`,
          `Links allowed: ${linksAllowed ? 'yes' : 'no'}`,
        ],
        key: `community_new_member_first_post:${uid}`,
        category: 'Community',
        link: `${process.env.CLIENT_URL || 'https://meeticulous.com'}/community/p/${item.slug}`,
      }).catch(() => null);
    }
  }

  const [out] = await privateMedia.signItems([serializeItem(item, {
    author: profile, member, space, media: savedMedia || [],
    poll: savedPoll, service: savedService, slot_drop: savedSlotDrop,
  })]);
  return res.status(201).json({ item: out });
});

// POST /items/:id/vote — cast a single vote on an open poll.
const votePoll = handle(async (req, res) => {
  const uid = req.user.id;
  const postId = req.params.id;
  const optionId = String(req.body?.option_id || '').trim();
  if (!UUID.test(postId) || !UUID.test(optionId)) return fail(res, 400, 'INVALID_VOTE', 'Pick a valid poll option.');
  const item = await store.getPost(postId);
  if (!item || item.status !== 'visible' || !canView(item, await store.viewContext(uid, item.author_id))) return fail(res, 404, 'NOT_FOUND');
  if (!(await mayOpen(item, uid))) return fail(res, 403, 'MEMBERS_ONLY');
  const map = await store.loadPollsByPost([postId], uid);
  const existing = map.get(postId);
  if (!existing) return fail(res, 404, 'NOT_FOUND');
  if (new Date(existing.closes_at).getTime() <= Date.now()) return fail(res, 409, 'POLL_CLOSED', 'This poll has ended.');
  if (!existing.options.some((o) => o.id === optionId)) return fail(res, 400, 'INVALID_OPTION', 'That option is not part of this poll.');
  const poll = await store.votePoll(postId, optionId, uid);
  return res.json({ poll });
});

// PATCH /items/:id — re-validates text; mentions are not re-parsed or re-notified.
const updateItem = handle(async (req, res) => {
  const uid = req.user.id;
  const item = await loadOwned(res, store.getPost, req.params.id, uid);
  if (!item) return null;
  if (!EDITABLE.includes(item.status)) return fail(res, 409, 'NOT_EDITABLE');
  const member = req.communityMember || null;
  const profile = await store.getProfile(uid);
  const { title = item.title, body = item.body } = req.body || {};
  const draft = validateDraft({ kind: item.kind, format: item.format, title, body }, { linksAllowed: await store.linksAllowed(profile, member) });
  if (!draft.ok) return fail(res, 400, draft.code, draft.message);

  const patch = { body: draft.body, edited_at: now() };
  if (item.kind === 'thread') patch.title = draft.title;
  if (draft.shadowBanned) { patch.status = 'hidden'; patch.is_indexable = false; }
  const updated = await store.updatePost(item.id, patch, { status: item.status }); // lost a race with moderation -> null
  if (!updated) return fail(res, 409, 'NOT_EDITABLE');
  updated.is_indexable = draft.shadowBanned ? false : await safeRefresh(item.id);
  const [space, media] = await Promise.all([item.space_id ? store.getSpaceById(item.space_id) : null, store.listMedia(item.id)]);
  const [out] = await privateMedia.signItems([serializeItem(updated, { author: profile, member, space, media })]);
  return res.json({ item: out });
});

// DELETE /items/:id — author soft delete; admin-removed items stay removed.
const deleteItem = handle(async (req, res) => {
  const item = await loadOwned(res, store.getPost, req.params.id, req.user.id);
  if (!item) return null;
  if (item.status === 'deleted') return res.json({ ok: true });
  if (item.status === 'removed') return fail(res, 409, 'NOT_EDITABLE');
  const deleted = await store.updatePost(item.id, { status: 'deleted', deleted_at: now() }, { status: item.status });
  if (!deleted) return fail(res, 409, 'NOT_EDITABLE'); // lost a race with moderation
  await safeRefresh(item.id);
  bustSitemapCache();
  return res.json({ ok: true });
});

// POST /items/:id/comments
const createComment = handle(async (req, res) => {
  const uid = req.user.id;
  const item = UUID.test(String(req.params.id)) ? await store.getPost(req.params.id) : null;
  if (!item || item.status !== 'visible' || !canView(item, await store.viewContext(uid, item.author_id))) {
    return fail(res, 404, 'NOT_FOUND');
  }
  if (!(await mayOpen(item, uid))) return fail(res, 403, 'MEMBERS_ONLY');
  const member = req.communityMember || null;
  const profile = await store.getProfile(uid);
  if (item.space_id) {
    const space = await store.getSpaceById(item.space_id);
    if (space?.reply_policy === 'hosts' && !profile?.is_host) return fail(res, 403, 'REPLY_NOT_ALLOWED');
  }
  const v = validateComment(req.body?.body, { linksAllowed: await store.linksAllowed(profile, member) });
  if (!v.ok) return fail(res, 400, v.code, v.message);

  let parentId = null;
  const isHers = (row) => !!row.author_id && row.author_id === tithi._tithiUserId() && uid !== row.author_id;
  let toTithi = isHers(item); // a comment on her own post, or below, a reply to one of her comments
  if (req.body?.parent_id) {
    const parent = UUID.test(String(req.body.parent_id)) ? await store.getComment(req.body.parent_id) : null;
    if (!parent || parent.post_id !== item.id) return fail(res, 400, 'INVALID_PARENT');
    parentId = parent.id;
    toTithi = isHers(parent);
  }

  const comment = await store.insertComment({
    post_id: item.id, parent_id: parentId, author_id: uid, body: v.body,
    ...(v.shadowBanned ? { status: 'hidden' } : {}),
  });
  if (!v.shadowBanned) {
    bg(() => notify.onComment({ item, comment, actorId: uid }));
    const tagged = await recordMentions({ item, comment, text: v.body, actorId: uid });
    if (toTithi && !tagged) bg(() => tithi.replyToMention({ item, comment, continued: true })); // she carries on the chat
    await safeRefresh(item.id);
  }
  return res.status(201).json({ comment: serializeComment(comment, { author: profile, member }) });
});

// PATCH /comments/:id
const updateComment = handle(async (req, res) => {
  const uid = req.user.id;
  const c = await loadOwned(res, store.getComment, req.params.id, uid);
  if (!c) return null;
  if (!EDITABLE.includes(c.status)) return fail(res, 409, 'NOT_EDITABLE');
  const member = req.communityMember || null;
  const profile = await store.getProfile(uid);
  const v = validateComment(req.body?.body, { linksAllowed: await store.linksAllowed(profile, member) });
  if (!v.ok) return fail(res, 400, v.code, v.message);
  const patch = { body: v.body, edited_at: now(), ...(v.shadowBanned ? { status: 'hidden' } : {}) };
  const updated = await store.updateComment(c.id, patch, { status: c.status });
  if (!updated) return fail(res, 409, 'NOT_EDITABLE');
  return res.json({ comment: serializeComment(updated, { author: profile, member }) });
});

// DELETE /comments/:id — soft delete (tombstone); un-accepts it if it was the accepted answer.
const deleteComment = handle(async (req, res) => {
  const c = await loadOwned(res, store.getComment, req.params.id, req.user.id);
  if (!c) return null;
  if (c.status === 'deleted') return res.json({ ok: true });
  if (c.status === 'removed') return fail(res, 409, 'NOT_EDITABLE');
  const deleted = await store.updateComment(c.id, { status: 'deleted', deleted_at: now() }, { status: c.status });
  if (!deleted) return fail(res, 409, 'NOT_EDITABLE'); // lost a race with moderation
  await store.updatePost(c.post_id, { accepted_comment_id: null }, { accepted_comment_id: c.id });
  await safeRefresh(c.post_id);
  return res.json({ ok: true });
});

// POST /items/:id/accept — question author picks the answer.
const acceptAnswer = handle(async (req, res) => {
  const item = await loadOwned(res, store.getPost, req.params.id, req.user.id);
  if (!item) return null;
  if (!EDITABLE.includes(item.status)) return fail(res, 409, 'NOT_EDITABLE');
  if (item.format !== 'question') return fail(res, 400, 'NOT_A_QUESTION');
  const cid = req.body?.comment_id;
  const c = UUID.test(String(cid)) ? await store.getComment(cid) : null;
  if (!c || c.post_id !== item.id || c.status !== 'visible') return fail(res, 400, 'INVALID_COMMENT');
  await store.updatePost(item.id, { accepted_comment_id: c.id });
  await safeRefresh(item.id);
  // Fire-and-forget: the comment author gets the "your answer was accepted" mail.
  notify.onAnswerAccepted({ item, comment: c, actorId: req.user.id }).catch(() => null);
  return res.json({ accepted_comment_id: c.id });
});

const reactionTarget = (body) => {
  const { target_type: type, target_id: id } = body || {};
  return ['post', 'comment'].includes(type) && UUID.test(String(id)) ? { type, id } : null;
};

// POST /reactions — idempotent like. canView (not canViewComment): tombstones can't be liked.
const addReaction = handle(async (req, res) => {
  const uid = req.user.id;
  const t = reactionTarget(req.body);
  if (!t) return fail(res, 400, 'INVALID_TARGET');
  const target = await (t.type === 'post' ? store.getPost(t.id) : store.getComment(t.id));
  if (!target || !canView(target, await store.viewContext(uid, target.author_id))) return fail(res, 404, 'NOT_FOUND');
  const post = t.type === 'post' ? target : await store.getPost(target.post_id);
  if (!post || !(await mayOpen(post, uid))) return fail(res, 403, 'MEMBERS_ONLY');
  await store.addReaction(uid, t.type, t.id);
  return res.json({ liked: true });
});

// DELETE /reactions — 200 whether or not the like existed.
const removeReaction = handle(async (req, res) => {
  const t = reactionTarget(req.body);
  if (!t) return fail(res, 400, 'INVALID_TARGET');
  await store.removeReaction(req.user.id, t.type, t.id);
  return res.json({ liked: false });
});

// POST /saves — idempotent bookmark of a post. { post_id }
const createSave = handle(async (req, res) => {
  const uid = req.user.id;
  const { post_id: id } = req.body || {};
  if (!UUID.test(String(id))) return fail(res, 400, 'INVALID_TARGET');
  const post = await store.getPost(id);
  if (!post || !canView(post, await store.viewContext(uid, post.author_id))) return fail(res, 404, 'NOT_FOUND');
  const save_count = await store.addSave(uid, id);
  return res.json({ saved: true, save_count });
});

// DELETE /saves — 200 whether or not it existed. { post_id }
const removeSave = handle(async (req, res) => {
  const { post_id: id } = req.body || {};
  if (!UUID.test(String(id))) return fail(res, 400, 'INVALID_TARGET');
  const save_count = await store.removeSave(req.user.id, id);
  return res.json({ saved: false, save_count });
});

// POST /blocks — block a member (their content drops out of your feed going forward). { target_id }
const createBlock = handle(async (req, res) => {
  const uid = req.user.id;
  const { target_id: id } = req.body || {};
  if (!UUID.test(String(id))) return fail(res, 400, 'INVALID_TARGET');
  if (id === uid) return fail(res, 400, 'CANNOT_BLOCK_SELF');
  const target = await store.getProfile(id);
  if (!target) return fail(res, 404, 'NOT_FOUND');
  await store.addBlock(uid, id);
  return res.json({ blocked: true });
});

// DELETE /blocks — unblock. { target_id }
const removeBlock = handle(async (req, res) => {
  const { target_id: id } = req.body || {};
  if (!UUID.test(String(id))) return fail(res, 400, 'INVALID_TARGET');
  await store.removeBlock(req.user.id, id);
  return res.json({ blocked: false });
});

// POST /reports — duplicate = 200 no-op; the 3rd distinct open report hides a visible post/comment.
const createReport = handle(async (req, res) => {
  const uid = req.user.id;
  const { target_type: type, target_id: id, reason, details } = req.body || {};
  if (!['post', 'comment', 'member'].includes(type) || !UUID.test(String(id))) return fail(res, 400, 'INVALID_TARGET');
  if (!REPORT_REASONS.includes(reason)) return fail(res, 400, 'INVALID_REASON');
  if (details != null && (typeof details !== 'string' || details.length > 1000)) return fail(res, 400, 'INVALID_DETAILS');

  const load = { post: store.getPost, comment: store.getComment, member: store.getProfile }[type];
  const target = await load(id);
  if (!target) return fail(res, 404, 'NOT_FOUND');
  if ((type === 'member' ? target.id : target.author_id) === uid) return fail(res, 400, 'CANNOT_REPORT_SELF');

  const created = await store.insertReport({ target_type: type, target_id: id, reporter_id: uid, reason, details: details?.trim() || null });
  if (!created) return res.json({ ok: true });

  // Admin ping: new report lands. Throttle key = (type:id) so a burst on the
  // same target coalesces into one mail inside the 15m cooldown.
  adminAlert({
    subject: `[Flag] ${reason} — community ${type}`,
    lines: [
      `Target: ${type} ${id}`,
      `Reason: ${reason}`,
      `Reporter: ${uid}`,
      details ? `Details: ${String(details).slice(0, 200)}` : '',
    ].filter(Boolean),
    key: `community_flag:${type}:${id}`,
    category: 'Community',
    link: `${process.env.CLIENT_URL || 'https://meeticulous.com'}/admin/community/reports`,
  }).catch(() => null);

  if (type !== 'member' && target.status === 'visible' && (await store.countOpenReports(type, id)) >= AUTO_HIDE_AT) {
    const hide = type === 'post' ? store.updatePost : store.updateComment;
    const hidden = await hide(id, { status: 'hidden' }, { status: 'visible' });
    if (hidden) {
      await safeRefresh(type === 'post' ? id : target.post_id);
      if (type === 'post') bustSitemapCache();
    }
  }
  return res.status(201).json({ ok: true });
});

// ---------------------------------------------------------------------------------------
// Reads (spec §11). Chain: optionalProtect, communityGate. A missing table fails soft.
// ---------------------------------------------------------------------------------------
const FEED_LIMIT = 20;
const FEED_FETCH = FEED_LIMIT + 5; // SQL filters status; the author-ban check is JS, so over-fetch
const COMMENT_LIMIT = 50;

// handle() for reads: missing table -> `soft` body (or 404 when no soft body) instead of 503.
const handleRead = (fn, soft) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e.code === 'COMMUNITY_UNAVAILABLE') return soft ? res.json(soft) : fail(res, 404, 'NOT_FOUND');
    console.error('[community]', e.message);
    return fail(res, 500, 'SERVER_ERROR');
  }
};

// Anonymous = shared cache 60s; logged-in responses carry viewer state, never shared.
const setCache = (req, res) => {
  if (req.user?.id) return res.set('Cache-Control', 'private, no-store');
  res.vary('Authorization'); // a shared cache must not serve this anonymous body to a logged-in caller
  return setPublicCache(res, 60);
};

// ponytail: blockedPairs empty in Phase 1 (blocking UI ships later).
const ctxFor = async (req) => ({ viewerId: req.user?.id || null, bannedAuthorIds: await store.bannedAuthorIds(), blockedPairs: new Set() });

const spaceView = ({ key, name, description, post_policy: postPolicy, reply_policy: replyPolicy }) => ({
  key, name, description, post_policy: postPolicy, reply_policy: replyPolicy,
});

// One over-fetched page -> up to 20 visible rows (after `lead`) and the next cursor.
// `more` comes from the RAW fetch size (a short raw page is the true end), never from the filtered array.
// Cursor: if visible overflowed 20, resume after the 20th row (rows 21+ are re-fetched, none skipped);
// otherwise every raw row was scanned, so resume after the last RAW row (skipping only invisible ones).
function pageOf(raw, ctx, { exclude = new Set(), lead = [], sortCol = 'created_at' } = {}) {
  const visible = filterVisible(raw, ctx).filter((r) => !exclude.has(r.id));
  const rows = visible.slice(0, FEED_LIMIT);
  const overflow = visible.length > FEED_LIMIT;
  const more = overflow || raw.length >= FEED_FETCH;
  const last = overflow ? rows[rows.length - 1] : raw[raw.length - 1];
  return { rows: [...lead, ...rows], next: more && last ? encodeCursor(last[sortCol], last.id) : null };
}

// -> {cur} (null when absent) or null after answering 400 BAD_CURSOR.
const readCursor = (req, res) => {
  if (req.query.cursor == null || req.query.cursor === '') return { cur: null };
  const cur = decodeCursor(String(req.query.cursor));
  if (!cur) { fail(res, 400, 'BAD_CURSOR', 'Invalid cursor.'); return null; }
  return { cur };
};

const listSpaces = handleRead(async (req, res) => {
  const spaces = await store.listSpaces();
  setCache(req, res);
  return res.json({ spaces: spaces.map(spaceView) });
}, { spaces: [] });

const feed = handleRead(async (req, res) => {
  const tab = req.query.tab || 'everyone';
  if (!['everyone', 'updates'].includes(tab)) return fail(res, 400, 'BAD_TAB', 'Unknown tab.');
  const c = readCursor(req, res);
  if (!c) return null;
  const ctx = await ctxFor(req);
  const updates = tab === 'updates';
  const updatesSpace = (await store.listSpaces()).find((s) => s.key === 'updates');
  const raw = await store.listFeedRows({ cur: c.cur, limit: FEED_FETCH, ...(updates ? { updates, updatesSpaceId: updatesSpace?.id } : { withoutNotesIn: updatesSpace?.id }) });
  // Pinned prefix: page 1 of "everyone" only; pinned ids leave the regular list on EVERY page so nothing shows twice.
  const allPinned = updates ? [] : await store.listPinned();
  const lead = c.cur ? [] : filterVisible(allPinned, ctx);
  const { rows, next } = pageOf(raw, ctx, { exclude: new Set(allPinned.map((p) => p.id)), lead });
  const items = await store.hydrateItems(rows, req.user?.id || null);
  setCache(req, res);
  return res.json({ items, next_cursor: next });
}, { items: [], next_cursor: null });

// GET /community/search?q= — public posts by text or host name. Under 2 characters = no results.
const search = handleRead(async (req, res) => {
  const c = readCursor(req, res);
  if (!c) return null;
  const term = store.searchTerm(req.query.q);
  if (term.length < 2) return res.json({ items: [], next_cursor: null });
  const raw = await store.searchPostRows({ term, cur: c.cur, limit: FEED_FETCH });
  const { rows, next } = pageOf(raw, await ctxFor(req));
  const items = await store.hydrateItems(rows, req.user?.id || null);
  setCache(req, res);
  return res.json({ items, next_cursor: next });
}, { items: [], next_cursor: null });

const spaceThreads = handleRead(async (req, res) => {
  const space = (await store.listSpaces()).find((s) => s.key === req.params.key);
  if (!space) return fail(res, 404, 'NOT_FOUND');
  const c = readCursor(req, res);
  if (!c) return null;
  const raw = await store.listFeedRows({ cur: c.cur, limit: FEED_FETCH, spaceId: space.id, sortCol: 'last_activity_at' });
  const { rows, next } = pageOf(raw, await ctxFor(req), { sortCol: 'last_activity_at' });
  const items = await store.hydrateItems(rows, req.user?.id || null);
  setCache(req, res);
  return res.json({ space: spaceView(space), items, next_cursor: next });
}, { space: null, items: [], next_cursor: null });

// Humanize a tag slug for display: "getting-bookings" -> "Getting bookings".
const humanizeTag = (t) => String(t || '').replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const tagView = ({ tag, use_count: useCount }) => ({ tag, name: humanizeTag(tag), count: useCount || 0 });

// GET /community/tags — topic tags that carry content, for the "Browse by topic" list.
const tags = handleRead(async (req, res) => {
  const all = await store.listTags();
  setCache(req, res);
  return res.json({ tags: all.filter((t) => (t.use_count || 0) > 0).map(tagView) });
}, { tags: [] });

// GET /community/tags/:tag/threads — a topic hub: visible threads carrying one tag.
const tagThreads = handleRead(async (req, res) => {
  const tag = String(req.params.tag || '').toLowerCase();
  const found = (await store.listTags()).find((t) => t.tag === tag);
  if (!found) return fail(res, 404, 'NOT_FOUND');
  const c = readCursor(req, res);
  if (!c) return null;
  const raw = await store.listTagRows({ cur: c.cur, limit: FEED_FETCH, tag, sortCol: 'last_activity_at' });
  const { rows, next } = pageOf(raw, await ctxFor(req), { sortCol: 'last_activity_at' });
  const items = await store.hydrateItems(rows, req.user?.id || null);
  setCache(req, res);
  return res.json({ tag: tagView(found), items, next_cursor: next });
}, { tag: null, items: [], next_cursor: null });

// Oldest-first comment page. Tombstones stay (filterVisibleComments), so no over-fetch needed.
async function commentPage(req, postId, cur) {
  const raw = await store.listCommentRows(postId, cur, COMMENT_LIMIT + 1);
  const page = raw.slice(0, COMMENT_LIMIT);
  const shown = filterVisibleComments(page, await ctxFor(req));
  const last = page[page.length - 1];
  return {
    comments: await store.hydrateComments(shown, req.user?.id || null),
    next: raw.length > COMMENT_LIMIT ? encodeCursor(last.created_at, last.id) : null,
  };
}

// Load by slug and apply the 410 / 404 rulings. Answers and returns null on failure.
async function loadReadable(req, res) {
  const row = await store.getPostBySlug(req.params.slug);
  if (!row) { fail(res, 404, 'NOT_FOUND'); return null; }
  if (['removed', 'deleted'].includes(row.status)) { fail(res, 410, 'GONE', 'This content is no longer available.'); return null; }
  if (!canView(row, await ctxFor(req))) { fail(res, 404, 'NOT_FOUND'); return null; }
  return row;
}

const itemDetail = handleRead(async (req, res) => {
  const row = await loadReadable(req, res);
  if (!row) return null;
  const [[item], page, spaces] = await Promise.all([
    store.hydrateItems([row], req.user?.id || null), commentPage(req, row.id, null), store.listSpaces(),
  ]);
  const space = spaces.find((s) => s.id === row.space_id);
  // Locked post: withhold the comment thread too (brief §4 — comments are gated content).
  const comments = item.locked ? [] : page.comments;
  const next = item.locked ? null : page.next;
  // Gated posts are per-viewer: never public-cache them.
  if ((row.audience || 'public') === 'public') setCache(req, res);
  return res.json({ item, space: space ? spaceView(space) : null, comments, next_comment_cursor: next });
});

const itemComments = handleRead(async (req, res) => {
  const c = readCursor(req, res);
  if (!c) return null;
  const row = await loadReadable(req, res);
  if (!row) return null;
  // A below-tier viewer gets no comments on a gated post.
  if ((row.audience || 'public') !== 'public') {
    const [item] = await store.hydrateItems([row], req.user?.id || null);
    if (item.locked) return res.json({ comments: [], next_cursor: null });
  }
  const { comments, next } = await commentPage(req, row.id, c.cur);
  if ((row.audience || 'public') === 'public') setCache(req, res);
  return res.json({ comments, next_cursor: next });
});

// GET /me — the gate already loaded the member row when it could.
const me = handleRead(async (req, res) => {
  const m = req.communityMember !== undefined ? req.communityMember : await store.getMember(req.user.id);
  res.set('Cache-Control', 'private, no-store');
  return res.json({
    member: m ? {
      badge: m.badge, early_access: m.early_access, links_allowed: m.links_allowed, terms_version: m.terms_version,
      terms_accepted_at: m.terms_accepted_at, banned_until: m.banned_until, email_replies: m.email_replies,
    } : null,
    terms_version_required: CURRENT_TERMS_VERSION,
  });
}, { member: null, terms_version_required: CURRENT_TERMS_VERSION });

// GET /users/:id/activity — one host's community activity (their posts + their
// comments), newest first, for the public-profile Feed. Gated like every read
// (communityGate 404s while the flag is off). No cursor paging in v1 — a recent-
// activity preview. ponytail: add cursors if a profile outgrows one page.
const authorActivity = handleRead(async (req, res) => {
  const authorId = String(req.params.id || '');
  if (!UUID.test(authorId)) return fail(res, 400, 'INVALID_TARGET');
  const ctx = await ctxFor(req);
  const [rawPosts, rawComments] = await Promise.all([
    store.listAuthorPosts({ authorId, cur: null, limit: FEED_FETCH }),
    store.listAuthorComments({ authorId, cur: null, limit: FEED_FETCH }),
  ]);
  const postRows = filterVisible(rawPosts, ctx).slice(0, FEED_LIMIT);
  const visibleComments = filterVisibleComments(rawComments, ctx);
  // A reply under a members-only post is members-only too.
  const parents = await store.postContexts(visibleComments.map((r) => r.post_id));
  const open = await store.unlockedPostIds([...parents.values()], req.user?.id || null);
  const commentRows = visibleComments.filter((r) => !parents.has(r.post_id) || open.has(r.post_id)).slice(0, FEED_LIMIT);
  const [posts, comments] = await Promise.all([
    store.hydrateItems(postRows, req.user?.id || null),
    store.hydrateComments(commentRows, req.user?.id || null),
  ]);
  // Attach parent post (slug/url/title) so each comment links to its thread.
  const withParent = comments.map((cm) => {
    const p = parents.get(cm.post_id);
    const gone = !p || ['deleted', 'removed'].includes(p.status);
    return { ...cm, parent: gone ? null : { slug: p.slug, title: p.title ?? null, url: `/community/${p.kind === 'thread' ? 't' : 'p'}/${p.slug}` } };
  });
  setCache(req, res);
  return res.json({ posts, comments: withParent });
}, { posts: [], comments: [] });

// GET /tithi/stats — her id and real counts, for her public page (/community/tithi).
const tithiStats = handleRead(async (req, res) => {
  const id = tithi._tithiUserId();
  if (!id) return fail(res, 404, 'NOT_FOUND');
  const [posts, replies] = await Promise.all([store.countVisiblePosts(id), store.countVisibleComments(id)]);
  setCache(req, res);
  return res.json({ id, posts, replies });
});

// GET /team/:slug?month=YYYY-MM — a team member's month in the community, for their public profile.
const teamMonth = handleRead(async (req, res) => {
  const slug = String(req.params.slug || '');
  const month = req.query.month === undefined ? null : String(req.query.month);
  if (!teamProfile.isTeamSlug(slug)) return fail(res, 404, 'NOT_FOUND');
  if (month !== null && !teamProfile.MONTH.test(month)) return fail(res, 400, 'INVALID_MONTH');
  const data = await teamProfile.getTeamMonth(slug, month);
  if (!data) return fail(res, 404, 'NOT_FOUND');
  setCache(req, res);
  return res.json(data);
});

// GET /mentions — posts/comments that @mention the signed-in member, newest first. Private.
const listMentions = handle(async (req, res) => {
  const items = (await store.listMentions(req.user.id, 30)).filter((m) => m.post);
  return res.json({ items });
});

// PATCH /prefs — update the member's email notification preference. Mentions and
// replies share one flag (email_replies) server-side (notify.js wantsEmail), so
// the client shows one toggle. ponytail: split into email_mentions when the two
// need independent control (needs a column).
const updatePrefs = handle(async (req, res) => {
  const v = req.body?.email_replies;
  if (typeof v !== 'boolean') return fail(res, 400, 'INVALID_PREF');
  const m = await store.updateMemberPrefs(req.user.id, { email_replies: v });
  return res.json({ email_replies: m?.email_replies !== false });
});

// GET /me/card — the signed-in member's community home card: host stats
// (bookings · rating · services) for hosts, plus member tenure. Private.
const myCard = handle(async (req, res) => {
  const uid = req.user.id;
  const profile = await store.getProfile(uid);
  const isHost = !!profile?.is_host;
  const stats = isHost ? await store.hostCard(uid) : {};
  res.set('Cache-Control', 'private, max-age=30');
  return res.json({
    is_host: isHost,
    verified: !!profile?.is_verified,
    username: profile?.username || null,
    profile_image: profile?.profile_image || null,
    cover_image: profile?.cover_image || null,
    profession: profile?.profession || null,
    location: profile?.location || null,
    theme_color: profile?.theme_color || null,
    member_since: profile?.created_at ? new Date(profile.created_at).getFullYear() : null,
    ...stats,
  });
});

// GET /mention-suggest?q= — taggable members for the composer/comment @mention
// typeahead (hosts + team + community members). Private, no-store. The list is
// the only insert path the client offers, so a non-member can't be surfaced.
const mentionSuggest = handle(async (req, res) => {
  const q = String(req.query.q || '').slice(0, 40);
  const members = await store.searchMentionable(q);
  res.set('Cache-Control', 'private, no-store');
  return res.json({ members });
});

// GET /link-preview?url= — SSRF-safe OpenGraph preview for FB/X-style link cards in the feed.
const { parse: parseHtml } = require('node-html-parser');
const { isBlockedHost, isCompetitorHost } = require('../services/community/text');
const { safeGetText } = require('../lib/safeFetch');
const LINK_PREVIEW_CACHE = new Map(); // url -> { data, exp }
// Early exit for plainly local hosts. The real SSRF guard is lib/safeFetch, which checks resolved addresses.
const PRIVATE_HOST_RE = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1\]?|172\.(1[6-9]|2\d|3[01])\.)|\.(local|internal|localhost)$/i;

const linkPreview = handle(async (req, res) => {
  const raw = String(req.query.url || '').trim();
  if (!raw || raw.length > 500) return res.json({ preview: null });
  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return res.json({ preview: null });
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return res.json({ preview: null });
  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  if (!host || PRIVATE_HOST_RE.test(host) || isBlockedHost(host) || isCompetitorHost(host)) return res.json({ preview: null });

  const cacheKey = parsed.toString();
  const cached = LINK_PREVIEW_CACHE.get(cacheKey);
  if (cached && cached.exp > Date.now()) {
    res.set('Cache-Control', 'public, max-age=600');
    return res.json({ preview: cached.data });
  }

  let data = { url: cacheKey, domain: host, title: host, description: null, image: null };
  try {
    const { text } = await safeGetText(cacheKey, {
      timeoutMs: 3500,
      maxBytes: 480000, // enough for the 120k characters parsed below, even at 4 bytes each
      accept: (r) => r.statusCode >= 200 && r.statusCode < 300 && (r.headers['content-type'] || '').includes('text/html'),
      headers: { 'User-Agent': 'MeeticulousLinkPreview/1.0 (+https://meeticulous.com)', Accept: 'text/html' },
    });
    if (text !== null) {
      const html = text.slice(0, 120000);
      const root = parseHtml(html);
      const meta = (k) => (
        root.querySelector(`meta[property="${k}"]`)?.getAttribute('content')
        || root.querySelector(`meta[name="${k}"]`)?.getAttribute('content')
        || ''
      ).trim();
      const ogTitle = meta('og:title') || meta('twitter:title') || (root.querySelector('title')?.text || '').trim();
      const ogDesc = meta('og:description') || meta('twitter:description') || meta('description');
      let ogImg = meta('og:image') || meta('twitter:image') || '';
      if (ogImg && !/^https?:\/\//i.test(ogImg)) {
        try { ogImg = new URL(ogImg, cacheKey).toString(); } catch { ogImg = ''; }
      }
      data = {
        url: cacheKey,
        domain: host,
        title: (ogTitle || host).slice(0, 160),
        description: ogDesc ? ogDesc.slice(0, 220) : null,
        image: /^https?:\/\//i.test(ogImg) ? ogImg : null,
      };
    }
  } catch { /* graceful fallback to clean domain card */ }

  if (LINK_PREVIEW_CACHE.size > 300) LINK_PREVIEW_CACHE.clear();
  LINK_PREVIEW_CACHE.set(cacheKey, { data, exp: Date.now() + 15 * 60 * 1000 });
  res.set('Cache-Control', 'public, max-age=600');
  return res.json({ preview: data });
});

module.exports = {
  listSpaces, feed, search, spaceThreads, tags, tagThreads, itemDetail, itemComments, me, myCard, authorActivity, tithiStats, teamMonth, listMentions, mentionSuggest, linkPreview, updatePrefs,
  acceptTerms, createItem, votePoll, updateItem, deleteItem, createComment, updateComment, deleteComment,
  acceptAnswer, addReaction, removeReaction, createReport,
  createSave, removeSave, createBlock, removeBlock,
};
