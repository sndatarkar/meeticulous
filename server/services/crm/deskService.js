'use strict';
/**
 * deskService.js — the five Sales Desk queues.
 *
 * Each queue is a deterministic read over existing lead data (+ the score/intent
 * from v3.112 and last_reply_at from v3.113). No writes. The column-vs-column
 * comparisons Postgres/supabase-js can't express as filters (e.g. last_reply_at >
 * last_contacted_at) are refined in JS over a bounded candidate set — the pure
 * predicates/merge below are unit-tested; the query wrappers are thin.
 *
 * Reads the state the lifecycle engine (P0-4) writes; it never recomputes.
 */
const { supabaseAdmin } = require('../../config/supabase');
const { CLOSED, HUMAN_ACTION } = require('./lifecycleRules');

// Leads no longer needing sales/relations action: converted-past-Won + exits.
// (Onboarded/`activated` stays in — the activation queue works those toward Won.)
const OPEN_EXCLUDE = CLOSED;
const CANDIDATE_CAP = 200;   // upper bound scanned per queue; count is "N" or "N+" at the cap
const DEFAULT_LIMIT = 25;

// ── pure helpers (unit-tested) ───────────────────────────────────────────────

/** A reply came in after our last outbound (or with no outbound yet). */
function isUnansweredReply(lead) {
  if (!lead || !lead.last_reply_at) return false;
  const since = lead.last_contacted_at || lead.created_at;
  return !since || new Date(lead.last_reply_at) > new Date(since);
}

/** Activation reason for a linked lead, or null if not an activation case. */
function activationReason(onboarded, hasBooking) {
  if (onboarded === undefined) return null;      // profile not found → skip
  if (onboarded && !hasBooking) return 'Live — no booking yet';
  if (!onboarded) return 'Signed up — not activated';
  return null;                                    // onboarded AND booked → done
}

/** The first unfinished step between signing up and a paid booking. */
function setupStep({ onboarded, priced, shared }) {
  if (!onboarded) return 'Help finish sign-up';
  if (!priced) return 'Help add a paid service';
  if (!shared) return 'Ask them to share their booking link';
  return 'Help get a first paid booking';
}

/**
 * Merge queue contributors into a deduped, order-preserving list, collecting the
 * reasons a lead qualifies. `entries` = [{ lead, reason }] in priority order.
 * @returns [{ ...lead, _reasons: string[] }]
 */
function mergeById(entries) {
  const byId = new Map();
  for (const { lead, reason } of entries) {
    if (!lead) continue;
    const seen = byId.get(lead.id);
    if (seen) { if (reason && !seen._reasons.includes(reason)) seen._reasons.push(reason); }
    else byId.set(lead.id, { ...lead, _reasons: reason ? [reason] : [] });
  }
  return [...byId.values()];
}

const FIELDS = ['id', 'name', 'business_name', 'profession', 'city', 'status', 'score', 'intent', 'next_action',
  'owner_admin_id', 'last_contacted_at', 'last_reply_at', 'last_reply_intent', 'expected_value_paise'];

function shape(lead, reasons) {
  const out = {};
  for (const f of FIELDS) out[f] = lead[f] ?? null;
  // Which buttons make sense, without putting the address or number in the list.
  out.has_email = !!lead.email;
  out.has_phone = !!lead.phone;
  out.reasons = reasons || lead._reasons || [];
  return out;
}

/** { count, leads } from a refined row set + a reason function. */
function pack(rows, limit, reasonFor) {
  return {
    count: rows.length,
    leads: rows.slice(0, limit).map((l) => shape(l, reasonFor ? reasonFor(l) : l._reasons)),
  };
}

// ── query wrappers (thin) ────────────────────────────────────────────────────

const openBase = () =>
  supabaseAdmin.from('leads').select('*').not('status', 'in', `(${OPEN_EXCLUDE.join(',')})`);

// Leads linked to our own team accounts. Supreme is the internal, never-sold plan.
async function teamProfileIds() {
  const { data } = await supabaseAdmin.from('profiles').select('id').eq('plan', 'supreme');
  return new Set((data || []).map((p) => p.id));
}
const notOurs = (rows, team) => (rows || []).filter((l) => !team.has(l.profile_id));

// Snoozed = an open follow-up that isn't due yet. The lead stays off the desk until it
// is, unless they write to us after it was set.
async function snoozedLeads() {
  const { data } = await supabaseAdmin.from('lead_follow_ups').select('lead_id, created_at')
    .eq('status', 'open').gt('due_at', new Date().toISOString()).limit(1000);
  const since = new Map();
  for (const f of data || []) if (!(since.get(f.lead_id) > f.created_at)) since.set(f.lead_id, f.created_at || '');
  return since;
}
const repliedSince = (lead, snoozed) => !snoozed.has(lead.id)
  || new Date(lead.last_reply_at) > new Date(snoozed.get(lead.id) || 0);

function endOfTodayIso() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString();
}

// Reply triage order (v3.183 last_reply_intent, set by the AI reply label): warm
// replies first, angry next (needs a careful human answer), unlabelled after,
// polite no's last. Array.sort is stable, so oldest-first holds within a rank.
const INTENT_RANK = { interested: 0, question: 1, angry: 2, other: 3, not_now: 4, unsubscribe: 5, auto_reply: 6 };
const intentRank = (l) => INTENT_RANK[l.last_reply_intent] ?? INTENT_RANK.other;
const replyReason = (l) =>
  (l.last_reply_intent ? `Replied — ${l.last_reply_intent.replace('_', ' ')}` : 'Replied — unanswered');

async function replies(limit, team, snoozed) {
  const { data } = await openBase()
    .not('last_reply_at', 'is', null)
    .order('last_reply_at', { ascending: true }).limit(CANDIDATE_CAP);
  const rows = notOurs(data, team).filter(isUnansweredReply).filter((l) => repliedSince(l, snoozed)).sort((a, b) => intentRank(a) - intentRank(b));
  return pack(rows, limit, (l) => [replyReason(l)]);
}

// High-intent queue = intent 'high', unassigned, still in early presale. Shared
// with the agent sales report so both count the same leads.
const HIGH_INTENT_STATUSES = ['new', 'contacted', 'replied', 'qualified'];

async function highIntent(limit, team, snoozed) {
  const { data } = await supabaseAdmin.from('leads').select('*')
    .eq('intent', 'high').is('owner_admin_id', null)
    .in('status', HIGH_INTENT_STATUSES)
    .order('score', { ascending: false }).limit(CANDIDATE_CAP);
  return pack(notOurs(data, team).filter((l) => !snoozed.has(l.id)), limit, (l) => [`High intent (score ${l.score ?? 0})`]);
}

async function followupsDue(limit, team, snoozed) {
  const end = endOfTodayIso();
  // Union both mechanisms: explicit follow-up tasks AND the leads the automation
  // hands to a person (never its own "Enroll: …" plans).
  const [{ data: fus }, { data: naLeads }] = await Promise.all([
    supabaseAdmin.from('lead_follow_ups')
      .select('lead_id, due_at, title').eq('status', 'open')
      .lte('due_at', end).order('due_at', { ascending: true }).limit(CANDIDATE_CAP),
    openBase().eq('next_action', HUMAN_ACTION)
      .lte('next_action_at', end).order('next_action_at', { ascending: true }).limit(CANDIDATE_CAP),
  ]);
  const title = new Map(); const taskIds = [];
  for (const f of fus || []) if (!title.has(f.lead_id)) { title.set(f.lead_id, f.title); taskIds.push(f.lead_id); }
  let taskLeads = [];
  if (taskIds.length) {
    const { data } = await openBase().in('id', taskIds);        // drop non-open leads
    const byId = new Map((data || []).map((l) => [l.id, l]));
    taskLeads = taskIds.map((id) => byId.get(id)).filter(Boolean);
  }
  // Tasks first (they carry an explicit title), then next_action leads; dedup.
  const entries = [
    ...taskLeads.map((l) => ({ lead: l, reason: `Follow-up due: ${(title.get(l.id) || '').trim()}`.trim() })),
    ...(naLeads || []).filter((l) => !snoozed.has(l.id)).map((l) => ({ lead: l, reason: 'Needs a person' })),
  ];
  return pack(notOurs(mergeById(entries), team), limit);
}

// Linked-account state for a set of leads: onboarding, has-paid-booking, and what
// setupStep needs (an active service that isn't free, the booking link shared).
async function accountCtx(profileIds) {
  const ids = [...new Set(profileIds.filter(Boolean))];
  const onboarded = new Map(); const hasBooking = new Set(); const priced = new Set(); const shared = new Set();
  if (!ids.length) return { onboarded, hasBooking, priced, shared };
  const [{ data: profs }, { data: booked }, { data: services }] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, onboarding_completed, first_shared_at').in('id', ids),
    supabaseAdmin.from('bookings').select('host_id').eq('payment_status', 'paid').in('host_id', ids),
    supabaseAdmin.from('services').select('host_id, price, price_on_request').eq('is_active', true).in('host_id', ids),
  ]);
  for (const s of services || []) if (Number(s.price) > 0 || s.price_on_request) priced.add(s.host_id);
  for (const p of profs || []) if (p.first_shared_at) shared.add(p.id);
  for (const p of profs || []) onboarded.set(p.id, !!p.onboarding_completed);
  for (const b of booked || []) hasBooking.add(b.host_id);
  return { onboarded, hasBooking, priced, shared };
}

/** Signed-up hosts without a paid booking, each with the next setup step as next_action. */
async function activationRows(team, snoozed) {
  const { data } = await openBase().not('profile_id', 'is', null).limit(CANDIDATE_CAP);
  const cands = notOurs(data, team).filter((l) => !snoozed.has(l.id));
  const { onboarded, hasBooking, priced, shared } = await accountCtx(cands.map((l) => l.profile_id));
  const rows = [];
  for (const l of cands) {
    const id = l.profile_id;
    const reason = activationReason(onboarded.get(id), hasBooking.has(id));
    const next_action = setupStep({ onboarded: onboarded.get(id), priced: priced.has(id), shared: shared.has(id) });
    if (reason) rows.push({ ...l, next_action, _reasons: [reason] });
  }
  return rows;
}

async function needsAttention(limit, team, snoozed, setupRows) {
  const nowIso = new Date().toISOString();
  const weekAgoIso = new Date(Date.now() - 7 * 864e5).toISOString();

  // 1. unanswered replies
  const { data: repCand } = await openBase()
    .not('last_reply_at', 'is', null).order('last_reply_at', { ascending: true }).limit(CANDIDATE_CAP);
  const replyRows = (repCand || []).filter(isUnansweredReply).filter((l) => repliedSince(l, snoozed))
    .sort((a, b) => intentRank(a) - intentRank(b)).map((l) => ({ lead: l, reason: replyReason(l) }));

  // 2. overdue follow-up tasks, and leads the automation hands to a person.
  const [{ data: ovf }, { data: ovNa }] = await Promise.all([
    supabaseAdmin.from('lead_follow_ups').select('lead_id').eq('status', 'open').lt('due_at', nowIso).limit(CANDIDATE_CAP),
    openBase().eq('next_action', HUMAN_ACTION).lt('next_action_at', nowIso).limit(CANDIDATE_CAP),
  ]);
  const ovTaskIds = [...new Set((ovf || []).map((f) => f.lead_id))];
  const overdueRows = [];
  if (ovTaskIds.length) {
    const { data: ovLeads } = await openBase().in('id', ovTaskIds);
    for (const l of ovLeads || []) overdueRows.push({ lead: l, reason: 'Follow-up overdue' });
  }
  for (const l of ovNa || []) if (!snoozed.has(l.id)) overdueRows.push({ lead: l, reason: 'Needs a person' });

  // 3. high-value, gone quiet 7+ days
  const { data: hv } = await openBase()
    .gt('expected_value_paise', 0).lt('last_activity_at', weekAgoIso).limit(CANDIDATE_CAP);
  const hvRows = (hv || []).filter((l) => !snoozed.has(l.id)).map((l) => ({ lead: l, reason: 'High value — no touch 7d' }));

  // Priority order: overdue first, then replies, then hosts to help set up, then stale value.
  const setup = setupRows.map((l) => ({ lead: l, reason: l._reasons[0] }));
  const merged = mergeById([...overdueRows, ...replyRows, ...setup, ...hvRows]);
  return pack(notOurs(merged, team), limit);
}

/** All five queues. */
async function getDesk(limit = DEFAULT_LIMIT) {
  const [team, snoozed] = await Promise.all([teamProfileIds(), snoozedLeads()]);
  const setupRows = await activationRows(team, snoozed);
  const [needs_attention, repliesQ, followups, high_intent] = await Promise.all([
    needsAttention(limit, team, snoozed, setupRows), replies(limit, team, snoozed),
    followupsDue(limit, team, snoozed), highIntent(limit, team, snoozed),
  ]);
  return { needs_attention, replies: repliesQ, followups, high_intent, activation: pack(setupRows, limit) };
}

// ── Relationship Desk (relationship engine PR-5) ─────────────────────────────
// The "who to talk to today" queue: open touch_recommendations joined to their
// lead's identity + health. Read-only over what the lifecycle tick wrote.
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const HEALTH_RANK = { at_risk: 0, dormant: 1, cooling: 2, steady: 3, thriving: 4 };

/** PURE: most urgent first — priority, then worst health, then oldest. Unit-tested. */
function rankRecommendations(rows) {
  return [...(rows || [])].sort((a, b) =>
    (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9)
    || (HEALTH_RANK[a.health_state] ?? 9) - (HEALTH_RANK[b.health_state] ?? 9)
    || new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
}

// Flatten an embedded subject (PostgREST returns it nested) onto the rec. A rec is
// backed by EITHER a lead (subject_type 'lead'/null → leads embed) or a guest
// (subject_type 'guest' → contacts embed, PR-9); both present the same shape so the Desk
// renders them uniformly. Guests carry no business_name.
function flattenRec(r) {
  const isGuest = r.subject_type === 'guest' || !!r.contact_id;
  const subj = (isGuest ? (r.contacts || r.contact) : (r.leads || r.lead)) || {};
  return {
    id: r.id, lead_id: r.lead_id ?? null, contact_id: r.contact_id ?? null,
    subject_type: r.subject_type || 'lead',
    reason: r.reason, touch_type: r.touch_type,
    priority: r.priority, suggested_channel: r.suggested_channel, suggested_sender: r.suggested_sender,
    mode: r.mode, explanation: r.explanation, due_at: r.due_at, created_at: r.created_at,
    name: subj.name ?? null, business_name: subj.business_name ?? null,
    health_state: subj.health_state ?? null, health_score: subj.health_score ?? null,
    last_meaningful_interaction_at: subj.last_meaningful_interaction_at ?? null,
    last_automated_touch_at: subj.last_automated_touch_at ?? null,
  };
}

// Guest recs live in the SAME table with subject_type='guest' + contact_id, joined to
// contacts instead of leads. Queried separately (not one embed) so a pre-v3.139 DB — where
// the contacts health/clock columns don't exist yet — fails SOFT to no guest rows rather
// than erroring the whole Desk. Best-effort; returns [] on any error.
async function guestRecommendations() {
  try {
    const { data, error } = await supabaseAdmin
      .from('touch_recommendations')
      .select('id, lead_id, contact_id, subject_type, reason, touch_type, priority, suggested_channel, suggested_sender, mode, explanation, due_at, created_at, contacts(name, health_state, health_score, last_meaningful_interaction_at, last_automated_touch_at)')
      .eq('status', 'open').eq('subject_type', 'guest')
      .limit(CANDIDATE_CAP);
    if (error) return [];
    return (data || []).map(flattenRec);
  } catch (_) {
    return [];
  }
}

async function getRelationships(limit = DEFAULT_LIMIT) {
  const { data, error } = await supabaseAdmin
    .from('touch_recommendations')
    .select('id, lead_id, contact_id, subject_type, reason, touch_type, priority, suggested_channel, suggested_sender, mode, explanation, due_at, created_at, leads(name, business_name, health_state, health_score, last_meaningful_interaction_at, last_automated_touch_at)')
    .eq('status', 'open').neq('subject_type', 'guest')
    .limit(CANDIDATE_CAP);
  // Schema-fallback: pre-v3.136 DB (table missing) → empty queue, never a 500.
  if (error) return { count: 0, items: [] };
  const leadRows = (data || []).map(flattenRec);
  const guestRows = await guestRecommendations();       // fails soft to [] on a pre-v3.139 DB
  const rows = rankRecommendations([...leadRows, ...guestRows]);
  return { count: rows.length, items: rows.slice(0, limit) };
}

module.exports = {
  getDesk, endOfTodayIso, getRelationships, rankRecommendations, flattenRec, HIGH_INTENT_STATUSES,
  isUnansweredReply, activationReason, mergeById, shape, intentRank, replyReason,
};
