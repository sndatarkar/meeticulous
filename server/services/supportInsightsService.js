'use strict';

/**
 * supportInsightsService — the one place that turns resolved conversations into the
 * product-intelligence aggregate. Used by BOTH the admin endpoint and the weekly
 * digest email, so the numbers never diverge.
 *
 * Aggregates contact reasons across both stores (support_threads + bot_escalations)
 * over a window: total resolved, product-caused rate, tag coverage, CSAT, top
 * reasons, by-area. Degrades to zeros when the reason_code column is absent
 * (pre-v3.117) rather than throwing.
 */

const { supabaseAdmin } = require('../config/supabase');
const { REASONS, BY_CODE, isProductCaused } = require('../config/supportReasons');
const { businessMinutesBetween, BUSINESS_DAY_MIN } = require('../utils/supportHours');

const SLA_TARGET_MIN = 120;
const NO_KPIS = { available: false, fhrt: null, sla_attainment: null, backlog: null, reopen_rate: null };
// nearest-rank percentile over an ascending array
const pctile = (a, p) => (a.length ? a[Math.max(0, Math.ceil(p * a.length) - 1)] : null);

// FHRT / SLA / backlog / reopen over business minutes. Needs the v3.240 columns;
// any query error (42703 = column missing, or otherwise) degrades to available:false.
async function computeKpis(cutoff, now = Date.now()) {
  try {
    const [win, open, esc] = await Promise.all([
      supabaseAdmin.from('support_threads')
        .select('first_waiting_at, first_human_response_at, resolved_at, reopen_count').gte('updated_at', cutoff),
      supabaseAdmin.from('support_threads')
        .select('first_waiting_at, sla_waiting_since, created_at').in('status', ['waiting', 'assigned']),
      supabaseAdmin.from('bot_escalations').select('created_at').eq('status', 'open'),
    ]);
    if (win.error || open.error || esc.error) return NO_KPIS;

    const fh = (win.data || [])
      .filter((r) => r.first_waiting_at && r.first_human_response_at
        && new Date(r.first_waiting_at) <= new Date(r.first_human_response_at)) // skip bogus backfilled pairs
      .map((r) => Math.round(businessMinutesBetween(new Date(r.first_waiting_at), new Date(r.first_human_response_at))))
      .sort((a, b) => a - b);
    const resolved = (win.data || []).filter((r) => r.resolved_at && new Date(r.resolved_at) >= new Date(cutoff));
    const reopened = resolved.filter((r) => (r.reopen_count || 0) >= 1).length;

    const backlog = { lt1: 0, d1to3: 0, gt3: 0 };
    [...(open.data || []).map((r) => r.sla_waiting_since || r.first_waiting_at || r.created_at), ...(esc.data || []).map((r) => r.created_at)]
      .forEach((from) => {
        const m = Math.round(businessMinutesBetween(new Date(from), new Date(now)));
        if (m < BUSINESS_DAY_MIN) backlog.lt1++; else if (m <= 1440) backlog.d1to3++; else backlog.gt3++;
      });

    return {
      available: true,
      fhrt: { median_min: pctile(fh, 0.5), p90_min: pctile(fh, 0.9), n: fh.length },
      sla_attainment: { pct: fh.length ? +(fh.filter((m) => m <= SLA_TARGET_MIN).length / fh.length).toFixed(3) : null, n: fh.length },
      backlog,
      reopen_rate: { pct: resolved.length ? +(reopened / resolved.length).toFixed(3) : null, n: resolved.length },
    };
  } catch { return NO_KPIS; }
}

async function computeInsights(days = 30) {
  const window = Math.min(Math.max(parseInt(days, 10) || 30, 1), 365);
  const cutoff = new Date(Date.now() - window * 86400000).toISOString();

  const [tq, eq] = await Promise.all([
    supabaseAdmin.from('support_threads').select('reason_code, rating').eq('status', 'resolved').gte('updated_at', cutoff),
    supabaseAdmin.from('bot_escalations').select('reason_code, rating').eq('status', 'closed').gte('created_at', cutoff),
  ]);
  const rows = [...(tq.error ? [] : tq.data || []), ...(eq.error ? [] : eq.data || [])];

  const total = rows.length;
  const withReason = rows.filter((r) => r.reason_code && r.reason_code !== 'auto_closed' && BY_CODE[r.reason_code]); // auto_closed isn't human-tagged: out of coverage/product maths
  const counts = {};
  withReason.forEach((r) => { counts[r.reason_code] = (counts[r.reason_code] || 0) + 1; });

  const byReason = REASONS
    .map((r) => ({ ...r, count: counts[r.code] || 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  const byCategory = {};
  byReason.forEach((r) => { byCategory[r.category] = (byCategory[r.category] || 0) + r.count; });

  const productCaused = withReason.filter((r) => isProductCaused(r.reason_code)).length;
  const denom = withReason.length || 1;
  const humanTotal = rows.filter((r) => r.reason_code !== 'auto_closed').length; // coverage = human-taggable resolves only

  const rated = rows.filter((r) => r.rating >= 1 && r.rating <= 5);
  const csat = rated.length ? +(rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(2) : null;

  const kpis = await computeKpis(cutoff);

  return {
    kpis,
    window_days: window,
    total_resolved: total,
    tagged: withReason.length,
    coverage_rate: humanTotal ? +(withReason.length / humanTotal).toFixed(3) : 0,
    product_caused_rate: +(productCaused / denom).toFixed(3),
    csat, csat_responses: rated.length,
    by_reason: byReason,
    by_category: Object.entries(byCategory).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    reasons: REASONS,
  };
}

module.exports = { computeInsights, computeKpis };
