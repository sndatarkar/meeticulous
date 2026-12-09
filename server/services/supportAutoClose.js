'use strict';
/**
 * supportAutoClose — hourly nudge, then auto-close, of ASSIGNED support chats where the
 * agent spoke last and the host has gone silent (audit M6). It writes to live host
 * conversations unattended, so every guard is deliberate:
 *   • the agent's turn = latest 'admin' message that is not the auto-intro; a newer
 *     'user' message (or an intro-only thread) means the host is NOT the one holding us up;
 *   • time counts only in business hours, holidays closed (supportHours);
 *   • nudge once (nudged_at), close once (setStatus onlyFrom=['assigned'] → null = lost race);
 *   • cold start (holidays not loaded) or missing migration v3.242 (nudged_at) → skipped.
 * Returns { nudged, closed } or { skipped: '<reason>' } (jobRunner stamps it `skipped:<reason>`).
 */
const { supabaseAdmin } = require('../config/supabase');
const hours = require('../utils/supportHours');
const chat = require('./supportChatService');
const notify = require('./supportNotify');
const { isIntroMessage } = require('../config/supportAgents');

const NUDGE_MIN = 2 * hours.BUSINESS_DAY_MIN;
const CLOSE_MIN = 5 * hours.BUSINESS_DAY_MIN;
const NUDGE = "Still need help with this? Just reply here and we'll pick it up.";
const CLOSE_NOTE = 'Closed after 5 business days without a reply — send a message any time to reopen.';

let schemaOk = false; // only SUCCESS is cached; a failed probe re-runs next hour (one cheap query)
const _resetSchemaCache = () => { schemaOk = false; };

async function hasSchema() {
  if (!schemaOk) {
    const { error } = await supabaseAdmin.from('support_threads').select('nudged_at').limit(0);
    schemaOk = !error;
  }
  return schemaOk;
}

// Re-check right before acting: the scan can be seconds old by the time this thread's
// turn comes, and closing over a host message would hide it in a resolved thread (B9).
// A query error counts as "replied" — when unsure, do nothing this hour.
async function hostRepliedSince(threadId, adminAt) {
  const { data, error } = await supabaseAdmin.from('support_messages').select('sender, created_at')
    .eq('thread_id', threadId).eq('sender', 'user').gte('created_at', adminAt).limit(1);
  if (error) return true;
  return (data || []).some((m) => m.sender === 'user' && Date.parse(m.created_at) >= Date.parse(adminAt));
}

async function run({ now = new Date() } = {}) {
  if (!hours.holidaysLoaded()) return { skipped: 'holidays_not_loaded' };
  if (!(await hasSchema())) return { skipped: 'schema' };

  const { data: threads, error } = await supabaseAdmin
    .from('support_threads')
    .select('id, reference, user_id, guest_phone, participant_type, agent_name, nudged_at')
    .eq('status', 'assigned');
  if (error) return { skipped: 'query_failed' };
  if (!threads?.length) return { nudged: 0, closed: 0 };

  // One query for all threads, newest first: first hit per sender kind is the latest.
  // ponytail: bounded to 14 calendar days (5 business days is ~7-9 calendar days). A thread
  // whose newest agent turn is older than that — e.g. silent since before this job existed,
  // or through a long skip — is left assigned for a human to resolve, never auto-closed.
  const since = new Date(now.getTime() - 14 * 86400000).toISOString();
  const { data: msgs, error: msgErr } = await supabaseAdmin
    .from('support_messages')
    .select('thread_id, sender, body, created_at')
    .in('thread_id', threads.map((t) => t.id))
    .in('sender', ['user', 'admin'])
    .gte('created_at', since)
    .order('created_at', { ascending: false });
  if (msgErr) return { skipped: 'query_failed' };
  const last = {};
  for (const m of msgs || []) {
    const l = (last[m.thread_id] ||= {});
    if (m.sender === 'user') l.user ||= m.created_at;
    else if (!isIntroMessage(m.body)) l.admin ||= m.created_at;
  }

  let nudged = 0;
  let closed = 0;
  for (const t of threads) {
    try {
      const { user, admin } = last[t.id] || {};
      if (!admin || (user && Date.parse(user) >= Date.parse(admin))) continue; // host spoke last (tie = host) / intro only
      const mins = hours.businessMinutesBetween(new Date(admin), now);
      const due = mins >= CLOSE_MIN || (mins >= NUDGE_MIN && !t.nudged_at);
      if (!due || await hostRepliedSince(t.id, admin)) continue;

      if (mins >= CLOSE_MIN) { // close first: a thread past 5 days closes even if never nudged
        // One guarded write carries status + stamps + reason, so a half-closed thread can't exist.
        const iso = now.toISOString();
        if (!(await chat.setStatus(t.id, 'resolved',
          { resolved_at: iso, auto_closed_at: iso, reason_code: 'auto_closed' }, ['assigned']))) continue;
        closed++;
        // Independent best-effort steps: a failed note must not stop the notification, or vice versa.
        await chat.postMessage({ threadId: t.id, sender: 'system', body: CLOSE_NOTE })
          .catch((e) => console.warn('[support-auto-close] close note failed:', t.id, e.message));
        Promise.resolve().then(() => notify.notifyHostResolved(t)).catch(() => {});
      } else if (mins >= NUDGE_MIN && !t.nudged_at) {
        // Claim BEFORE posting: only the run that wins this write nudges, and an error
        // means no post, so a failing claim can never loop a nudge every hour.
        const { data: won, error: claimErr } = await supabaseAdmin.from('support_threads')
          .update({ nudged_at: now.toISOString() }).eq('id', t.id).eq('status', 'assigned')
          .is('nudged_at', null).select('id');
        if (claimErr || !won?.length) continue;
        const msg = await chat.postMessage({ threadId: t.id, sender: 'bot', body: NUDGE });
        nudged++;
        // Credited to Support: the bell/email must not say the human agent wrote the nudge.
        Promise.resolve().then(() => notify.notifyHostOfReply(t, { ...msg, sender_name: 'Support' })).catch(() => {});
      }
    } catch (e) {
      console.warn('[support-auto-close] thread skipped:', t.id, e.message);
    }
  }
  return { nudged, closed };
}

module.exports = { run, _resetSchemaCache, NUDGE, CLOSE_NOTE };
