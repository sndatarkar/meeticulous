'use strict';
// The ONLY way author data leaves the server (spec §13). Whitelist fields explicitly;
// never spread a profile — phone/email/last_name must not be reachable from here.

const GONE = ['deleted', 'removed'];

// `dual` = this host has also booked as a guest (role 'host_guest'); set by the
// hydrate layer from a bookings lookup. Drives the role-coloured identity badge.
function serializeAuthor(profile, member, dual = false) {
  if (!profile) {
    return { id: null, display_name: 'Deleted account', avatar_url: null, role: 'deleted', badge: null, profile_url: null };
  }
  const host = !!profile.is_host;
  return {
    id: profile.id,
    display_name: host ? (profile.name?.trim() || profile.username || 'Host') : (profile.first_name?.trim() || 'Member'),
    avatar_url: profile.profile_image || null,
    role: host ? (dual ? 'host_guest' : 'host') : 'guest',
    badge: member?.badge || null,
    // The host's public profession, shown under the name on collaboration posts.
    ...(host && profile.profession?.trim() ? { headline: profile.profession.trim() } : {}),
    // Tithi (Community Manager) links to her custom profile page, not /<username>.
    profile_url: profile.id === (process.env.COMMUNITY_TITHI_USER_ID || null)
      ? '/agent-tithi'
      : (host && profile.username && !profile.page_closed ? `/${profile.username}` : null), // null = don't link the name
  };
}

function serializeItem(row, { author = null, member = null, space = null, viewer = { liked: false }, media = [], dual = false, collaborators = [], poll = null, service = null, slot_drop = null } = {}) {
  const gone = GONE.includes(row.status);
  return {
    id: row.id,
    kind: row.kind,
    format: row.format,
    slug: row.slug,
    url: `/community/${row.kind === 'thread' ? 't' : 'p'}/${row.slug}`,
    title: gone ? null : row.title ?? null,
    body: gone ? '' : row.body,
    space: space ? { key: space.key, name: space.name } : null,
    author: serializeAuthor(author, member, dual),
    like_count: row.like_count,
    comment_count: row.comment_count,
    save_count: row.save_count ?? 0,
    created_at: row.created_at,
    edited_at: row.edited_at,
    last_activity_at: row.last_activity_at,
    is_pinned: row.is_pinned,
    status: row.status,
    is_indexable: row.is_indexable,
    // Membership gate (M3). audience surfaces so the composer can round-trip it and the
    // feed layer (M4) can lock below-tier viewers. teaser_line is the host's locked-out line.
    audience: row.audience || 'public',
    audience_tier_id: row.audience_tier_id ?? null,
    teaser_line: row.teaser_line ?? null,
    accepted_comment_id: row.accepted_comment_id ?? null,
    media: [...media].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((m) => ({ url: m.url, width: m.width ?? null, height: m.height ?? null, alt: m.alt ?? null })),
    // Up to 2 credited collaborators (already ordered by loadCollaboratorsByPost).
    collaborators: gone ? [] : collaborators,
    poll: gone ? null : poll,
    service: gone ? null : service,
    slot_drop: gone ? null : slot_drop,
    card_theme: gone ? null : (row.card_theme || null),
    viewer,
  };
}

function serializeComment(row, { author = null, member = null, viewer = { liked: false }, dual = false } = {}) {
  return {
    id: row.id,
    post_id: row.post_id,
    parent_id: row.parent_id ?? null,
    body: GONE.includes(row.status) ? '' : row.body,
    author: GONE.includes(row.status) ? null : serializeAuthor(author, member, dual), // tombstones never name the author
    like_count: row.like_count,
    created_at: row.created_at,
    edited_at: row.edited_at,
    status: row.status,
    viewer,
  };
}

module.exports = { serializeAuthor, serializeItem, serializeComment };
