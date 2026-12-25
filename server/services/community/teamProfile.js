'use strict';
// What a team member did in the community in one month, for their public profile
// (/community/tithi, /community/sndatarkar). Team members only (founder, 2026-12-25):
// hosts and guests never get this view, so the slugs are listed here.
// Public, visible posts and replies only. Seeded demo content is left out: it is not theirs.
const { supabaseAdmin } = require('../../config/supabase');
const store = require('./store');

const TEAM = {
  tithi: async () => process.env.COMMUNITY_TITHI_USER_ID || null,
  sndatarkar: async () => (await store.run(supabaseAdmin.from('profiles').select('id').eq('username', 'sndatarkar').maybeSingle()))?.id || null,
};

const MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;
const ITEMS_PER_DAY = 4;
const PAGE = 1000; // PostgREST returns at most 1000 rows; Tithi can post 30 times a day
const MAX_PAGES = 5;
const IST_MS = 330 * 60 * 1000;

const istDate = (iso) => new Date(new Date(iso).getTime() + IST_MS).toISOString().slice(0, 10);
// First instant of an IST month, as UTC; `add` moves by whole months.
const monthStart = (month, add = 0) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + add, 1) - IST_MS).toISOString();
};

const clip = (s, n = 90) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '').replace(/[\s.,;:!?]+$/, '')}…`;
};
// Some titles are only the cut-off start of the text; then the text reads better.
const lineOf = (post) => {
  const title = (post.title || '').trim();
  const text = (post.body || '').replace(/\s+/g, ' ').trim();
  return clip(!title || (text.length > title.length && text.startsWith(title)) ? text : title);
};
const urlOf = (p) => `/community/${p.kind === 'thread' ? 't' : 'p'}/${p.slug}`;
const isOpen = (p) => !!p && p.status === 'visible' && (p.audience || 'public') === 'public' && p.admin_note !== 'demo-seed';

// Pure: rows in, one entry per active IST day out, oldest day first.
function buildDays(posts, comments, parents) {
  const days = new Map();
  const dayOf = (iso) => {
    const day = Number(istDate(iso).slice(8));
    if (!days.has(day)) days.set(day, { day, posts: 0, replies: 0, items: [] });
    return days.get(day);
  };
  const add = (d, item) => {
    if (item.text && d.items.length < ITEMS_PER_DAY && !d.items.some((i) => i.text === item.text)) d.items.push(item);
  };
  for (const p of posts) {
    if (!isOpen(p)) continue;
    const d = dayOf(p.created_at);
    d.posts += 1;
    add(d, { kind: 'post', text: lineOf(p), url: urlOf(p) });
  }
  for (const c of comments) {
    const parent = parents.get(c.post_id);
    if (!isOpen(parent)) continue;
    const d = dayOf(c.created_at);
    d.replies += 1;
    add(d, { kind: 'reply', text: clip(c.body), url: urlOf(parent) });
  }
  return [...days.values()].sort((a, b) => a.day - b.day);
}

async function rowsIn(table, cols, authorId, from, to) {
  const out = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const rows = await store.run(supabaseAdmin.from(table).select(cols)
      .eq('author_id', authorId).eq('status', 'visible').gte('created_at', from).lt('created_at', to)
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(page * PAGE, (page + 1) * PAGE - 1)) || [];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

const POST_COLS = 'id, slug, kind, title, body, status, audience, admin_note, created_at';

async function parentsOf(comments) {
  const ids = [...new Set(comments.map((c) => c.post_id))];
  const map = new Map();
  for (let i = 0; i < ids.length; i += 200) { // keeps the .in() list inside a URL's length
    const rows = await store.run(supabaseAdmin.from('community_posts')
      .select('id, slug, kind, status, audience, admin_note').in('id', ids.slice(i, i + 200))) || [];
    rows.forEach((r) => map.set(r.id, r));
  }
  return map;
}

// The month they were last seen in, so the first day of a month never opens on an empty calendar.
async function latestMonth(authorId) {
  const last = await Promise.all(['community_posts', 'community_comments'].map((t) => store.run(supabaseAdmin.from(t)
    .select('created_at').eq('author_id', authorId).eq('status', 'visible').order('created_at', { ascending: false }).limit(1))));
  const newest = last.map((r) => r?.[0]?.created_at).filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0];
  return istDate(newest || new Date()).slice(0, 7);
}

const isTeamSlug = (slug) => Object.prototype.hasOwnProperty.call(TEAM, slug);

// null = no such team member (or their account is not set up).
async function getTeamMonth(slug, month) {
  const id = isTeamSlug(slug) ? await TEAM[slug]() : null;
  if (!id) return null;
  const m = month || await latestMonth(id);
  const [posts, comments, totalPosts, totalReplies] = await Promise.all([
    rowsIn('community_posts', POST_COLS, id, monthStart(m), monthStart(m, 1)),
    rowsIn('community_comments', 'id, post_id, body, created_at', id, monthStart(m), monthStart(m, 1)),
    store.countVisiblePosts(id), store.countVisibleComments(id),
  ]);
  return { month: m, days: buildDays(posts, comments, await parentsOf(comments)), total: { posts: totalPosts, replies: totalReplies } };
}

module.exports = { getTeamMonth, isTeamSlug, buildDays, monthStart, MONTH };
