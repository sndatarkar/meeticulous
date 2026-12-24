'use strict';
// Widget handoffs into Help chat (audit A3/U4). When a LOGGED-IN user asks the website
// Tithi widget for a person, the handoff becomes a normal support_threads topic: one
// inbox and one reply box for the team, and the reply reaches the user in their Help
// chat with the bell + email (P0). Anonymous visitors keep the bot_escalations path.
//
// Returns the widget ack, or null when the caller must use the old path — not logged
// in, no boolean is_host (profile lookup failed), or any failure before the topic is
// escalated. The caller falls back on null: a duplicate record beats a lost handoff.

const chat = require('./supportChatService');

const HANDOFF_NOTE = 'Handed over from the website chat.';
const TRANSCRIPT_TURNS = 12;

const chatUrl = (isHost, threadId) =>
  `${process.env.CLIENT_URL || 'https://meeticulous.com'}/${isHost ? 'dashboard/chat' : 'user/chat'}?thread=${threadId}`;

async function ownsConversation(conversationId, userId) {
  if (!conversationId || !userId) return false;
  const { supabaseAdmin } = require('../config/supabase');
  const { data, error } = await supabaseAdmin
    .from('bot_conversations').select('session_ref').eq('id', conversationId).maybeSingle();
  return !error && data?.session_ref === userId;
}

async function routeWidgetHandoff({ identity, conversationId, question, summary = null }) {
  if (!identity?.logged_in || !identity.user_id || typeof identity.is_host !== 'boolean') return null;
  const q = String(question || '').trim();
  const ack = (t) => ({
    reference: t.reference, escalationId: null, channel: 'chat', contact: null,
    chatUrl: chatUrl(identity.is_host, t.id),
  });
  try {
    // Already with the team (waiting/assigned): add the question there rather than
    // opening a second topic — this is the dedupe for repeated escalate signals.
    const active = await chat.findActiveThread({ userId: identity.user_id });
    if (active) {
      if (q) {
        await chat.postMessage({ threadId: active.id, sender: 'user', senderId: identity.user_id, senderName: identity.name || null, body: q });
      }
      return ack(active);
    }

    const thread = await chat.createThread({
      participantType: identity.is_host ? 'host' : 'guest', userId: identity.user_id, guestPhone: null,
      subject: q ? q.slice(0, 80) : null,
    });
    // The widget conversation, so the agent sees what was said. Best-effort: a failed
    // copy still hands over (the intake line carries the question).
    try {
      // Only the caller's own widget conversation: the id comes from the client, and
      // a copied transcript becomes readable in their Help chat.
      if (!(await ownsConversation(conversationId, identity.user_id))) throw new Error('conversation not owned');
      const { getRecentMessages } = require('./botService'); // lazy: heavy bot stack
      const history = await getRecentMessages(conversationId, TRANSCRIPT_TURNS);
      const rows = history.filter((m) => m.content).map((m) => (m.role === 'assistant'
        ? { sender: 'bot', sender_name: 'Tithi', body: m.content, created_at: m.created_at }
        : { sender: 'user', sender_name: identity.name || null, body: m.content, created_at: m.created_at }));
      if (rows.length) await chat.importMessages(thread.id, rows);
    } catch (e) {
      console.error('widget handoff transcript copy failed', thread.id, e.message);
    }
    await chat.postMessage({ threadId: thread.id, sender: 'system', body: HANDOFF_NOTE });
    // escalate() can come back without reaching 'waiting' (a status write that failed
    // silently). Then the topic is outside the queue, SLA and digest: fall back.
    const escalated = await chat.escalate(thread.id, summary || q || null);
    if (escalated?.status !== 'waiting') throw new Error(`escalate left status ${escalated?.status}`);
    return ack(thread);
  } catch (e) {
    console.error('widget handoff routing failed', e.message);
    return null;
  }
}

module.exports = { routeWidgetHandoff, HANDOFF_NOTE };
