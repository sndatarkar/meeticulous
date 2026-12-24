'use strict';

// Host/guest side of support chat. Auth is the normal `protect` bearer JWT; a
// participant may only touch their own thread. Live delivery is via the service's
// broadcast — this controller is plain REST (send + history), the app's usual shape.

const { safeError } = require('../utils/httpError');
const supportHours = require('../utils/supportHours');
const chat = require('../services/supportChatService');
const { supportThreadTopic } = require('../utils/notifChannel');
const SUPPORT_CATEGORIES = require('../config/supportCategories');
const bot = require('../services/botService');
const supportActions = require('../services/supportActions');
const supportContext = require('../services/supportContextService');
const { isFeatureEnabled } = require('../services/featureFlags');
// NOTE: config/supabase + uploadController are required LAZILY inside
// uploadAttachment (below), not at module top. config/supabase throws on load
// when SUPABASE_SERVICE_ROLE_KEY is absent (the unit-test env), which would take
// down every support suite that requires this controller. The attachment handler
// is the only place they're needed, so pay that cost only when it actually runs.

// The turns before `messageId`, oldest first, so a follow-up keeps its context. Cut at
// the message itself (not "the last row"): a customer can double-send while Tithi is
// still answering. Only customer + Tithi turns: system banners aren't conversation and
// a teammate's reply must not be replayed to the model as Tithi's own words. Best-effort,
// like the context lookup — on failure Tithi answers without history.
// ponytail: listMessages reads the whole thread; threads are short. Add a limit if not.
async function recentThreadHistory(threadId, messageId) {
  try {
    const all = await chat.listMessages(threadId);
    const cut = all.findIndex((m) => m.id === messageId);
    return all.slice(0, Math.max(cut, 0))
      .filter((m) => (m.sender === 'user' || m.sender === 'bot') && m.body)
      .map((m) => ({ role: m.sender === 'bot' ? 'assistant' : 'user', content: m.body }));
  } catch (e) {
    console.error('support history lookup failed', threadId, e.message);
    return [];
  }
}

// Bolt auto-reply. Fired after the user's message is stored, ONLY while the thread
// is still bot-handled (status 'bot') — once a human takes over ('waiting'/'assigned')
// Bolt stays silent. Fire-and-forget: the HTTP response already returned, and the
// bot's answer reaches the client over the thread's realtime broadcast. Never throws.
// Posted when Bolt errors or returns nothing, so a host is never left watching a
// typing indicator that never resolves (audit B7).
const BOT_FALLBACK = "I couldn't answer that one. Tap 'Talk to a person' and the team will pick it up.";

async function botAutoReply(thread, question, messageId) {
  // Set once a bot message lands for this turn — after that a later failure (e.g. in
  // escalate) must not add a second, contradictory "couldn't answer" message.
  let posted = false;
  const say = async (body) => {
    await chat.postMessage({ threadId: thread.id, sender: 'bot', senderName: 'Tithi', body });
    posted = true;
  };
  try {
    const identity = { userId: thread.user_id, guestPhone: thread.guest_phone, isHost: thread.participant_type === 'host' };

    // Self-service actions. When the agentic tool-loop (bot_tool_loop) is ON, askBot owns
    // actions behind a confirmation gate, so this legacy INSTANT regex path is skipped —
    // otherwise it would fire a resend before the bot ever got to ask "want me to?".
    // OFF = legacy behaviour: detect the resend intent by regex and DO it immediately.
    const toolLoopOn = await isFeatureEnabled('bot_tool_loop');
    if (!toolLoopOn) {
      const action = supportActions.detectAction(question);
      if (action && (thread.user_id || thread.guest_phone)) {
        let msg;
        try {
          const r = await supportActions.runAction(action, identity);
          msg = r.message;
        } catch (e) {
          console.error('support action failed', action, thread?.id, e.message);
          msg = "I hit a snag doing that just now. Tap 'Talk to a person' and a teammate will sort it out.";
        }
        if (msg) {
          await say(msg);
          return; // handled — skip the FAQ bot
        }
      }
    }

    // AUTHENTICATED context: the thread is tied to a verified user_id / guest_phone,
    // so Bolt may answer this person's own booking/plan/KYC/payout questions from real
    // state. Best-effort — a lookup failure just means Bolt answers without it.
    let ctx = null;
    try {
      ctx = await supportContext.getSupportContext({
        userId: thread.user_id || null,
        phone: thread.guest_phone || null,
        isHost: thread.participant_type === 'host',
      });
    } catch (e) { console.error('support context lookup failed', thread?.id, e.message); }

    const history = await recentThreadHistory(thread.id, messageId);
    const out = await bot.askBot({ question, sessionRef: thread.reference, context: ctx, identity, history });
    if (!out || !String(out.answer || '').trim()) { await say(BOT_FALLBACK); return; }
    await say(out.answer);
    // Bolt couldn't answer confidently → hand to a human (flips the banner to 'waiting').
    if (out.escalate) await chat.escalate(thread.id, out.summary || question);
  } catch (e) {
    console.error('bolt auto-reply failed', thread?.id, e.message);
    if (!posted) await say(BOT_FALLBACK).catch(() => {});
  }
}

// `protect` only attaches { id, email } to req.user — never is_host — so the old
// `req.user.is_host ? 'host' : 'guest'` stamped EVERY thread 'guest', making Bolt
// tell hosts "you're a guest". Resolve the real flag from the profile instead.
// Lazy require of config/supabase mirrors uploadAttachment (it throws on load in the
// test env when the service-role key is absent). Fails soft to 'guest'.
async function resolveParticipantType(userId) {
  if (!userId) return 'guest';
  try {
    const { supabaseAdmin } = require('../config/supabase');
    const { data } = await supabaseAdmin.from('profiles').select('is_host').eq('id', userId).maybeSingle();
    return data?.is_host ? 'host' : 'guest';
  } catch (_) { return 'guest'; }
}

// The agent's AI brief is internal — never sent to the host's panel. `channel` is the
// secret live topic of the thread: only ever send it to the thread's owner.
const hostView = (t) => {
  if (!t) return t;
  const { ai_brief, ai_brief_at, ...rest } = t; // eslint-disable-line no-unused-vars
  return { ...rest, channel: supportThreadTopic(t.id) };
};

// A participant owns a thread if the user_id matches, or (guest, no profile) the phone.
const owns = (thread, user) =>
  !!thread && (
    (thread.user_id && thread.user_id === user?.id) ||
    (!!thread.guest_phone && thread.guest_phone === user?.phone)
  );

// GET /api/support/thread — the caller's current topic, or null. Never creates one
// (audit B5: opening Help used to mint an empty thread on every visit); the client
// shows the greeting locally and the first send creates the topic. With nothing
// open, a topic resolved in the last 7 days and not yet rated is returned so the
// CSAT strip is seen (B4) — sending on it reopens it like any resolved topic.
const getMyThread = async (req, res) => {
  try {
    const who = { userId: req.user?.id, guestPhone: req.user?.phone };
    const thread = (await chat.getOpenThread(who))
      || (await chat.getRecentUnratedResolved({ ...who, days: 7 }));
    if (!thread) return res.json({ thread: null, messages: [] });
    await chat.markRead(thread.id, 'user');
    res.json({ thread: hostView(thread), messages: await chat.listMessages(thread.id) });
  } catch (e) { safeError(res, e); }
};

// GET /api/support/threads — all of the caller's topics for the switcher (never
// creates one). Newest activity first.
const listThreads = async (req, res) => {
  try {
    const threads = await chat.listThreads({ userId: req.user?.id, guestPhone: req.user?.phone });
    res.json({ threads: (threads || []).map(hostView) });
  } catch (e) { safeError(res, e); }
};

// POST /api/support/thread/new  { body?, attachment_url? } — open a fresh topic.
// With a body this IS the host's first message (lazy topics, audit B5): the thread
// and its first message are created in one call, so Tithi answers and the subject is
// set exactly as on any later send. Without a body it's an empty topic (the client
// uses that only to get an id for a first-message image upload).
const startTopic = async (req, res) => {
  try {
    const participantType = await resolveParticipantType(req.user?.id);
    const thread = await chat.createThread({
      participantType, userId: req.user?.id, guestPhone: req.user?.phone,
    });
    // Text only: an attachment must point into this topic, and no upload can target
    // a topic before it exists (an image-first send creates an empty topic first).
    const hasFirst = String(req.body?.body || '').trim();
    const msg = hasFirst ? await postHostMessage(thread, req) : null;
    res.status(201).json({ thread: hostView(thread), messages: msg ? [msg] : [] });
    if (msg) afterHostMessage(thread, msg);
  } catch (e) { safeError(res, e); }
};

// GET /api/support/thread/:id/messages
const getMessages = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    await chat.markRead(thread.id, 'user');
    res.json({ thread: hostView(thread), messages: await chat.listMessages(thread.id) });
  } catch (e) { safeError(res, e); }
};

// A send may only attach an upload made to THIS thread (audit B11): the stored
// `support://<threadId>/<key>` form. Anything else — a public URL, another thread's
// key, a path with "..", a signed URL echoed back — is dropped, never stored.
function ownAttachment(thread, url) {
  const prefix = `support://${thread.id}/`;
  if (typeof url !== 'string' || !url.startsWith(prefix)) return undefined;
  const rest = url.slice(prefix.length);
  return /^[\w.-]+$/.test(rest) && !rest.includes('..') ? url : undefined;
}

// One host turn, shared by the first send (startTopic) and every later send.
// Reopens a resolved topic, posts the message, and titles the topic from it.
async function postHostMessage(thread, req) {
  // Messaging a resolved thread reopens it — otherwise the message posts into a
  // thread the admin queue hides, and it's lost. If a person had answered, it goes
  // back to the team as 'waiting' with its agent kept (assigned_admin untouched, so
  // it's in their "Mine") and the clock restarted (audit B9). A bot-only topic goes
  // back to Tithi, who can re-escalate if needed.
  let reopenedToTeam = false;
  if (thread.status === 'resolved') {
    reopenedToTeam = await chat.hasHumanReply(thread.id).catch(() => false);
    if (reopenedToTeam) {
      await chat.setStatus(thread.id, 'waiting', { sla_waiting_since: new Date().toISOString() });
      thread.status = 'waiting';
      // Reopen lifecycle (audit M2) — best-effort, off the reply path.
      Promise.resolve().then(() => chat.stampThread(thread.id, {
        reopened_at: new Date().toISOString(), reopen_count: (thread.reopen_count || 0) + 1,
      })).catch(() => {});
    } else {
      await chat.setStatus(thread.id, 'bot');
      thread.status = 'bot';
    }
  }
  // The host spoke: re-arm the silent-chat nudge (audit M6). Best-effort, off the reply path.
  if (thread.nudged_at) {
    Promise.resolve().then(() => chat.stampThread(thread.id, { nudged_at: null })).catch(() => {});
  }
  const msg = await chat.postMessage({
    threadId: thread.id, sender: 'user',
    senderId: req.user?.id, senderName: req.user?.name,
    body: req.body?.body, attachmentUrl: ownAttachment(thread, req.body?.attachment_url),
  });
  if (reopenedToTeam) {
    Promise.resolve().then(() => chat.alertReopen(thread, msg?.id)).catch(() => {});
    // Fresh AI brief for the agent picking it back up (audit M11). Lazy, best-effort.
    Promise.resolve().then(() => require('../services/supportBrief').refreshBrief(thread)).catch(() => {});
  }
  // Best-effort and off the reply path: a failed title write never fails the send.
  if (msg?.body) Promise.resolve().then(() => chat.setSubjectIfEmpty(thread.id, msg.body)).catch(() => {});
  return msg;
}

// After the response: Bolt answers while the thread is still bot-handled. Skipped
// when the turn is an image with no text (nothing for Bolt to answer).
function afterHostMessage(thread, msg) {
  if (thread.status === 'bot' && msg?.body) botAutoReply(thread, msg.body, msg.id);
}

// POST /api/support/thread/:id/messages  { body }
const sendMessage = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    const msg = await postHostMessage(thread, req);
    res.status(201).json(msg);
    afterHostMessage(thread, msg);
  } catch (e) { safeError(res, e); }
};

// POST /api/support/thread/:id/attachment — upload a screenshot/image for a
// message (field "image"). Any thread OWNER may upload (guests included — unlike
// /upload/image which is host/admin-only), so it lives here, not in uploadController.
// Content is sniffed by magic bytes; only JPG/PNG/WEBP pass. Returns { path, url }.
const uploadAttachment = async (req, res) => {
  try {
    // Lazy require: keep config/supabase off the module-load path (see note up top).
    const { supabaseAdmin } = require('../config/supabase');
    const { sniffImage } = require('./uploadController');
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    if (!req.file) return res.status(400).json({ message: 'No file provided' });
    const sniffed = sniffImage(req.file.buffer);
    if (!sniffed) return res.status(400).json({ message: 'File must be a JPG, PNG, or WEBP image.' });
    // Private bucket (audit B11): hosts send bank/KYC screenshots here. The client
    // sends `path` back with the message; `url` is a 1-hour signed preview.
    const rand = Math.random().toString(36).slice(2, 8);
    const key = `${thread.id}/${Date.now()}_${rand}${sniffed.ext}`;
    const { error } = await supabaseAdmin.storage
      .from(chat.SUPPORT_BUCKET || 'support').upload(key, req.file.buffer, { contentType: sniffed.mime, upsert: false });
    if (error) return safeError(res, error, 500, 'Upload failed. Please try again.');
    res.json({ path: `support://${key}`, url: await chat.signedUrl(key) });
  } catch (e) { safeError(res, e); }
};

// POST /api/support/thread/:id/escalate  { summary } — hand off to a human. The
// client collects a detailed problem description first (best-in-class intake), so
// the team opens the thread with context instead of a cold "user wants help".
const escalateThread = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    // Already handed off: a double-tap / retry must not post a second note or re-escalate.
    if (thread.status === 'waiting' || thread.status === 'assigned') {
      return res.json({ thread: hostView(thread), open: supportHours.isOpen() });
    }
    const summary = (req.body?.summary || '').trim() || null;
    // Intake category (audit U3) → priority + team in the inbox. Best-effort: an
    // unknown value is ignored and a write failure (pre-v3.238) never blocks the handoff.
    if (SUPPORT_CATEGORIES.includes(req.body?.category)) {
      await chat.setCategory(thread.id, req.body.category).catch((e) => console.error('support category write failed', thread.id, e.message));
    }
    const open = supportHours.isOpen();
    // Honest expectation-setting: a live handoff in hours, a logged ticket after.
    const note = open
      ? 'Thanks — connecting you to the Meeticulous team. Someone will reply here shortly.'
      : `Thanks — our team is offline right now (${supportHours.LABEL}). Your ticket ${thread.reference} is logged and we'll reply here as soon as we're back. Tithi can still help meanwhile.`;
    await chat.postMessage({ threadId: thread.id, sender: 'system', body: note });
    const updated = await chat.escalate(thread.id, summary);
    res.json({ thread: hostView(updated), open });
  } catch (e) { safeError(res, e); }
};

// GET /api/support/hours — is live support open now? Drives the client's
// "Talk to a person" vs "Raise a ticket" copy, plus the honest wait: the reply
// target in hours, and when the team is next on off-hours.
const hours = (req, res) => res.json({
  open: supportHours.isOpen(),
  label: supportHours.LABEL,
  next_open: supportHours.nextOpen().toISOString(),
  next_open_label: supportHours.nextOpenLabel(),
  reply_target_label: supportHours.REPLY_TARGET_LABEL,
});

// GET /api/support/unread — the caller's unread reply count for a sidebar/tab
// badge. Read-only: never creates a thread. { count, thread_id, channel }.
const unread = async (req, res) => {
  try {
    const summary = await chat.unreadSummary({ userId: req.user?.id, guestPhone: req.user?.phone });
    res.json({ ...summary, channel: summary.thread_id ? supportThreadTopic(summary.thread_id) : null });
  } catch (e) { safeError(res, e); }
};

// POST /api/support/thread/:id/rating  { rating: 1..5 } — post-resolution CSAT.
const rateThread = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    if (thread.status !== 'resolved') return res.status(409).json({ message: 'You can rate a conversation once it is resolved.' });
    const updated = await chat.setRating(thread.id, req.body?.rating);
    if (!updated) return res.status(400).json({ message: 'Rating must be 1–5.' });
    res.json({ thread: hostView(updated) });
  } catch (e) { safeError(res, e); }
};

// POST /api/support/thread/:id/read
const markRead = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!owns(thread, req.user)) return res.status(404).json({ message: 'Thread not found' });
    await chat.markRead(thread.id, 'user');
    res.json({ ok: true });
  } catch (e) { safeError(res, e); }
};

module.exports = { getMyThread, listThreads, startTopic, getMessages, sendMessage, escalateThread, rateThread, markRead, unread, hours, botAutoReply, uploadAttachment };
