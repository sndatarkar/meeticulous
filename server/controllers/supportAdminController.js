'use strict';

// Admin/support side of support chat — the ops console. Gated by requireAdmin
// (support.view for reads, support.assign for writes) on the isolated admin token.

const firstNameOf = require('../utils/firstName');
const { safeError } = require('../utils/httpError');
const chat = require('../services/supportChatService');
const { supportThreadTopic, supportStationTopic } = require('../utils/notifChannel');
const context = require('../services/supportContextService');
const { personaFor, introMessage } = require('../config/supportAgents');
const { REASONS, isManualReason } = require('../config/supportReasons');
const { computeInsights } = require('../services/supportInsightsService');
const notify = require('../services/supportNotify');
const { supabaseAdmin } = require('../config/supabase');

// Real admin id — used for attribution, the 'mine' filter, and audit. Never shown
// to the customer.
const adminId = (req) => req.admin?.id || req.admin?.email || 'admin';
// Customer-facing display name: the warm support persona for this admin.
const persona = (req) => personaFor(req.admin?.email, req.admin?.name);

const firstName = (full) => firstNameOf(full) || null;

// GET /api/admin/support/queue?filter=waiting|mine|all|resolved&q=&page=
const queue = async (req, res) => {
  try {
    const threads = await chat.listQueue({ filter: req.query?.filter || 'waiting', adminId: adminId(req), q: req.query?.q, page: req.query?.page });
    res.json({ threads });
  } catch (e) { safeError(res, e); }
};

// GET /api/admin/support/channel — the live topic that rings on a new escalation.
const channel = (_req, res) => res.json({ topic: supportStationTopic() });

// GET /api/admin/support/thread/:id
const getThread = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    // ?peek=1: a live load in a background tab. Nobody read it, so the team keeps the badge.
    if (!req.query?.peek) await chat.markRead(thread.id, 'admin');
    res.json({
      thread: { ...thread, channel: supportThreadTopic(thread.id) },
      messages: await chat.listMessages(thread.id, { includeNotes: true }),
    });
  } catch (e) { safeError(res, e); }
};

// GET /api/admin/support/thread/:id/context — the customer's live record for the
// conversation rail (profile, recent bookings, host activation/KYC-status/payout).
const threadContext = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    const ctx = await context.getSupportContext({
      userId: thread.user_id || null,
      phone: thread.guest_phone || null,
      isHost: thread.participant_type === 'host',
      currentThreadId: thread.id,
    });
    res.json({ context: ctx });
  } catch (e) { safeError(res, e); }
};

// POST /api/admin/support/thread/:id/reply  { body } — replying also claims an
// unassigned/waiting thread for this admin (persona snapshot stored for the inbox).
const reply = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    if (thread.status === 'waiting' || thread.status === 'bot') {
      await chat.assign(thread.id, adminId(req));
      await chat.setAgentName(thread.id, persona(req));
    }
    const msg = await chat.postMessage({
      threadId: thread.id, sender: 'admin',
      senderId: adminId(req), senderName: persona(req),
      body: req.body?.body,
    });
    // Tell the customer (bell + email). Fire-and-forget: never delays or fails the reply.
    notify.notifyHostOfReply(thread, msg).catch(() => {});
    res.status(201).json(msg);
  } catch (e) { safeError(res, e); }
};

// POST /api/admin/support/thread/:id/note  { body } — an internal note, visible to
// agents only (never broadcast, never sent to the host). Needs migration v3.241.
const note = async (req, res) => {
  try {
    const text = String(req.body?.body || '').trim();
    if (!text || text.length > 4000) return res.status(400).json({ message: 'A note must be 1–4000 characters.' });
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    const message = await chat.postMessage({
      threadId: thread.id, sender: 'note',
      senderId: adminId(req), senderName: persona(req),
      body: text,
    });
    res.status(201).json({ message });
  } catch (e) {
    if (e?.code === '23514') return res.status(409).json({ message: 'Internal notes need migration v3.241.' });
    safeError(res, e);
  }
};

// POST /api/admin/support/thread/:id/assign — the "Assign to me" ritual. Claims the
// thread AND posts a one-time warm intro so the customer isn't left in silence while
// the agent reads context. No 4-digit code: the admin JWT already identifies them.
const assign = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });

    const name = persona(req);
    const updated = await chat.assign(thread.id, req.body?.admin_id || adminId(req));
    await chat.setAgentName(thread.id, name);

    // One-time intro — only if no human has replied yet (re-assign never re-greets).
    if (!(await chat.hasAdminMessage(thread.id))) {
      let customerFirst = null;
      try {
        const ctx = await context.getSupportContext({
          userId: thread.user_id || null,
          phone: thread.guest_phone || null,
          isHost: thread.participant_type === 'host',
        });
        customerFirst = firstName(ctx?.profile?.name);
      } catch { /* context is a nicety here — intro still goes out without a name */ }
      await chat.postMessage({
        threadId: thread.id, sender: 'admin',
        senderId: adminId(req), senderName: name,
        body: introMessage(name, customerFirst),
      });
    }
    res.json({ thread: updated });
    // AI brief for the agent (audit M11) — after the response, never blocking it.
    // Lazy require keeps the bot stack off this module's load path.
    Promise.resolve().then(() => require('../services/supportBrief').refreshBrief(updated || thread))
      .catch((e) => console.error('support brief on assign failed', thread.id, e.message));
  } catch (e) { safeError(res, e); }
};

// Best-effort internal note: the action it records must succeed even before
// migration v3.241 lands (the CHECK then rejects sender 'note').
const softNote = async (threadId, req, body) => {
  try {
    await chat.postMessage({ threadId, sender: 'note', senderId: adminId(req), senderName: persona(req), body });
  } catch (e) { console.warn('support note skipped', threadId, e?.code || e.message); }
};

// GET /api/admin/support/agents — active admins, named by their support persona.
const agents = async (_req, res) => {
  try {
    const { data } = await supabaseAdmin.from('admin_users').select('id, email, name').eq('is_active', true);
    // `name` is the customer-facing persona; `label` is admin-only and always unique
    // (several admins can share the "Support Team" fallback persona).
    res.json({ agents: (data || []).map((a) => ({
      id: a.id, email: a.email, name: personaFor(a.email, a.name),
      label: `${a.name || personaFor(a.email, a.name)} · ${a.email}`,
    })) });
  } catch (e) { safeError(res, e); }
};

// POST /api/admin/support/thread/:id/transfer  { adminId } — hand an open chat to
// another agent. No intro: the customer is already mid-conversation.
const transfer = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    if (thread.status === 'resolved') return res.status(409).json({ message: 'This conversation is resolved.' });
    const to = req.body?.adminId;
    const { data: target } = to
      ? await supabaseAdmin.from('admin_users').select('id, email, name').eq('id', to).eq('is_active', true).maybeSingle()
      : { data: null };
    if (!target || target.id === thread.assigned_admin) return res.status(400).json({ message: 'Pick a different agent.' });
    const toName = personaFor(target.email, target.name);
    const updated = await chat.assign(thread.id, target.id, ['waiting', 'assigned']);
    if (!updated) return res.status(409).json({ message: "This conversation isn't open for transfer." }); // resolved (or back with the bot) since we read it
    await chat.setAgentName(thread.id, toName);
    await softNote(thread.id, req, `Transferred from ${thread.agent_name || persona(req)} to ${toName}.`);
    res.json({ thread: { ...updated, agent_name: toName } });
    Promise.resolve().then(() => require('../services/supportBrief').refreshBrief(updated || thread))
      .catch((e) => console.error('support brief on transfer failed', thread.id, e.message));
  } catch (e) { safeError(res, e); }
};

// POST /api/admin/support/thread/:id/unassign — back to the waiting queue. The
// v3.191 trigger won't restart the SLA clock for assigned→waiting, so we do.
const unassign = async (req, res) => {
  try {
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    if (thread.status !== 'assigned') return res.status(409).json({ message: 'This conversation is not assigned.' });
    const updated = await chat.setStatus(thread.id, 'waiting', { assigned_admin: null, sla_waiting_since: new Date().toISOString() }, ['assigned']);
    if (!updated) return res.status(409).json({ message: 'This conversation is not assigned.' }); // changed since we read it
    await softNote(thread.id, req, `Unassigned by ${persona(req)} — back in the queue.`);
    res.json({ thread: updated });
  } catch (e) { safeError(res, e); }
};

// POST /api/admin/support/thread/:id/resolve  { reason_code }
const resolve = async (req, res) => {
  try {
    const rc = req.body?.reason_code;
    if (!isManualReason(rc)) return res.status(400).json({ message: 'A valid reason code is required to resolve' });
    const thread = await chat.getThread(req.params.id);
    if (!thread) return res.status(404).json({ message: 'Thread not found' });
    // Never close on the host's unanswered message by accident (audit B9): if the
    // last real turn is theirs, ask the agent to confirm (client re-sends force:true).
    // Tithi or an agent having the last word doesn't block; system notes are skipped.
    if (req.body?.force !== true) {
      const turns = (await chat.listMessages(thread.id)).filter((m) => ['user', 'admin', 'bot'].includes(m.sender));
      if (turns.length && turns[turns.length - 1].sender === 'user') {
        return res.status(409).json({ code: 'HOST_SPOKE_LAST', message: 'The host spoke last. Resolve anyway?' });
      }
    }
    await chat.setReasonCode(thread.id, rc); // best-effort, never blocks resolve
    await chat.postMessage({ threadId: thread.id, sender: 'system', body: 'This conversation was marked resolved.' });
    const updated = await chat.resolve(thread.id);
    notify.notifyHostResolved(thread).catch(() => {});
    res.json({ thread: updated });
  } catch (e) { safeError(res, e); }
};

// GET /api/admin/support/insights?days=30 — support-as-product-intelligence.
// Aggregation lives in supportInsightsService (shared with the weekly digest).
const insights = async (req, res) => {
  try {
    res.json(await computeInsights(req.query?.days));
  } catch (e) { safeError(res, e); }
};

// GET /api/admin/support/reasons — the taxonomy for the resolve/close picker.
const reasons = (_req, res) => res.json({ reasons: REASONS.filter((r) => r.type !== 'auto') });

module.exports = { channel, queue, getThread, threadContext, reply, note, assign, transfer, unassign, agents, resolve, insights, reasons };
