'use strict';
// AI brief for the agent (audit M11). On "Assign to me" and when a topic is reopened
// to the team, a 4-line brief is written to support_threads.ai_brief so the agent
// doesn't read 15 host + Tithi turns before the first reply. Budget-gated Haiku, the
// same path as the widget-escalation summary (services/bot/escalationService.js).
//
// Privacy: the transcript goes through redactPii, and account context is reduced to
// non-PII facts (kind, plan, flags, booking status) — never a name, email, phone,
// guest or service name, or an amount. Best-effort throughout: any failure means no
// brief, and the inbox keeps showing the intake line. Never throws.

const anthropicClient = require('./ai/anthropicClient');
const botBudget = require('../lib/botBudget');
const { aiExtrasEnabled } = require('../lib/aiExtras');
const chat = require('./supportChatService');
const context = require('./supportContextService');

const BRIEF_MAX_TOKENS = 220;
const BRIEF_MESSAGES = 40;
// 'note' = internal agent notes; the brief is agent-facing only, so it reads them too.
const SPEAKER = { user: 'Customer', bot: 'Tithi', admin: 'Agent', note: 'Internal note' };

const SYSTEM =
  'You brief a support agent who is about to take over a customer conversation. ' +
  'Write exactly 4 lines, in this order and with these labels:\n' +
  'Issue: <what is wrong, one sentence>\n' +
  'Tithi tried: <what the AI assistant already said or tried, or "nothing yet">\n' +
  'Account: <only the account facts given that matter here, or "unknown">\n' +
  'They want: <the outcome the customer is asking for>\n' +
  'Use ONLY what is given. Never invent account details, dates or amounts. No preamble.';

const yn = (v) => (v ? 'yes' : 'no');

// Non-PII facts only. Anything absent is simply left out.
function accountFacts(ctx) {
  if (!ctx) return 'none available';
  const f = [`kind: ${ctx.kind || 'unknown'}`];
  const p = ctx.profile || {};
  if (p.plan) f.push(`plan: ${p.plan}`);
  if (typeof p.isVerified === 'boolean') f.push(`verified: ${yn(p.isVerified)}`);
  if (typeof p.onboardingCompleted === 'boolean') f.push(`onboarding done: ${yn(p.onboardingCompleted)}`);
  const b = ctx.bookings || [];
  f.push(`recent bookings: ${b.length}`);
  if (b[0]) f.push(`latest booking: ${b[0].status || 'unknown'}, payment ${b[0].payment_status || 'unknown'}`);
  const h = ctx.host;
  if (h) {
    if (typeof h.listingActive === 'boolean') f.push(`active listing: ${yn(h.listingActive)}`);
    if (h.kyc) f.push(`KYC: ${h.kyc.status}${h.kyc.activation ? ` (payout activation ${h.kyc.activation})` : ''}`);
    if (typeof h.payoutLinked === 'boolean') f.push(`payout account linked: ${yn(h.payoutLinked)}`);
  }
  return f.join('\n');
}

async function generateBrief(thread) {
  try {
    if (!thread || !aiExtrasEnabled() || !anthropicClient.isConfigured()) return null;
    // Lazy: botService pulls the whole bot stack (and config/supabase) on load.
    const { redactPii } = require('./botService');
    const msgs = (await chat.listMessages(thread.id, { includeNotes: true }))
      .filter((m) => SPEAKER[m.sender] && m.body)
      .slice(-BRIEF_MESSAGES);
    const transcript = msgs.map((m) => `${SPEAKER[m.sender]}: ${redactPii(m.body)}`).join('\n') || '(no messages)';
    let ctx = null;
    try {
      ctx = await context.getSupportContext({
        userId: thread.user_id || null, phone: thread.guest_phone || null,
        isHost: thread.participant_type === 'host', currentThreadId: thread.id,
      });
    } catch { /* brief from the transcript alone */ }

    const budget = await botBudget.tryConsume();
    if (!budget?.allowed) return null;
    const client = anthropicClient.getClient();
    if (!client) return null;
    const prompt =
      `Intake (customer's own words when they asked for a person): ${thread.ai_summary ? redactPii(thread.ai_summary) : 'none'}\n\n` +
      `Account facts:\n${accountFacts(ctx)}\n\nTranscript:\n${transcript}`;
    const resp = await client.messages.create({
      model: anthropicClient.MODELS.generate,
      max_tokens: BRIEF_MAX_TOKENS,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt.slice(0, 12000) }],
    });
    const text = (resp.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    return text || null;
  } catch (e) {
    console.error('support brief failed', thread?.id, e.message);
    return null;
  }
}

// Generate + store. Returns the brief, or null when there is none or the write failed.
async function refreshBrief(thread) {
  const brief = await generateBrief(thread);
  if (!brief) return null;
  try {
    await chat.setBrief(thread.id, brief);
    return brief;
  } catch (e) {
    console.error('support brief write failed', thread.id, e.message);
    return null;
  }
}

module.exports = { generateBrief, refreshBrief, accountFacts };
