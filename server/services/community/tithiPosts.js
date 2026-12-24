'use strict';
// tithiPosts.js — Tithi's own two posts a day in the community (founder, 2026-12-24: "every day
// something ... start conversation twice a day by posting something or giving tips").
// About 10:00 India time a tip, about 18:30 a conversation. The founder's ideas come first
// (Admin → Community → Tithi), then the week's table. Switch: `tithi_posts`, off by default.
// Nobody approves a post, so the checks in problemWith() are code, not instructions.

const { supabaseAdmin } = require('../../config/supabase');
const { isFeatureEnabled } = require('../featureFlags');
const freeTalk = require('../bot/freeTalk');
const store = require('./store');
const text = require('./text');

const FLAG = 'tithi_posts';
const IDEAS_KEY = 'tithi_post_ideas';
const IDEAS_MAX = 60;
const IDEA_CHARS = 400;

// ── The week (0 = Sunday) ─────────────────────────────────────────────────────
const FEATURE = 'feature';
const TIPS = [
  'resting without guilt and planning the week, for someone who works alone',
  'getting bookings: one small thing a host can do today',
  'pricing and packages: how to think about what to charge or what to put in a package',
  FEATURE,
  'handling clients: a first message, a boundary, or a follow-up',
  'no-shows and reminders: making it easy for a client to turn up',
  'the photo, the bio or the page a client sees first',
];
const POLL = 'poll';
const TALKS = [
  'the week ahead: ask people to put it in one line',
  'the start of the week: ask what is on their plate',
  POLL,
  'a game: describe one profession in three playful clues without naming it, and let people guess',
  'one real question about working with clients that hosts can answer from their own experience',
  'small wins of the week: ask for one, however tiny',
  'something light and fun that has nothing to do with work',
];
// One a week, each covered by a help article (docs/help).
const FEATURES = [
  'the booking link and choosing a username', 'Google Calendar and availability', 'reminders and notifications',
  'theme colours of the public page', 'online appointments and the meeting link', 'selling digital products',
  'reviews from guests', 'rescheduling and cancelling', 'selling video courses', 'badges', 'paid memberships', 'a custom domain',
];

const SLOTS = [
  { key: 'tip', at: 10 * 60 },
  { key: 'talk', at: 18 * 60 + 30 },
];
const WINDOW_MIN = 120; // later than this, the slot is skipped
const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// The slot that is open now, or null. The slug is the date and slot; slugs are unique, so two
// servers (or a restart) can never post the same slot twice.
function slotAt(now) {
  const ist = new Date(now.getTime() + IST_MS);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const slot = SLOTS.find((s) => minutes >= s.at && minutes < s.at + WINDOW_MIN);
  if (!slot) return null;
  const date = ist.toISOString().slice(0, 10);
  const dayStart = Date.parse(`${date}T00:00:00Z`) - IST_MS;
  return {
    key: slot.key, slug: `tithi-${date}-${slot.key}`, weekday: ist.getUTCDay(),
    week: Math.floor(Date.parse(date) / (7 * DAY_MS)), dayStart: new Date(dayStart).toISOString(),
  };
}

const POLL_FORMAT = 'Then end with one last line in exactly this form, two to four options of one to four words each:\nOPTIONS: first | second | third';

// → { brief, poll, lookUp }. An idea is the founder's own words, so it is kept as it is.
function briefFor(slot, idea) {
  const kind = slot.key === 'tip' ? 'a tip' : 'a conversation starter';
  if (idea) {
    return {
      brief: `Write a post from this idea by the founder. Keep its facts and its point exactly, in your own voice, and add no facts to it.\nIDEA: ${idea}`
        + (/\bpoll\b/i.test(idea) ? `\nMake it a poll. ${POLL_FORMAT}` : ''),
      poll: /\bpoll\b/i.test(idea), lookUp: false,
    };
  }
  const topic = (slot.key === 'tip' ? TIPS : TALKS)[slot.weekday];
  if (topic === POLL) {
    return { brief: `Write a conversation starter that is a quick, fun poll about everyday life with clients, bookings or working for yourself. ${POLL_FORMAT}`, poll: true, lookUp: false };
  }
  if (topic === FEATURE) {
    const feature = FEATURES[slot.week % FEATURES.length];
    return { brief: `Write a tip that shows hosts one useful thing Meeticulous can already do. Topic: ${feature}. Look it up first, pick the one detail most hosts miss, and say where to find it as the article says it.`, poll: false, lookUp: true };
  }
  return { brief: `Write ${kind}. Topic: ${topic}.`, poll: false, lookUp: false };
}

// "OPTIONS: a | b" → { body, options }
function splitPoll(answer) {
  const m = /\n+\s*OPTIONS:\s*(.+?)\s*$/i.exec(answer);
  if (!m) return { body: answer.trim(), options: null };
  return { body: answer.slice(0, m.index).trim(), options: m[1].split('|').map((o) => o.trim()).filter(Boolean) };
}

// ── The checks ────────────────────────────────────────────────────────────────
const wordsOf = (s) => String(s || '').toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) || [];
function closeness(a, b) {
  const [x, y] = [a, b].map((s) => new Set(wordsOf(s).filter((w) => w.length > 3)));
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared);
}
const TOO_CLOSE = 0.4;
const CLAIM_RE = /\d+\s*%|\bper ?cent\b|₹\s*\d|\brs\.?\s*\d|\b(?:stud(?:y|ies)|research|surveys?|statistics)\b/i;

// What is wrong with a post, in words she can act on, or null.
function problemWith({ body, options }, { recent = [], poll = false, sourced = false } = {}) {
  const n = wordsOf(body).length;
  if (n < 12 || n > 110) return 'it must be 25 to 70 words';
  if (/\[\[|\]\]|\*\*|^#+\s|<\/?[a-z_]+>/im.test(body)) return 'it must be plain text';
  // "I reply between [time] and [time]" arrives here with the brackets gone.
  if (/\S {2,}\S| [,;]| \.(?!\.)|\[[^\]]*\]|_{2,}/.test(body)) return 'write every example out in full: no blanks, brackets or placeholders';
  if (/(?<![\w.])@\w/.test(body) || /(?:^|\s)#\w/.test(body)) return 'no tags and no hashtags';
  const all = `${body}\n${(options || []).join('\n')}`;
  if (text.checkSafety(all) || text.hasCompetitorLink(all)) return 'no links, contact details or rude words';
  if (!sourced && CLAIM_RE.test(body)) return 'no numbers, prices or studies that no article gave you';
  if (!sourced && /\bmeeticulous\b/i.test(body)) return 'do not say what Meeticulous does without looking it up: leave the name out';
  if (poll && (!options || options.length < 2 || options.length > 4 || options.some((o) => o.length > 40))) return 'the last line must be OPTIONS: with two to four short options';
  if (!poll && options) return 'no OPTIONS line, this is not a poll';
  if (recent.some((r) => closeness(body, r) >= TOO_CLOSE)) return 'it is too close to one of your last posts: pick another angle';
  return null;
}

// ── The founder's ideas ───────────────────────────────────────────────────────
const cleanIdeas = (list) => (Array.isArray(list) ? list : [])
  .map((i) => String(i ?? '').replace(/\s+/g, ' ').trim().slice(0, IDEA_CHARS)).filter(Boolean).slice(0, IDEAS_MAX);

async function readIdeas() {
  const { data, error } = await supabaseAdmin.from('platform_settings').select('value').eq('key', IDEAS_KEY).maybeSingle();
  if (error) throw error;
  let v = data ? data.value : [];
  for (let i = 0; i < 3 && typeof v === 'string'; i += 1) { try { v = JSON.parse(v); } catch (_) { v = []; } }
  return cleanIdeas(v);
}
async function saveIdeas(list) {
  const ideas = cleanIdeas(list);
  const { error } = await supabaseAdmin.from('platform_settings')
    .upsert({ key: IDEAS_KEY, value: JSON.stringify(ideas), updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
  return ideas;
}
// Used: off the list. Could not be made into a post: last in line, so it does not block the others.
// Read again first: the founder may have added ideas while she wrote.
async function moveIdea(idea, { used }) {
  try {
    const left = await readIdeas();
    const at = left.indexOf(idea);
    if (at >= 0) await saveIdeas([...left.slice(0, at), ...left.slice(at + 1), ...(used ? [] : [idea])]);
  } catch (e) { console.error('[tithi] ideas list not updated', e.message); }
}

// ── Writing and posting ───────────────────────────────────────────────────────
// → { body, options } | { problem } | null (the AI could not be reached). Two tries.
async function writePost(slot, { idea = null, recent = [], now = new Date() } = {}) {
  const { brief, poll, lookUp } = briefFor(slot, idea);
  let problem = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const r = await freeTalk.talk({
      question: problem ? `${brief}\nYour last try could not be used: ${problem}. Write a new one.` : brief,
      channel: 'post', recent: recent.slice(0, 12), now,
    });
    if (!r) return null;
    const post = splitPoll(text.toPlainText(r.answer));
    const read = r.cited_sources.length > 0;
    problem = lookUp && !read ? 'look the topic up with search_help first' : problemWith(post, { recent, poll, sourced: read || !!idea });
    if (!problem) return post;
  }
  return { problem };
}

const settled = new Set(); // slots that are done or given up on, so a tick does not pay again
const settle = (slug, result) => { if (settled.size > 50) settled.clear(); settled.add(slug); return result; };
const POLL_DAYS = 3;

async function publish(slot, author, { body, options }) {
  // A poll is shown only once its options are saved: no half posts.
  const post = await store.insertPost({
    kind: 'post', format: options ? 'poll' : 'text', author_id: author, space_id: null, title: null, body,
    status: options ? 'hidden' : 'visible', is_indexable: false,
  }, () => slot.slug);
  if (!options) return post;
  try {
    await store.insertPoll(post.id, options, new Date(Date.now() + POLL_DAYS * DAY_MS).toISOString());
  } catch (e) {
    await store.updatePost(post.id, { status: 'deleted', deleted_at: new Date().toISOString() }).catch(() => null);
    throw e;
  }
  return store.updatePost(post.id, { status: 'visible' }, { status: 'hidden' });
}

/** The 5-minute job. → { posted: slug } | { skipped: why } */
async function runPostSlot(now = new Date()) {
  const slot = slotAt(now);
  if (!slot) return { skipped: 'no_slot' };
  if (settled.has(slot.slug)) return { skipped: 'settled' };
  const author = process.env.COMMUNITY_TITHI_USER_ID || null;
  if (!author) return { skipped: 'no_identity' };
  if (!(await isFeatureEnabled('community_tithi')) || !(await isFeatureEnabled(FLAG))) return { skipped: 'flag_off' };
  try {
    if (await store.getPostBySlug(slot.slug)) return settle(slot.slug, { skipped: 'already_posted' });
    // On the day of a ship, "N updates just went live" is her evening post.
    if (slot.key === 'talk' && await store.countShipPosts(author, slot.dayStart)) return settle(slot.slug, { skipped: 'ship_day' });
    const recent = await store.listOwnPosts(author, 30);
    let idea = (await readIdeas())[0] || null;
    let post = idea ? await writePost(slot, { idea, recent, now }) : null;
    if (idea && post && post.problem) {
      console.warn('[tithi] idea could not be used', { slot: slot.slug, problem: post.problem });
      await moveIdea(idea, { used: false });
      idea = null;
    }
    if (!idea) post = await writePost(slot, { recent, now });
    if (!post) return { skipped: 'ai_unavailable' }; // tried again on the next tick
    if (post.problem) {
      console.warn('[tithi] own post skipped', { slot: slot.slug, problem: post.problem });
      return settle(slot.slug, { skipped: 'not_good_enough' });
    }
    await publish(slot, author, post);
    settle(slot.slug);
    if (idea) await moveIdea(idea, { used: true });
    return { posted: slot.slug };
  } catch (e) {
    if (e.code === '23505') return settle(slot.slug, { skipped: 'already_posted' });
    if (e.code === 'COMMUNITY_UNAVAILABLE') return { skipped: 'unavailable' };
    throw e;
  }
}

module.exports = {
  FLAG, IDEAS_MAX, IDEA_CHARS, slotAt, briefFor, splitPoll, problemWith, writePost, runPostSlot, readIdeas, saveIdeas,
  _reset: () => settled.clear(), // test-only
};
