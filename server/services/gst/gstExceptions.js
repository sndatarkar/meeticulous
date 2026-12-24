'use strict';
/**
 * gstExceptions.js — the GST action center (spec §4).
 *
 * Exceptions are COMPUTED on the fly from real data (never a stored count); the
 * gst_issue_status table is only an overlay that remembers the human resolution
 * state (open / under_review / resolved / ignored) keyed by
 * (issue_type, source_type, source_id). An unresolved computed issue with no
 * overlay row defaults to `open` — nothing ever disappears silently.
 *
 * detectRowIssues() is pure (unit-tested); buildIssues() adds the cross-table
 * checks (transaction-without-invoice, refund-without-credit-note) and the
 * status overlay.
 */

const { isValidGstin } = require('../stateService');
const { seller, isCommissionSource } = require('../../config/sellerIdentity');
const { formatInr } = require('../../utils/bookingEmailExtras');
const { ACCOUNTS } = require('../../lib/ledgerAccounts');
const { round2 } = require('../../lib/pricingEngine');

const SEVERITY = { HIGH: 'high', MEDIUM: 'medium', LOW: 'low' };

const num = (v) => Number(v) || 0;
const key = (issueType, sourceType, sourceId) => `${issueType}:${sourceType}:${sourceId}`;

/**
 * Pure per-invoice defect detection. Returns [] for a clean row.
 * `sellerStateCode` defaults to the configured seller state (Odisha 21).
 */
function detectRowIssues(row, sellerStateCode = seller.stateCode) {
  const issues = [];
  const add = (type, severity, message, amount = null) =>
    issues.push({ type, severity, message, amount, sourceType: 'invoice', sourceId: row.id, invoiceNumber: row.invoice_number });

  const cgst = num(row.cgst), sgst = num(row.sgst), igst = num(row.igst);
  const taxable = num(row.taxable_value), total = num(row.total);
  const pos = row.place_of_supply;

  if (row.buyer_gstin && !isValidGstin(row.buyer_gstin)) {
    add('INVALID_GSTIN', SEVERITY.HIGH, `Buyer GSTIN "${row.buyer_gstin}" is malformed`);
  }
  // A commission invoice bills the HOST; a missing GSTIN blocks the host's ITC.
  if (isCommissionSource(row.source_type) && !row.buyer_gstin) {
    add('MISSING_GSTIN', SEVERITY.MEDIUM, 'Host commission invoice has no buyer GSTIN (blocks host ITC)');
  }
  const diff = Math.abs(total - (taxable + cgst + sgst + igst));
  if (diff > 0.05) {
    add('TAX_MISMATCH', SEVERITY.HIGH, `Total ${formatInr(total)} ≠ taxable+GST ${formatInr(taxable + cgst + sgst + igst, { decimals: 2 })}`, Math.round(diff * 100) / 100);
  }
  if (igst > 0 && (cgst > 0 || sgst > 0)) {
    add('HEAD_INCONSISTENCY', SEVERITY.HIGH, 'IGST present alongside CGST/SGST');
  }
  if (!pos) {
    add('MISSING_POS', SEVERITY.MEDIUM, 'No place of supply on the invoice');
  } else if (String(pos) === String(sellerStateCode) && igst > 0) {
    add('POS_HEAD_MISMATCH', SEVERITY.HIGH, 'Intra-state POS but IGST charged');
  } else if (pos && String(pos) !== String(sellerStateCode) && (cgst > 0 || sgst > 0)) {
    add('POS_HEAD_MISMATCH', SEVERITY.HIGH, 'Inter-state POS but CGST/SGST charged');
  }
  return issues;
}

// Roll a list of issues into the health/attention counters the overview shows.
function summarizeIssues(issues) {
  const out = { total: issues.length, high: 0, medium: 0, low: 0, byType: {} };
  for (const i of issues) {
    out[i.severity] = (out[i.severity] || 0) + 1;
    out.byType[i.type] = (out.byType[i.type] || 0) + 1;
  }
  return out;
}

/**
 * Full period scan: invoice-row defects + cross-table checks + status overlay.
 * Returns { issues, summary }. Each issue carries its resolution status.
 */
async function buildIssues({ from, to } = {}) {
  const { supabaseAdmin } = require('../../config/supabase');
  const { fetchInvoiceRows } = require('./gstEngine');

  const rows = await fetchInvoiceRows({ from, to });
  let issues = [];
  for (const r of rows) issues = issues.concat(detectRowIssues(r));

  // Refund-without-credit-note: read from the ledger, because a note is due exactly when a
  // refund entry took back our commission or platform fee. Matched per refund, so an earlier
  // note on the same booking does not hide a later miss. One item per booking.
  try {
    const { refundSourceId } = require('../bookingCapture');
    const incomeSource = { [ACCOUNTS.COMMISSION_REVENUE]: 'commission', [ACCOUNTS.PLATFORM_FEE_REVENUE]: 'booking' };
    let lq = supabaseAdmin.from('ledger_entries')
      .select('debit, order_item_id, chart_of_accounts!inner(code), journal_entries!inner(source_type, source_id)')
      .eq('journal_entries.source_type', 'REFUND').in('chart_of_accounts.code', Object.keys(incomeSource)).gt('debit', 0);
    if (from) lq = lq.gte('created_at', from);
    if (to) lq = lq.lt('created_at', to);
    const { data: lines, error: lineErr } = await lq;
    if (lineErr) throw lineErr;
    const bookingIds = [...new Set((lines || []).map((l) => l.order_item_id))];
    const { data: notes } = bookingIds.length
      ? await supabaseAdmin.from('credit_notes').select('source_type, refund_id').in('source_id', bookingIds) : { data: [] };
    // The journal is keyed on the hashed refund id, or on the booking when there was none.
    const noted = new Set((notes || []).flatMap((n) => [n.refund_id, refundSourceId(n.refund_id)].map((id) => `${n.source_type}:${id}`)));
    const missing = new Map();
    for (const l of lines || []) {
      if (noted.has(`${incomeSource[l.chart_of_accounts.code]}:${l.journal_entries.source_id}`)) continue;
      missing.set(l.order_item_id, (missing.get(l.order_item_id) || 0) + num(l.debit));
    }
    for (const [bookingId, amount] of missing) {
      issues.push({
        type: 'REFUND_NO_CREDIT_NOTE', severity: SEVERITY.MEDIUM,
        message: `A refund took back ${formatInr(round2(amount), { decimals: 2 })} of our invoiced fees (before GST) and has no GST credit note`,
        amount: round2(amount), sourceType: 'booking', sourceId: bookingId,
      });
    }
  } catch (e) { console.error('[gstExceptions] refund scan failed (non-fatal):', e.message); }

  // Transaction-without-invoice: paid bookings/subscriptions with no invoice row
  // (generateInvoice is best-effort, so a captured payment can lack an invoice).
  try {
    const invoicedIds = new Set(rows.map((r) => `${r.source_type}:${r.source_id}`));
    let bq = supabaseAdmin.from('bookings').select('id, paid_at').eq('payment_status', 'paid');
    if (from) bq = bq.gte('paid_at', from);
    if (to) bq = bq.lt('paid_at', to);
    const { data: paidBookings } = await bq;
    for (const b of paidBookings || []) {
      if (!invoicedIds.has(`booking:${b.id}`) && !invoicedIds.has(`commission:${b.id}`)) {
        issues.push({
          type: 'TXN_WITHOUT_INVOICE', severity: SEVERITY.HIGH,
          message: 'Paid booking has no GST invoice row (needs backfill)',
          amount: null, sourceType: 'booking', sourceId: b.id,
        });
      }
    }
  } catch (e) { console.error('[gstExceptions] txn-without-invoice scan failed (non-fatal):', e.message); }

  // Goods sales that carried commission but have no BAS-COM invoice to the host
  // (minting is best-effort at capture). One table at a time so a schema gap in one
  // never hides the others.
  const invoiced = new Set(rows.map((r) => `${r.source_type}:${r.source_id}`));
  for (const [table, sourceType, dateCol, label] of [
    ['product_purchases', 'commission_product', 'created_at', 'product sale'],
    ['course_purchases', 'commission_course', 'created_at', 'course sale'],
    ['membership_charges', 'commission_membership', 'paid_at', 'membership charge'],
  ]) {
    try {
      let q = supabaseAdmin.from(table).select('id').eq('payment_status', 'paid').gt('commission_taxable', 0);
      if (from) q = q.gte(dateCol, from);
      if (to) q = q.lt(dateCol, to);
      const { data } = await q;
      for (const s of data || []) {
        if (invoiced.has(`${sourceType}:${s.id}`)) continue;
        issues.push({
          type: 'TXN_WITHOUT_INVOICE', severity: SEVERITY.HIGH,
          message: `Paid ${label} with commission has no commission invoice to the host (needs backfill)`,
          amount: null, sourceType, sourceId: s.id,
        });
      }
    } catch (e) { console.error(`[gstExceptions] ${table} commission-invoice scan failed (non-fatal):`, e.message); }
  }

  // Overlay resolution status.
  let statusMap = new Map();
  try {
    const keys = issues.map((i) => key(i.type, i.sourceType, i.sourceId));
    if (keys.length) {
      const { data: statuses } = await supabaseAdmin
        .from('gst_issue_status')
        .select('issue_type, source_type, source_id, status, owner, note');
      statusMap = new Map((statuses || []).map((s) => [key(s.issue_type, s.source_type, s.source_id), s]));
    }
  } catch (e) { console.error('[gstExceptions] status overlay failed (non-fatal):', e.message); }

  const withStatus = issues.map((i) => {
    const s = statusMap.get(key(i.type, i.sourceType, i.sourceId));
    return { ...i, status: s?.status || 'open', owner: s?.owner || null, note: s?.note || null };
  });

  // "resolved"/"ignored" issues stay in the list (audit trail) but are not "open".
  const open = withStatus.filter((i) => i.status === 'open' || i.status === 'under_review');
  return { issues: withStatus, summary: summarizeIssues(open) };
}

module.exports = { SEVERITY, detectRowIssues, summarizeIssues, buildIssues, issueKey: key };
