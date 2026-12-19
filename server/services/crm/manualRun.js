'use strict';
/**
 * manualRun.js — the "Run now" buttons on the Sales Desk.
 *
 * Why: the CRM background jobs once made ~315k Supabase calls a day (2026-11
 * egress incident). Their timers are now slow (Render CRM_*_INTERVAL_MIN), and the
 * team refreshes on demand instead, right before working the desk.
 *
 * Rules:
 * - Works whatever `crm_automation` says: that flag stops the TIMERS only.
 * - Never sends: attribution and the guest engine send nothing; the lifecycle
 *   engine runs in quiet mode (no sequence enrolls, no reminder tasks).
 * - Same job names as SCHEDULED_JOBS in server.js, so a manual run takes the same
 *   lock (no overlap with a timer run) and stamps job_runs, which also pushes the
 *   next timer run back a full interval.
 */
const { runLocked } = require('../../utils/jobLock');
const { stampRun } = require('../../utils/jobRunner');
const { supabaseAdmin } = require('../../config/supabase');

const JOBS = {
  attribution: { name: 'crm-attribution',      label: 'Link leads to profiles', run: () => require('./attribution').run() },
  lifecycle:   { name: 'crm-lifecycle-engine', label: 'Refresh lead scores',    run: () => require('./lifecycleEngine').run({ quiet: true }) },
  guest:       { name: 'crm-guest-engine',     label: 'Find guest follow-ups',  run: () => require('./guestRelationshipEngine').run() },
};

const LEASE_MS = 30 * 60 * 1000;

/** Last run of each job, for "last run: 2 h ago" next to its button. */
async function status() {
  const names = Object.values(JOBS).map((j) => j.name);
  const { data } = await supabaseAdmin.from('job_runs')
    .select('name, last_run_at, last_outcome').in('name', names);
  const byName = new Map((data || []).map((r) => [r.name, r]));
  return Object.entries(JOBS).map(([key, j]) => ({
    key, label: j.label,
    lastRunAt: byName.get(j.name)?.last_run_at || null,
    lastOutcome: byName.get(j.name)?.last_outcome || null,
  }));
}

/**
 * Run one job now. Returns { ran: false } when it is already running (timer or
 * another click), else { ran: true, result }.
 */
async function runNow(key) {
  const job = JOBS[key];
  if (!job) { const e = new Error('Unknown job'); e.status = 400; throw e; }
  let ran = false;
  const result = await runLocked(job.name, async () => {
    ran = true;
    try {
      const r = await job.run();
      await stampRun(job.name, 'ok', null);
      return r;
    } catch (err) {
      await stampRun(job.name, 'error', err.message);
      throw err;
    }
  }, { leaseMs: LEASE_MS, release: true });
  return ran ? { ran: true, result } : { ran: false };
}

module.exports = { JOBS, status, runNow };
