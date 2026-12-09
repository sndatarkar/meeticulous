'use strict';

/**
 * supportChatService — the thread/message engine behind Host↔Admin + Guest↔Admin
 * support chat. All DB access is via supabaseAdmin (service_role); the tables are
 * RLS-on/no-policy, so nothing reads them directly from the browser.
 *
 * Live updates go out over a Supabase Realtime BROADCAST channel per thread
 * (`support:thread:<id>`). The broadcast is DISPLAY-ONLY — the row written here
 * (through an authz-checked API) is the source of truth; clients reconcile against
 * a REST history fetch. No RLS/Supabase-auth needed (no role has a Supabase Auth
 * session in this app).
 */

const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { adminAlert } = require('../utils/adminAlert');
const supportHours = require('../utils/supportHours');

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'team@meeticulous.com';
const adminChatLink = () => `${process.env.CLIENT_URL || 'https://meeticulous.com'}/admin/support/chat`;
// "Host · +9198…" — who is on the thread, for the team's emails.
const describeParticipant = (t) =>
  `${t.participant_type === 'host' ? 'Host' : 'Guest'}${t.guest_phone ? ` · ${t.guest_phone}` : ''}`;

// Human-friendly reference from a uuid, e.g. SUP-8F92AB.
const refFrom = (id) => `SUP-${String(id).replace(/-/g, '').slice(0, 6).toUpperCase()}`;

// Fire-and-forget broadcast to any realtime topic. Never throws.
async function broadcastTopic(topic, event, payload) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ messages: [{ topic, event, payload }] }),
    });
  } catch (e) {
    console.error('support broadcast failed', topic, e.message);
  }
}

// Per-thread channel — the guest/host/admin chat panels each subscribe to their
// open thread. `support:admin` is a single station channel every admin console
// subscribes to, used to ring on new escalations.
const broadcast = (threadId, event, payload) => broadcastTopic(`support:thread:${threadId}`, event, payload);

// Create a brand-new thread — used both as the fallback in getOrCreateOpenThread
// and by "Start new topic", which deliberately opens a fresh conversation even
// when an open one already exists.
async function createThread({ participantType, userId, guestPhone, subject }) {
  const id = crypto.randomUUID();
  const { data, error } = await supabaseAdmin
    .from('support_threads')
    .insert({
      id,
      reference: refFrom(id),
      participant_type: participantType,
      user_id: userId || null,
      guest_phone: guestPhone || null,
      subject: subject || null,
      status: 'bot',
      last_message_at: new Date().toISOString(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// The participant's most-recent non-resolved thread, or a fresh one. This is the
// default panel target; multiple topics are reachable via listThreads.
async function getOrCreateOpenThread({ participantType, userId, guestPhone, subject }) {
  let q = supabaseAdmin
    .from('support_threads')
    .select('*')
    .neq('status', 'resolved')
    .order('created_at', { ascending: false })
    .limit(1);
  q = userId ? q.eq('user_id', userId) : q.eq('guest_phone', guestPhone || '');
  const { data: existing } = await q;
  if (existing && existing[0]) return existing[0];
  return createThread({ participantType, userId, guestPhone, subject });
}

// All of a participant's threads, newest activity first — powers the topic switcher.
async function listThreads({ userId, guestPhone } = {}) {
  let q = supabaseAdmin
    .from('support_threads')
    .select('id, reference, subject, status, last_message_at, user_unread')
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .limit(50);
  q = userId ? q.eq('user_id', userId) : q.eq('guest_phone', guestPhone || '');
  const { data } = await q;
  return data || [];
}

// The participant's topic that is already with the team (waiting or assigned), if
// any — a widget handoff adds to it instead of opening a second topic.
async function findActiveThread({ userId } = {}) {
  if (!userId) return null;
  const { data } = await supabaseAdmin
    .from('support_threads')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['waiting', 'assigned'])
    .order('created_at', { ascending: false })
    .limit(1);
  return (data && data[0]) || null;
}

// Copy earlier turns into a thread in one insert (the widget transcript on handoff).
// Keeps their original created_at; deliberately no unread bump and no broadcast —
// these are history, not new messages. rows: [{ sender, sender_name, body, created_at }].
async function importMessages(threadId, rows) {
  if (!rows?.length) return;
  const { error } = await supabaseAdmin.from('support_messages')
    .insert(rows.map((r) => ({ thread_id: threadId, sender: r.sender, sender_name: r.sender_name || null, body: r.body, created_at: r.created_at })));
  if (error) throw error;
}

const getThread = async (threadId) => {
  const { data } = await supabaseAdmin.from('support_threads').select('*').eq('id', threadId).maybeSingle();
  return data || null;
};

// The participant's open (non-resolved) thread, WITHOUT creating one. Used by the
// unread-count poll so a badge check never spawns an empty thread.
async function getOpenThread({ userId, guestPhone } = {}) {
  let q = supabaseAdmin
    .from('support_threads')
    .select('*')
    .neq('status', 'resolved')
    .order('created_at', { ascending: false })
    .limit(1);
  q = userId ? q.eq('user_id', userId) : q.eq('guest_phone', guestPhone || '');
  const { data } = await q;
  return (data && data[0]) || null;
}

// Badge summary (audit B10): unread replies summed across EVERY topic the caller owns.
// thread_id = newest topic that has unread (what the client's Realtime channel follows),
// else the newest topic, else null.
async function unreadSummary({ userId, guestPhone } = {}) {
  let q = supabaseAdmin.from('support_threads').select('id, user_unread, last_message_at');
  q = userId ? q.eq('user_id', userId) : q.eq('guest_phone', guestPhone || '');
  const { data } = await q;
  const rows = [...(data || [])].sort((a, b) => String(b.last_message_at || '').localeCompare(String(a.last_message_at || '')));
  const count = rows.reduce((n, t) => n + (t.user_unread || 0), 0);
  const pick = rows.find((t) => t.user_unread > 0) || rows[0];
  return { count, thread_id: pick?.id || null };
}

// Private attachments (audit B11). Uploads live in the private `support` bucket and
// a message stores `support://<threadId>/<key>`; every path that hands a message out
// (listMessages, postMessage's return + broadcast) swaps that for a 1-hour signed URL,
// one batched call per list. Legacy https:// attachments pass through untouched. A
// signing failure yields null (no image), never the raw key.
const SUPPORT_BUCKET = 'support';
const ATTACHMENT_PREFIX = 'support://';
const SIGN_TTL_S = 3600;
const isPrivate = (u) => typeof u === 'string' && u.startsWith(ATTACHMENT_PREFIX);

async function signAttachments(msgs) {
  const keys = [...new Set(msgs.filter((m) => isPrivate(m?.attachment_url))
    .map((m) => m.attachment_url.slice(ATTACHMENT_PREFIX.length)))];
  if (!keys.length) return msgs;
  let byKey = new Map();
  try {
    const { data, error } = await supabaseAdmin.storage.from(SUPPORT_BUCKET).createSignedUrls(keys, SIGN_TTL_S);
    if (error) throw error;
    byKey = new Map((data || []).map((d) => [d.path, d.signedUrl]));
  } catch (e) {
    console.error('support attachment signing failed', e.message);
  }
  return msgs.map((m) => (isPrivate(m?.attachment_url)
    ? { ...m, attachment_url: byKey.get(m.attachment_url.slice(ATTACHMENT_PREFIX.length)) || null }
    : m));
}

// One signed URL for a just-uploaded key (the composer's preview). null on failure.
async function signedUrl(key) {
  try {
    const { data, error } = await supabaseAdmin.storage.from(SUPPORT_BUCKET).createSignedUrl(key, SIGN_TTL_S);
    if (error) throw error;
    return data?.signedUrl || null;
  } catch (e) {
    console.error('support attachment signing failed', e.message);
    return null;
  }
}

// Internal notes (sender='note', audit M3) are agent-only. Host-facing reads and Tithi's
// history use the default, which excludes them; only admin reads pass includeNotes.
const listMessages = async (threadId, { includeNotes = false } = {}) => {
  let q = supabaseAdmin
    .from('support_messages')
    .select('*')
    .eq('thread_id', threadId);
  if (!includeNotes) q = q.neq('sender', 'note');
  const { data } = await q.order('created_at', { ascending: true });
  return signAttachments(data || []);
};

// Has a human agent already replied on this thread? Guards the one-time auto-intro
// so re-assigning / reopening never re-greets the customer.
async function hasAdminMessage(threadId) {
  const { data } = await supabaseAdmin
    .from('support_messages')
    .select('id')
    .eq('thread_id', threadId)
    .eq('sender', 'admin')
    .limit(1);
  return !!(data && data[0]);
}

// Best-effort persona snapshot on the thread (display-only). Isolated from the
// status write so that on a DB where agent_name doesn't exist yet (pre-v3.116)
// a failed update no-ops here and never blocks assign.
async function setAgentName(threadId, agentName) {
  if (!agentName) return;
  await supabaseAdmin.from('support_threads').update({ agent_name: agentName }).eq('id', threadId);
}

// Topic title = the host's first message, set once (audit B3). Best-effort: the
// subject only feeds the inbox label and the priority/team fallback.
async function setSubjectIfEmpty(threadId, text) {
  const subject = String(text || '').trim().slice(0, 80);
  if (!subject) return;
  await supabaseAdmin.from('support_threads').update({ subject }).eq('id', threadId).is('subject', null);
}

// Intake category (audit U3): drives priority + team in the admin inbox. Column
// added by v3.238; callers treat a failure as non-fatal until it is applied.
const CATEGORIES = require('../config/supportCategories');
async function setCategory(threadId, category) {
  if (!CATEGORIES.includes(category)) return;
  const { error } = await supabaseAdmin.from('support_threads').update({ category }).eq('id', threadId);
  if (error) throw error;
}

// The newest topic resolved in the last `days` days that the host hasn't rated —
// surfaced on their next Help visit so the CSAT strip is actually seen (audit B4).
// updated_at is the resolve time: nothing writes a resolved thread until it reopens.
async function getRecentUnratedResolved({ userId, guestPhone, days = 7 } = {}) {
  let q = supabaseAdmin
    .from('support_threads')
    .select('*')
    .eq('status', 'resolved')
    .is('rating', null)
    .gte('updated_at', new Date(Date.now() - days * 864e5).toISOString())
    .order('updated_at', { ascending: false })
    .limit(1);
  q = userId ? q.eq('user_id', userId) : q.eq('guest_phone', guestPhone || '');
  const { data, error } = await q;
  if (error) return null;
  return (data && data[0]) || null;
}

// Best-effort contact-reason stamp (analytics). Isolated from resolve() so a
// missing reason_code column (pre-v3.117) never blocks resolving a thread.
async function setReasonCode(threadId, reasonCode) {
  if (!reasonCode) return;
  await supabaseAdmin.from('support_threads').update({ reason_code: reasonCode }).eq('id', threadId);
}

// Post-resolution CSAT (1–5). Column exists since v3.115.
async function setRating(threadId, rating) {
  const r = Math.round(Number(rating));
  if (!(r >= 1 && r <= 5)) return null;
  const { data } = await supabaseAdmin.from('support_threads').update({ rating: r }).eq('id', threadId).select('*').single();
  return data || null;
}

// Lifecycle timestamps (audit M2, v3.240). Best-effort: a missing column (42703) or any
// other error is logged and swallowed so it can never fail the user action. Pass
// `onlyIfNull` (a column name) to write once and never overwrite.
async function stampThread(threadId, patch, onlyIfNull) {
  try {
    let q = supabaseAdmin.from('support_threads').update(patch).eq('id', threadId);
    if (onlyIfNull) q = q.is(onlyIfNull, null);
    const { error } = await q;
    if (error) console.warn('[support] lifecycle stamp skipped:', error.message);
  } catch (e) {
    console.warn('[support] lifecycle stamp failed:', e.message);
  }
}

/**
 * Persist a message, advance the thread (last_message_at + the OTHER side's unread),
 * then broadcast it. sender ∈ user|bot|admin|system|note. A 'note' is a pure annotation:
 * the row is inserted and returned, nothing else (no thread patch, unread, stamp or
 * broadcast: the host shares the thread channel).
 */
async function postMessage({ threadId, sender, senderId, senderName, body, attachmentUrl }) {
  const text = (body || '').trim();
  // A message must carry text OR an image — an empty one is meaningless.
  if (!text && !attachmentUrl) throw new Error('empty message');

  const row = { thread_id: threadId, sender, sender_id: senderId || null, sender_name: senderName || null, body: text };
  if (attachmentUrl) row.attachment_url = attachmentUrl;
  const { data: msg, error } = await supabaseAdmin
    .from('support_messages')
    .insert(row)
    .select('*')
    .single();
  if (error) throw error;
  if (sender === 'note') return msg;

  const thread = await getThread(threadId);
  const patch = { last_message_at: msg.created_at, updated_at: new Date().toISOString() };
  // Unread accrues to whoever is NOT the author. system messages notify no one.
  if (sender === 'user') patch.admin_unread = (thread?.admin_unread || 0) + 1;
  else if (sender === 'admin' || sender === 'bot') patch.user_unread = (thread?.user_unread || 0) + 1;
  await supabaseAdmin.from('support_threads').update(patch).eq('id', threadId);
  // First real human reply (the auto-intro on assign is not a reply) — set once.
  if (sender === 'admin' && !require('../config/supportAgents').isIntroMessage(text)) {
    await stampThread(threadId, { first_human_response_at: msg.created_at }, 'first_human_response_at');
  }

  const [out] = await signAttachments([msg]);
  await broadcast(threadId, 'message', out);
  return out;
}

// The agent's AI brief (audit M11, services/supportBrief.js). Deliberately NOT
// broadcast: the host's panel subscribes to the same thread channel. The admin pane's
// 5s thread poll picks it up. Throws on error (the caller logs and moves on).
async function setBrief(threadId, brief) {
  const { error } = await supabaseAdmin.from('support_threads')
    .update({ ai_brief: brief, ai_brief_at: new Date().toISOString() }).eq('id', threadId);
  if (error) throw error;
}

// Status transitions. Each broadcasts a `status` event so open panels update live.
// `onlyFrom` (optional status list) makes the write conditional: a thread no longer
// in one of those statuses is left untouched and null is returned (no broadcast).
async function setStatus(threadId, status, extra = {}, onlyFrom = null) {
  const patch = { status, updated_at: new Date().toISOString(), ...extra };
  let q = supabaseAdmin.from('support_threads').update(patch).eq('id', threadId);
  if (onlyFrom) q = q.in('status', onlyFrom);
  const { data } = onlyFrom ? await q.select('*').maybeSingle() : await q.select('*').single();
  if (onlyFrom && !data) return null;
  await broadcast(threadId, 'status', { status, ...extra });
  return data;
}

// Escalate to a human: flip to 'waiting', then (best-effort, never blocking) ring
// every open admin console over the `support:admin` channel AND email the team.
// Both callers — the manual "Talk to a human" button and Bolt's auto-handoff —
// route through here, so the alert lives in one place.
async function escalate(threadId, aiSummary) {
  const updated = await setStatus(threadId, 'waiting', aiSummary ? { ai_summary: aiSummary } : {});
  const t = updated || (await getThread(threadId));
  // First handoff time, set once — reopen resets sla_waiting_since, this never moves.
  await stampThread(threadId, { first_waiting_at: new Date().toISOString() }, 'first_waiting_at');
  // Ring + email ONLY during support hours — no point alerting a team that's offline
  // at 3am. Off-hours the thread just stays 'waiting', and sendWaitingDigest emails
  // it when the next window opens.
  if (t && supportHours.isOpen()) {
    broadcastTopic('support:admin', 'escalation', {
      thread_id: t.id, reference: t.reference, participant_type: t.participant_type, summary: aiSummary || null,
    });
    // Email: throttled per-thread so re-escalation of the same thread sends once.
    adminAlert({
      to: SUPPORT_EMAIL,
      subject: `Support escalation — ${t.reference}`,
      key: `support-escalation:${t.id}`,
      lines: [
        `${describeParticipant(t)} needs a human on support chat.`,
        aiSummary ? `Details: ${aiSummary}` : 'They asked to talk to a person.',
      ],
      link: adminChatLink(),
      category: 'Support Alert',
    }).catch(() => {});
  }
  return t;
}

// Has a person actually answered on this thread? The automatic "Assign to me" intro
// doesn't count (same rule as the SLA nudge). Decides where a reopened topic goes.
async function hasHumanReply(threadId) {
  const { isIntroMessage } = require('../config/supportAgents');
  const { data } = await supabaseAdmin
    .from('support_messages').select('body').eq('thread_id', threadId).eq('sender', 'admin');
  return (data || []).some((m) => !isIntroMessage(m.body));
}

// A host wrote again on a topic a person had resolved (audit B9): ring the admin
// station and email the team, naming the agent who owned it. In hours only, like
// escalate — off-hours the 'waiting' topic is in the next window's digest. Throttled
// per message, so a retry never double-sends.
async function alertReopen(t, messageId) {
  if (!t || !supportHours.isOpen()) return;
  broadcastTopic('support:admin', 'escalation', {
    thread_id: t.id, reference: t.reference, participant_type: t.participant_type, summary: 'Reopened by the customer', reopened: true,
  });
  await adminAlert({
    to: SUPPORT_EMAIL,
    subject: `Support reopened — ${t.reference}`,
    key: `support-reopen:${t.id}:${messageId}`,
    lines: [
      `${describeParticipant(t)} wrote again on a resolved conversation.`,
      t.agent_name ? `${t.agent_name} handled it — it's back in the queue as waiting.` : "It's back in the queue as waiting.",
    ],
    link: adminChatLink(),
    category: 'Support Alert',
  }).catch(() => {});
}

// The off-hours queue: one email listing every thread still 'waiting'. The scheduler
// (server.js, 'support-waiting-digest') runs this on the first tick of each window.
// ponytail: the 'waiting' status IS the queue, so no column or migration. Ceilings: a
// failed run is only retried by the next window's digest (Friday's waits until Monday),
// and a thread emailed in hours but still unanswered is listed again next morning. A
// notified_at column fixes both if either starts to matter.
async function sendWaitingDigest() {
  const threads = await listQueue({ filter: 'waiting' });
  // Open Tithi-widget escalations wait for a human too (empty on query error).
  const escalations = await require('./supportSlaNudge').listOpenEscalations();
  const count = threads.length + escalations.length;
  if (!count) return { sent: false, count };
  const plural = count === 1 ? 'thread' : 'threads';
  const oneLine = (s, fallback) => String(s || fallback).replace(/\s+/g, ' ').slice(0, 140);
  const result = await adminAlert({
    to: SUPPORT_EMAIL,
    subject: `${count} support ${plural} waiting for a human`,
    lines: [
      `${count} support ${plural} waiting as support hours open (${supportHours.LABEL}).`,
      ...threads.map((t) => `${t.reference}: ${describeParticipant(t)} · ${oneLine(t.ai_summary || t.last_message, 'Asked to talk to a person.')}`),
      ...escalations.map((e) => `${e.reference}: ${e.is_host ? 'Host' : 'Visitor'} (Tithi widget) · ${oneLine(e.summary || e.reason, 'Asked to talk to a person.')}`),
    ],
    link: adminChatLink(),
    category: 'Support Alert',
  });
  return { ...result, count };
}

const assign   = (threadId, adminId, onlyFrom = null) => setStatus(threadId, 'assigned', { assigned_admin: adminId || null }, onlyFrom);
const resolve  = async (threadId, rating) => {
  const t = await setStatus(threadId, 'resolved', rating ? { rating } : {});
  await stampThread(threadId, { resolved_at: new Date().toISOString() });
  return t;
};

// Zero the unread counter for one side after they've read the thread.
async function markRead(threadId, side) {
  const col = side === 'admin' ? 'admin_unread' : 'user_unread';
  await supabaseAdmin.from('support_threads').update({ [col]: 0 }).eq('id', threadId);
}

// Admin inbox. filter: 'waiting' (needs a human), 'mine' (assigned to me), 'all'.
const RESOLVED_PAGE = 50;
// Escape a user term for ilike (% _ \) and drop what breaks PostgREST's or() grammar (, ( ) " *).
const likeTerm = (s) => String(s).trim().slice(0, 80).replace(/[,()"*]/g, '').replace(/[\\%_]/g, '\\$&');

async function listQueue({ filter = 'waiting', adminId, q: term, page = 0 } = {}) {
  let q = supabaseAdmin.from('support_threads').select('*');
  if (filter === 'resolved') {
    const pg = Math.max(0, parseInt(page, 10) || 0);
    q = q.eq('status', 'resolved')
      .order('resolved_at', { ascending: false, nullsFirst: false })
      .order('updated_at', { ascending: false })
      .range(pg * RESOLVED_PAGE, pg * RESOLVED_PAGE + RESOLVED_PAGE - 1);
    const like = likeTerm(term || '');
    if (like) {
      const pat = `%${like}%`;
      const { data: ppl } = await supabaseAdmin.from('profiles').select('id').ilike('name', pat).limit(50);
      const ids = (ppl || []).map((p) => p.id);
      q = q.or([`reference.ilike.${pat}`, `subject.ilike.${pat}`, ...(ids.length ? [`user_id.in.(${ids.join(',')})`] : [])].join(','));
    }
  } else {
    q = q.order('last_message_at', { ascending: false, nullsFirst: false }).limit(100);
    if (filter === 'waiting') q = q.eq('status', 'waiting');
    else if (filter === 'mine') q = q.eq('assigned_admin', adminId || '').neq('status', 'resolved');
    else q = q.neq('status', 'resolved'); // 'all' open threads
  }
  const { data } = await q;
  const threads = data || [];

  // Attach each thread's latest message body for the queue preview line. One
  // query for all threads; newest-per-thread wins. Best-effort — never blocks.
  const ids = threads.map((t) => t.id);
  if (ids.length) {
    const { data: msgs } = await supabaseAdmin
      .from('support_messages')
      .select('thread_id, body, created_at')
      .in('thread_id', ids)
      .neq('sender', 'note') // internal notes never become the preview or the waiting-digest line
      .order('created_at', { ascending: false });
    const latest = {};
    (msgs || []).forEach((m) => { if (!latest[m.thread_id] && m.body) latest[m.thread_id] = m.body; });
    threads.forEach((t) => { t.last_message = latest[t.id] || null; });
  }
  return threads;
}

module.exports = {
  SUPPORT_BUCKET, ATTACHMENT_PREFIX, signedUrl, setBrief, findActiveThread, importMessages,
  refFrom, broadcast, createThread, getOrCreateOpenThread, getOpenThread, unreadSummary, getThread, listThreads, listMessages,
  hasAdminMessage, setAgentName, setReasonCode, setRating,
  CATEGORIES, setSubjectIfEmpty, setCategory, getRecentUnratedResolved, hasHumanReply, alertReopen,
  postMessage, stampThread, setStatus, escalate, sendWaitingDigest, assign, resolve, markRead, listQueue,
};
