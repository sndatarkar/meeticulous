'use strict';
// tithiContext.js — what Tithi is told about a community post before she answers it: who is
// posting, what the post holds besides its words, and what she said lately, so she does not
// repeat herself. Members wrote most of it, so it reaches the model as data (freeTalk.js).
// Every read is best-effort: what cannot be read is left out, and she answers without it.

const store = require('./store');

const PHOTOS_MAX = 2;
const RECENT_LINES = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const clip = (s, n) => {
  const one = String(s ?? '').replace(/[<>[\]\s]+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n).trim()}…` : one;
};
const slotTime = (iso) => new Date(iso).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});
const soft = (promise, empty) => Promise.resolve(promise).catch((e) => {
  console.warn('[tithi] post details left out', { message: String((e && e.message) || e).slice(0, 160) });
  return empty;
});

function personLines({ profiles, members }, personId) {
  const p = profiles && profiles.get(personId);
  if (!p) return [];
  const badge = members && members.get(personId)?.badge;
  const work = p.is_host && p.profession ? `, ${clip(p.profession, 60)}` : '';
  return [
    `First name: ${clip(p.first_name || (p.is_host && p.name) || 'not given', 40)}. ${p.is_host ? `A host${work}.` : 'A guest.'}`,
    ['staff', 'official'].includes(badge) && 'This person is on the Meeticulous team.',
  ].filter(Boolean);
}

function serviceLine(s) {
  const facts = [`"${clip(s.title, 100)}"`, s.duration && `${s.duration} minutes`, Number(s.price) > 0 ? `₹${s.price}` : 'free'].filter(Boolean).join(', ');
  return `The post shows their service ${facts}.${s.description ? ` About it: ${clip(s.description, 240)}` : ''}`;
}

function itemLines(item) {
  if (!item) return [];
  const drop = item.slot_drop;
  const open = drop ? drop.slots.filter((s) => !s.booked) : [];
  return [
    item.poll && `Poll options: ${item.poll.options.map((o) => clip(o.label, 80)).join(' / ')}`,
    item.service && serviceLine(item.service),
    drop && (open.length
      ? `The post offers ${open.length} open slot${open.length > 1 ? 's' : ''} for "${clip(drop.service?.title, 100)}" (India time): ${open.slice(0, 3).map((s) => slotTime(s.start)).join('; ')}`
      : `The slots it offers for "${clip(drop.service?.title, 100)}" are all gone.`),
    (item.media || []).length > 0 && `The post has ${item.media.length} photo${item.media.length > 1 ? 's' : ''}; you see ${item.media.length > PHOTOS_MAX ? `the first ${PHOTOS_MAX}` : 'them'} here.`,
  ].filter(Boolean);
}

/**
 * postContext(post, { tithi, personId }) → { about, images, recent }
 *   post: a community_posts row. personId: who she is answering (the author unless it is a comment).
 *   about: plain lines on the person and the post. images: photo links, public posts only.
 *   recent: her own latest comments, newest first.
 */
async function postContext(post, { tithi, personId = post.author_id, now = Date.now() } = {}) {
  const isPublic = !!post.author_id && (post.audience || 'public') === 'public'; // { id } alone = it could not be read
  const byAuthor = personId === post.author_id;
  const [who, items, posts, mine] = await Promise.all([
    soft(store.loadAuthors([personId]), {}),
    isPublic ? soft(store.hydrateItems([post], null), []) : [],
    byAuthor ? soft(store.countVisiblePosts(personId), null) : null,
    soft(store.listRecentComments(tithi, RECENT_LINES), []),
  ]);
  const today = (mine || []).filter((c) => c.post_id !== post.id && now - new Date(c.created_at).getTime() < DAY_MS).map((c) => c.post_id);
  const talked = today.length ? await soft(store.postAuthors([...new Set(today)]), []) : [];
  const item = (items || [])[0];
  const person = personLines(who || {}, personId);
  const lines = [
    ...person,
    posts === 1 && 'This is their first post here.',
    talked.some((p) => p.author_id === personId) && 'You already talked to them today.',
    post.author_id === tithi && 'They are commenting on your own post.',
    ...itemLines(item),
    byAuthor && post.comment_count > 0 && `${post.comment_count} comment${post.comment_count > 1 ? 's' : ''} by others already.`,
  ].filter(Boolean);
  return {
    about: lines.join('\n'),
    images: item ? (item.media || []).map((m) => m.url).filter((u) => /^https:\/\//.test(u || '')).slice(0, PHOTOS_MAX) : [],
    recent: (mine || []).map((c) => clip(c.body, 160)).filter(Boolean),
  };
}

module.exports = { postContext };
