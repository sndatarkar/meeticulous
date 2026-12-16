'use strict';
/**
 * hotThreads.js — three real threads for the day-5 community email (COMMUNITY_ONBOARD_HOT).
 *
 * Until 2026-12-15 nothing looked these up, so members got three empty rows. Only public,
 * visible threads with a title and at least one reply, active in the last 7 days. Fewer
 * than three → null, and the caller skips the email rather than send gaps.
 */
const { supabaseAdmin } = require('../../config/supabase');

const DAY_MS = 24 * 3600 * 1000;
const BASE = () => process.env.CLIENT_URL || 'https://meeticulous.com';
// Same display rule as notify.js: a guest is shown by first name only, never phone or email.
const displayName = (p) => (p?.is_host ? (p.name?.trim() || p.username || 'A host') : (p?.first_name?.trim() || 'Member'));

async function hotThreadData({ now = Date.now() } = {}) {
  const { data: posts, error } = await supabaseAdmin
    .from('community_posts')
    .select('slug, title, author_id, like_count, comment_count, admin_note')
    .eq('status', 'visible').eq('audience', 'public').eq('kind', 'thread')
    .gt('comment_count', 0).not('title', 'is', null)
    .gte('last_activity_at', new Date(now - 7 * DAY_MS).toISOString())
    .order('comment_count', { ascending: false }).order('like_count', { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  const candidates = (posts || []).filter((p) => p.title?.trim() && p.admin_note !== 'demo-seed'); // seeded demo content is not a real thread
  if (candidates.length < 3) return null;

  const { data: authors, error: authorError } = await supabaseAdmin
    .from('profiles').select('id, is_host, is_banned, name, first_name, username')
    .in('id', [...new Set(candidates.map((p) => p.author_id))]);
  if (authorError) throw new Error(authorError.message);
  const byId = new Map((authors || []).map((a) => [a.id, a]));
  const top = candidates.filter((p) => byId.has(p.author_id) && !byId.get(p.author_id).is_banned).slice(0, 3);
  if (top.length < 3) return null;

  return Object.fromEntries(top.flatMap((p, i) => {
    const n = `hot${i + 1}`;
    return [
      [`${n}_title`, p.title.trim()], [`${n}_author`, displayName(byId.get(p.author_id))],
      [`${n}_likes`, String(p.like_count || 0)], [`${n}_replies`, String(p.comment_count)],
      [`${n}_url`, `${BASE()}/community/t/${p.slug}`],
    ];
  }));
}

module.exports = { hotThreadData };
