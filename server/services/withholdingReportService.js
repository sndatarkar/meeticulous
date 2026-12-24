'use strict';
/**
 * withholdingReportService.js — TDS (194-O) + TCS (GST §52) reporting for the
 * marketplace model (docs/payment-model.md v4). Feeds:
 *   - quarterly 26Q  (income-tax TDS return)
 *   - monthly  GSTR-8 (GST TCS return)
 *   - per-host TDS/TCS certificates
 *
 * Source of truth is the per-booking snapshot: bookings.tds_amount / tcs_amount,
 * both 1% of the host's gross sale, so the withholding BASE = tds_amount / rate.
 * We derive gross from the withheld amount rather than re-joining services(price),
 * which can drift after the booking (the snapshot is what was actually withheld).
 */
const { round2 } = require('../lib/pricingEngine');
const { DEFAULTS, resolveBookingServicePrice } = require('../lib/pricingEngine');
const { PAYOUT_DUE_COLS, keepsPayout, policyRefund, withPayoutDue } = require('../lib/hostPayoutDue');

const istMonth = (ts) => new Date(new Date(ts).getTime() + 330 * 60000).toISOString().slice(0, 7);

/**
 * Guest cancellation: tax applies to the amount kept (none, once the whole price has gone
 * back), if the refund came before the tax was deposited (founder-CA ruling, 2026-12-24). Deposits are not recorded here, so only
 * a cancellation in the same IST month as the payment counts as "before". A later one leaves
 * the paid month as it was; the excess is adjusted by hand against the host's next sale.
 */
function keptPart(r) {
  // Everything refunded, with or without a cancellation: same rule, by the refund date.
  if (r.payment_status === 'refunded') {
    const closedMonth = r.refunded_at && r.paid_at && istMonth(r.refunded_at) !== istMonth(r.paid_at);
    return closedMonth ? r : { ...r, tds_amount: 0, tcs_amount: 0 };
  }
  if (r.status !== 'cancelled' || !r.cancelled_at || !r.paid_at) return r;
  if (istMonth(r.cancelled_at) !== istMonth(r.paid_at)) return r;
  if (!keepsPayout(r)) {
    const priceBack = Number(r.refunded_amount) > 0 && Number(r.refunded_amount) >= resolveBookingServicePrice(r);
    return priceBack ? { ...r, tds_amount: 0, tcs_amount: 0 } : r;
  }
  return { ...withPayoutDue(r), service_price: round2(resolveBookingServicePrice(r) - policyRefund(r)) };
}

// Pure core: group booking snapshot rows by host and sum. No DB, no side effects.
// Each row: { host_id, tds_amount, tcs_amount, service_price?, tds_rate?, customer_total?, ... }.
// Gross sales precedence:
//   1. r.service_price (exact v3.233 discounted price snapshot)
//   2. r.tds_amount / r.tds_rate (per-row snapshotted rate)
//   3. r.customer_total - fee gross (for rows where customer_total snapshot is present)
//   4. r.tds_amount / rate (legacy 1% fallback when only tds_amount was supplied)
function aggregateWithholding(rows, rate = DEFAULTS.tdsRate) {
  const byHost = new Map();
  for (const row of rows || []) {
    const r = keptPart(row);
    const tds = Number(r.tds_amount) || 0;
    const tcs = Number(r.tcs_amount) || 0;
    if (tds === 0 && tcs === 0) continue;
    const g = byHost.get(r.host_id) || { host_id: r.host_id, grossSales: 0, tds: 0, tcs: 0, bookings: 0 };
    let base = 0;
    if (r.service_price != null && Number(r.service_price) > 0) {
      base = Number(r.service_price);
    } else if (r.tds_rate != null && Number(r.tds_rate) > 0) {
      base = tds / Number(r.tds_rate);
    } else if (r.customer_total != null && Number(r.customer_total) > 0) {
      const feeGross = r.platform_fee_gross != null
        ? (Number(r.platform_fee_gross) || 0)
        : (Number(r.platform_fee_amount) || 0) + (Number(r.platform_fee_gst) || 0);
      base = Math.max(0, Number(r.customer_total) - feeGross);
    } else {
      base = rate > 0 ? tds / rate : 0;
    }
    g.grossSales += base;
    g.tds += tds;
    g.tcs += tcs;
    g.bookings += 1;
    byHost.set(r.host_id, g);
  }
  return [...byHost.values()]
    .map((g) => ({ ...g, grossSales: round2(g.grossSales), tds: round2(g.tds), tcs: round2(g.tcs) }))
    .sort((a, b) => b.tds - a.tds);
}

// CSV for the chosen filing. kind: 'tds' (26Q) | 'tcs' (GSTR-8). PAN column present
// only when a decrypted PAN is supplied per row (filing needs it; UI views mask it).
function toCsv(rows, kind = 'tds') {
  const amtCol = kind === 'tcs' ? 'TCS' : 'TDS';
  const header = ['PAN', 'Deductee/Host', 'Gross Sales', amtCol, 'Bookings'];
  const line = (cells) => cells.map((c) => {
    const s = String(c ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',');
  const body = rows.map((r) => line([
    r.pan || 'NO-PAN', r.name || '', r.grossSales, kind === 'tcs' ? r.tcs : r.tds, r.bookings,
  ]));
  return [line(header), ...body].join('\n');
}

// DB-backed report: aggregate paid bookings in [from,to] and enrich with host name +
// PAN. revealPan=true decrypts PAN (admin filing only); otherwise it is masked.
async function buildWithholdingReport({ from, to, revealPan = false, hostId = null } = {}) {
  const { supabaseAdmin } = require('../config/supabase');
  const { decrypt, maskPan } = require('../utils/kycCrypto');

  const EXTENDED_COLS = 'host_id, tds_amount, tcs_amount, paid_at, service_price, tds_rate, customer_total, platform_fee_gross, platform_fee_amount, platform_fee_gst';
  const LEGACY_COLS = 'host_id, tds_amount, tcs_amount, paid_at, customer_total, platform_fee_amount, platform_fee_gst';
  const isMissingCol = (err) => /Could not find the|column.*does not exist/i.test(err?.message || '');

  const runPaged = async (cols, statuses = ['paid']) => {
    const PAGE = 1000;
    const all = [];
    for (let offset = 0; ; offset += PAGE) {
      let q = supabaseAdmin
        .from('bookings')
        .select(cols)
        .in('payment_status', statuses)
        .not('tds_amount', 'is', null);
      if (hostId) q = q.eq('host_id', hostId);
      if (from) q = q.gte('paid_at', from);
      if (to) q = q.lte('paid_at', to);
      if (typeof q.range === 'function') q = q.range(offset, offset + PAGE - 1);
      const { data, error } = await q;
      if (error) return { data: null, error };
      const batch = data || [];
      all.push(...batch);
      if (batch.length < PAGE || typeof q.range !== 'function') break;
    }
    return { data: all, error: null };
  };

  let { data: rows, error } = await runPaged(
    `host_id, paid_at, tds_rate, platform_fee_gross, payment_status, refunded_amount, refunded_at, ${PAYOUT_DUE_COLS}`,
    ['paid', 'refunded'], // keptPart() drops a refund made in the month of payment
  );
  if (error && isMissingCol(error)) {
    ({ data: rows, error } = await runPaged(EXTENDED_COLS));
  }
  if (error && isMissingCol(error)) {
    ({ data: rows, error } = await runPaged(LEGACY_COLS));
  }
  if (error) throw error;

  const agg = aggregateWithholding(rows || []);
  if (agg.length === 0) return [];

  const ids = agg.map((g) => g.host_id);
  const [{ data: profiles }, { data: kyc }] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, name').in('id', ids),
    supabaseAdmin.from('kyc_submissions').select('user_id, pan_number').in('user_id', ids),
  ]);
  const nameOf = new Map((profiles || []).map((p) => [p.id, p.name]));
  const panBlobOf = new Map((kyc || []).map((k) => [k.user_id, k.pan_number]));

  return agg.map((g) => {
    const blob = panBlobOf.get(g.host_id);
    let pan = null;
    try { pan = blob ? (revealPan ? decrypt(blob) : maskPan(blob)) : null; } catch (_) { pan = null; }
    return { ...g, name: nameOf.get(g.host_id) || null, pan };
  });
}

module.exports = { aggregateWithholding, toCsv, buildWithholdingReport };
