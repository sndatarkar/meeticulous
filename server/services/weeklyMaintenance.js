/**
 * weeklyMaintenance.js — the Saturday-night batch (founder, 2026-12-11).
 *
 * Window opens Saturday 23:50 IST. Render's free instance may be asleep then, so the
 * rule is DUE-BASED, not clock-exact: run once if the last completed run is older than
 * the most recent Saturday 23:50 IST. If the server is awake it runs at 23:50; if not,
 * at the first request after. Checked hourly by the in-process scheduler (server.js) —
 * no GitHub Actions, no paid Render cron.
 *
 * Order matters: badges → karma (badge bonuses) → list snapshots (final karma) → sitemap.
 * Completion is stamped in job_runs as 'weekly-maintenance:done' only when every step ran.
 */
const { supabaseAdmin } = require('../config/supabase');

const DONE_KEY = 'weekly-maintenance:done';
const IST = 330 * 60000;

// Most recent Saturday 23:50 IST at or before `now`, as a Date (UTC instant).
function lastWindowStart(now = new Date()) {
  const ist = new Date(now.getTime() + IST);
  const daysSinceSat = (ist.getUTCDay() + 1) % 7; // Sat=0, Sun=1, … Fri=6
  let start = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - daysSinceSat, 23, 50) - IST;
  if (start > now.getTime()) start -= 7 * 24 * 60 * 60000; // Saturday before 23:50 → last week's window
  return new Date(start);
}

const isDue = (lastDoneAt, now = new Date()) => !lastDoneAt || new Date(lastDoneAt) < lastWindowStart(now);

async function lastDone() {
  const { data } = await supabaseAdmin.from('job_runs').select('last_run_at').eq('name', DONE_KEY).maybeSingle();
  return data?.last_run_at || null;
}

const STEPS = [
  ['badges', () => require('./badgeEngine').evaluate()],
  ['karma', () => require('./karma/karmaReconcile').run()],
  ['lists', () => require('./lists/listSnapshots').build()],
  ['sitemap', async () => { require('../utils/sitemapCache').bustSitemapCache(); return { cleared: true }; }],
];

async function run({ force = false, now = new Date() } = {}) {
  if (!force && !isDue(await lastDone(), now)) return { skipped: 'not due' };
  const results = {};
  for (const [name, step] of STEPS) {
    try { results[name] = await step(); } catch (e) {
      results[name] = { error: e.message };
      console.error(`weekly-maintenance ${name} failed:`, e.message);
      return { ok: false, results }; // not stamped → retried next hourly check
    }
  }
  await supabaseAdmin.from('job_runs').upsert(
    { name: DONE_KEY, last_run_at: now.toISOString(), last_outcome: 'ok', last_error: null, updated_at: now.toISOString() },
    { onConflict: 'name' },
  );
  return { ok: true, results };
}

module.exports = { run, isDue, lastWindowStart };
