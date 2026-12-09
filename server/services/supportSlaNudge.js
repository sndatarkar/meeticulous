'use strict';
/**
 * supportSlaNudge — alerts the team when a customer has waited too long for a human
 * on a 'waiting' or 'assigned' support thread. Time counts only inside support hours.
 *
 * Two breach levels per wait: P1 past 2 business hours, P2 past 1 business day. A thread
 * has no priority of its own, so every thread passes through both.
 * ponytail: add a thread priority column if P1/P2 ever need to differ per ticket.
 *
 * Once per breach: the sla_alerted_* columns (v3.191) survive restarts, unlike the
 * in-memory adminAlert throttle. A failed send stays unstamped, so the next run retries.
 */
const { supabaseAdmin } = require('../config/supabase');
const { adminAlert } = require('../utils/adminAlert');
const supportHours = require('../utils/supportHours');
const { isIntroMessage } = require('../config/supportAgents');

const LEVELS = {
  1: { name: 'P1', target: '2 business hours', minutes: 120 },
  2: { name: 'P2', target: '1 business day', minutes: supportHours.BUSINESS_DAY_MIN },
};

/**
 * When the customer's current wait began (epoch ms), or null if they aren't waiting
 * because a human replied last. Threads handed off before v3.191 have no
 * sla_waiting_since and fall back to their messages.
 */
function clockStart(thread, messages) {
  const times = (keep) => messages.filter(keep).map((m) => Date.parse(m.created_at));
  const lastReply = Math.max(0, ...times((m) => m.sender === 'admin' && !isIntroMessage(m.body)));
  const handoff = Date.parse(thread.sla_waiting_since) || 0;
  if (handoff > lastReply) return handoff;
  const userTimes = times((m) => m.sender === 'user').filter((t) => t > lastReply);
  if (userTimes.length) return Math.min(...userTimes);
  return lastReply ? null : Date.parse(thread.created_at);
}

// Which breach level a wait has reached, and whether it's new since the last stamp.
function breachLevel(start, alertedClock, alertedLevel, now) {
  const minutes = Math.floor(supportHours.businessMinutesBetween(new Date(start), now));
  const level = minutes >= LEVELS[2].minutes ? 2 : minutes >= LEVELS[1].minutes ? 1 : 0;
  // A new wait has a new clock, so it can breach again.
  const already = Date.parse(alertedClock) === start ? alertedLevel : 0;
  return { minutes, level: level > already ? level : 0 };
}

// Send then stamp. A failed stamp can repeat one alert; stamping first could lose it.
async function alertAndStamp({ table, id, level, clock, subject, key, lines }) {
  const sent = await adminAlert({
    subject, key, lines,
    link: `${process.env.CLIENT_URL || 'https://meeticulous.com'}/admin/support/chat`,
    category: 'Support Alert',
  });
  if (!sent.sent) return false;
  const { error } = await supabaseAdmin.from(table)
    .update({ sla_alerted_clock: clock, sla_alerted_level: level }).eq('id', id);
  if (error) console.error('[supportSlaNudge] stamp failed', table, id, error.message);
  return true;
}

const waited = (minutes) => `Waiting: ${Math.floor(minutes / 60)}h ${minutes % 60}m of support hours`;

/**
 * Open Tithi-widget escalations (bot_escalations) with their SLA stamps. Never throws:
 * pre-v3.237 the stamp columns are missing, so this logs and returns [] and the
 * thread half of the nudge still runs.
 */
async function listOpenEscalations() {
  try {
    const { data, error } = await supabaseAdmin
      .from('bot_escalations')
      .select('id, reference, is_host, logged_in, summary, reason, created_at, sla_alerted_clock, sla_alerted_level')
      .eq('status', 'open')
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  } catch (e) {
    console.error('[supportSlaNudge] escalations query failed (skipped):', e.message);
    return [];
  }
}

/** Escalation wait start (epoch ms), or null once anyone has replied (notes don't count). */
function escalationClockStart(esc, replies) {
  if (replies.some((r) => r.escalation_id === esc.id && r.channel !== 'note')) return null;
  return Date.parse(esc.created_at) || null;
}

async function runThreads(now) {
  const { data: threads, error } = await supabaseAdmin
    .from('support_threads')
    .select('id, reference, participant_type, status, agent_name, created_at, sla_waiting_since, sla_alerted_clock, sla_alerted_level')
    .in('status', ['waiting', 'assigned']);
  // Fail closed: without the dedupe columns (pre-v3.191) every run would re-alert.
  // Throwing records 'error' in job_runs, so a dead monitor doesn't look healthy.
  if (error) throw new Error(`threads query failed: ${error.message}`);
  if (!threads.length) return 0;

  const { data: messages, error: msgError } = await supabaseAdmin
    .from('support_messages')
    .select('thread_id, sender, body, created_at')
    .in('thread_id', threads.map((t) => t.id))
    .in('sender', ['user', 'admin'])
    .order('created_at', { ascending: false });
  // Missing messages would look like "no human replied" and raise false alerts.
  if (msgError) throw new Error(`messages query failed: ${msgError.message}`);

  let alerted = 0;
  for (const t of threads) {
    const start = clockStart(t, messages.filter((m) => m.thread_id === t.id));
    if (start === null) continue;
    const { minutes, level } = breachLevel(start, t.sla_alerted_clock, t.sla_alerted_level, now);
    if (!level) continue;
    const clock = new Date(start).toISOString();
    const ok = await alertAndStamp({
      table: 'support_threads', id: t.id, level, clock,
      subject: `Support SLA breach (${LEVELS[level].name}) — ${t.reference}`,
      key: `support-sla:${t.id}:${level}:${clock}`,
      lines: [
        `${t.participant_type === 'host' ? 'Host' : 'Guest'} has waited past the ${LEVELS[level].target} target for a reply.`,
        `Status: ${t.status}`,
        `Handling: ${t.agent_name || 'Unassigned'}`,
        waited(minutes),
      ],
    });
    if (ok) alerted += 1;
  }
  return alerted;
}

async function runEscalations(now) {
  const rows = await listOpenEscalations();
  if (!rows.length) return 0;
  const { data: replies } = await supabaseAdmin
    .from('bot_escalation_replies')
    .select('escalation_id, channel')
    .in('escalation_id', rows.map((e) => e.id));

  let alerted = 0;
  for (const e of rows) {
    const start = escalationClockStart(e, replies || []);
    if (start === null) continue;
    const { minutes, level } = breachLevel(start, e.sla_alerted_clock, e.sla_alerted_level, now);
    if (!level) continue;
    const clock = new Date(start).toISOString();
    const ok = await alertAndStamp({
      table: 'bot_escalations', id: e.id, level, clock,
      subject: `Support SLA breach (${LEVELS[level].name}) — ${e.reference}`,
      key: `support-sla:esc:${e.id}:${level}:${clock}`,
      lines: [
        `${e.is_host ? 'Host' : 'Visitor'} escalated from the Tithi widget and has waited past the ${LEVELS[level].target} target.`,
        `Summary: ${String(e.summary || e.reason || '—').replace(/\s+/g, ' ').slice(0, 200)}`,
        waited(minutes),
      ],
    });
    if (ok) alerted += 1;
  }
  return alerted;
}

async function run(now = new Date()) {
  const threads = await runThreads(now);
  const escalations = await runEscalations(now);
  return { alerted: threads + escalations };
}

module.exports = { run, listOpenEscalations, escalationClockStart };
