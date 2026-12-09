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
 * Returns { nudged, closed } or a string (jobRunner stamps it `skipped:<reason>`).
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

let schemaOk = null; // cached per process
const _resetSchemaCache = () => { schemaOk = null; };

async function hasSchema() {
  if (schemaOk === null) {
    const { error } = await supabaseAdmin.from('support_threads').select('nudged_at').limit(0);
    schemaOk = !error;
  }
  return schemaOk;
}

async function run({ now = new Date() } = {}) {
  if (!hours.holidaysLoaded()) return 'holidays_not_loaded';
  if (!(await hasSchema())) return 'schema';

  const { data: threads, error } = await supabaseAdmin
    .from('support_threads')
    .select('id, reference, user_id, guest_phone, participant_type, agent_name, nudged_at')
    .eq('status', 'assigned');
  if (error || !threads?.length) return { nudged: 0, closed: 0 };

  // One query for all threads, newest first: first hit per sender kind is the latest.
  const { data: msgs } = await supabaseAdmin
    .from('support_messages')
    .select('thread_id, sender, body, created_at')
    .in('thread_id', threads.map((t) => t.id))
    .in('sender', ['user', 'admin'])
    .order('created_at', { ascending: false });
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
      if (!admin || (user && Date.parse(user) > Date.parse(admin))) continue; // host spoke last / intro only
      const mins = hours.businessMinutesBetween(new Date(admin), now);

      if (mins >= CLOSE_MIN) { // close first: a thread past 5 days closes even if never nudged
        if (!(await chat.setStatus(t.id, 'resolved', {}, ['assigned']))) continue;
        closed++;
        await chat.setReasonCode(t.id, 'auto_closed');
        await chat.postMessage({ threadId: t.id, sender: 'system', body: CLOSE_NOTE });
        await chat.stampThread(t.id, { resolved_at: now.toISOString(), auto_closed_at: now.toISOString() });
        notify.notifyHostResolved(t);
      } else if (mins >= NUDGE_MIN && !t.nudged_at) {
        const msg = await chat.postMessage({ threadId: t.id, sender: 'bot', body: NUDGE });
        await supabaseAdmin.from('support_threads').update({ nudged_at: now.toISOString() }).eq('id', t.id);
        nudged++;
        notify.notifyHostOfReply(t, msg);
      }
    } catch (e) {
      console.warn('[support-auto-close] thread skipped:', t.id, e.message);
    }
  }
  return { nudged, closed };
}

module.exports = { run, _resetSchemaCache, NUDGE, CLOSE_NOTE };
