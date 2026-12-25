'use strict';
/**
 * gstEngine.js — the ONE place that defines "output GST for a period".
 *
 * Source of truth is the `invoices` table (docs/gst-finance-module-architecture.md
 * §3): it is the only store carrying head-wise CGST/SGST/IGST + place of supply,
 * is immutable, and has integrity CHECKs. This module NEVER recomputes tax from a
 * rate — it only reads and aggregates the already-charged invoice rows.
 *
 * ITC / input GST is not captured anywhere in the platform (confirmed), so ITC is
 * a hard 0 stub here — never a fabricated number (see itcStub / §9 limitations).
 *
 * Pure aggregation core (summarize/byHead/byRate/…) has no DB and is unit-tested;
 * the fetch* helpers are the thin DB layer over Supabase.
 *
 * Credit notes (`credit_notes`, v3.278) are read the same way and reduce the period they are
 * DATED in; the period of the original invoice never changes (founder-CA, 2026-12-24).
 */

const { round2 } = require('../../lib/pricingEngine');
const { seller } = require('../../config/sellerIdentity');

const INVOICE_COLS =
  'id,invoice_number,source_type,source_id,payment_id,buyer_name,buyer_gstin,buyer_state,buyer_state_code,taxable_value,cgst,sgst,igst,total,gst_rate,place_of_supply,sac_code,issued_at';

// Same shape as an invoice row, so every aggregate and table below takes both.
const CREDIT_NOTE_COLS =
  `${INVOICE_COLS.replace('invoice_number', 'invoice_number:credit_note_number')},original_invoice_number,original_issued_at,refund_id`;

const num = (v) => Number(v) || 0;
const gstOf = (r) => num(r.cgst) + num(r.sgst) + num(r.igst);

// Effective rate as a percentage (18, 12, …). Prefers the stored fraction
// gst_rate (v3.118); falls back to gst/taxable for pre-v3.118 rows.
function ratePct(r) {
  const frac = r.gst_rate != null ? Number(r.gst_rate) : (num(r.taxable_value) !== 0 ? gstOf(r) / num(r.taxable_value) : 0);
  return Math.round(frac * 100 * 100) / 100;
}

// Credit notes as negative rows: add them to invoice rows and every sum comes out net.
// `deduction` keeps them out of the invoice counts.
const asDeductions = (notes) => (notes || []).map((n) => ({
  ...n, deduction: true,
  taxable_value: -num(n.taxable_value), cgst: -num(n.cgst), sgst: -num(n.sgst), igst: -num(n.igst), total: -num(n.total),
}));

// ── Pure aggregation ──────────────────────────────────────────
function summarize(rows) {
  let taxable = 0, cgst = 0, sgst = 0, igst = 0, total = 0;
  for (const r of rows || []) {
    taxable += num(r.taxable_value); cgst += num(r.cgst); sgst += num(r.sgst);
    igst += num(r.igst); total += num(r.total);
  }
  return {
    count: (rows || []).filter((r) => !r.deduction).length,
    taxable: round2(taxable),
    cgst: round2(cgst), sgst: round2(sgst), igst: round2(igst),
    totalGst: round2(cgst + sgst + igst),
    total: round2(total),
  };
}

// Output − credit notes − ITC. ITC is 0 (no input-GST data).
function liability(rows, notes = []) {
  const s = summarize(rows);
  const cn = byHead(notes);
  return {
    output: { cgst: s.cgst, sgst: s.sgst, igst: s.igst, total: s.totalGst },
    creditNotes: cn,
    itc: { cgst: 0, sgst: 0, igst: 0, total: 0, note: 'No input-GST data captured — see limitations §9' },
    netLiability: round2(s.totalGst - cn.total),
  };
}

function byHead(rows) {
  const s = summarize(rows);
  return { cgst: s.cgst, sgst: s.sgst, igst: s.igst, total: s.totalGst };
}

function byRate(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const pct = ratePct(r);
    const g = map.get(pct) || { rate: pct, taxable: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, count: 0 };
    g.taxable += num(r.taxable_value); g.cgst += num(r.cgst); g.sgst += num(r.sgst);
    g.igst += num(r.igst); g.gst += gstOf(r); g.count += r.deduction ? 0 : 1;
    map.set(pct, g);
  }
  return [...map.values()]
    .map((g) => ({ ...g, taxable: round2(g.taxable), cgst: round2(g.cgst), sgst: round2(g.sgst), igst: round2(g.igst), gst: round2(g.gst) }))
    .sort((a, b) => a.rate - b.rate);
}

function byPos(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const code = r.place_of_supply || 'UNKNOWN';
    const g = map.get(code) || { stateCode: code, taxable: 0, cgst: 0, sgst: 0, igst: 0, count: 0 };
    g.taxable += num(r.taxable_value); g.cgst += num(r.cgst); g.sgst += num(r.sgst);
    g.igst += num(r.igst); g.count += r.deduction ? 0 : 1;
    map.set(code, g);
  }
  return [...map.values()]
    .map((g) => ({ ...g, taxable: round2(g.taxable), cgst: round2(g.cgst), sgst: round2(g.sgst), igst: round2(g.igst) }))
    .sort((a, b) => b.taxable - a.taxable);
}

function bySource(rows) {
  const map = new Map();
  for (const r of rows || []) {
    const k = r.source_type || 'other';
    const g = map.get(k) || { sourceType: k, taxable: 0, gst: 0, count: 0 };
    g.taxable += num(r.taxable_value); g.gst += gstOf(r); g.count += 1;
    map.set(k, g);
  }
  return [...map.values()].map((g) => ({ ...g, taxable: round2(g.taxable), gst: round2(g.gst) }));
}

// ── Return working papers (labelled "working", NOT filing files) ──
// GSTR-3B working: 3.1(a) outward taxable supplies + 3.2 inter-state breakup, both net of
// the period's credit notes.
function gstr3bWorking(rows, notes = []) {
  const net = [...(rows || []), ...asDeductions(notes)];
  const s = summarize(net);
  const interStateByPos = byPos(net).filter((p) => p.igst !== 0)
    .map((p) => ({ posStateCode: p.stateCode, taxable: p.taxable, igst: p.igst }));
  return {
    label: 'GSTR-3B working (not a filing file)',
    outwardTaxableSupplies: { taxableValue: s.taxable, igst: s.igst, cgst: s.cgst, sgst: s.sgst },
    interStateSupplies: interStateByPos,
    itcAvailable: { igst: 0, cgst: 0, sgst: 0, note: 'No input-GST data captured' },
    netTaxPayable: { total: s.totalGst },
  };
}

// GSTR-1 working: B2B (buyer has GSTIN) vs B2C, each split by rate. A credit note to a
// registered buyer is reported on its own; one to anyone else reduces the B2C totals.
function gstr1Working(rows, notes = []) {
  const b2b = [], b2c = [];
  for (const r of rows || []) (r.buyer_gstin ? b2b : b2c).push(r);
  const registered = (notes || []).filter((n) => n.buyer_gstin);
  b2c.push(...asDeductions((notes || []).filter((n) => !n.buyer_gstin)));
  return {
    label: 'GSTR-1 working (not a filing file)',
    b2b: { summary: summarize(b2b), byRate: byRate(b2b) },
    b2c: { summary: summarize(b2c), byRate: byRate(b2c) },
    creditNotes: { summary: summarize(registered), byRate: byRate(registered) },
  };
}

// The credit note register, for the report CSV and the export pack.
const CREDIT_NOTE_CSV_HEADER = ['Credit note', 'Date', 'Against invoice', 'Invoice date', 'Source', 'Buyer', 'GSTIN', 'POS', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'SAC', 'Refund'];
const creditNoteCsvRow = (n) => [n.invoice_number, n.issued_at, n.original_invoice_number, n.original_issued_at, n.source_type, n.buyer_name, n.buyer_gstin || '', n.place_of_supply || '', n.taxable_value, n.cgst, n.sgst, n.igst, n.total, n.sac_code || '', n.refund_id];

// ── DB layer (thin) ───────────────────────────────────────────
function applyFilters(q, { from, to, sourceType, gstin, posCode } = {}) {
  if (from) q = q.gte('issued_at', from);
  if (to) q = q.lt('issued_at', to);
  if (sourceType) q = q.eq('source_type', sourceType);
  if (gstin) q = q.eq('buyer_gstin', gstin);
  if (posCode) q = q.eq('place_of_supply', posCode);
  return q;
}

// Fetch every invoice row in a period for aggregation. Period-bounded, so the row
// count is one tax period — acceptable in memory.
// ponytail: move to an indexed SQL aggregation view if a single period ever
// exceeds ~50k invoices (mirrors financeAdminController's P4 TODO).
async function fetchInvoiceRows(filters = {}) {
  const { supabaseAdmin } = require('../../config/supabase');
  const q = applyFilters(supabaseAdmin.from('invoices').select(INVOICE_COLS), filters);
  const { data, error } = await q.order('issued_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// Database without v3.278 yet: no notes have been issued.
const noNotesTable = (error) => /credit_notes/i.test(error?.message || '') && /could not find|does not exist|schema cache/i.test(error.message);

async function fetchCreditNoteRows(filters = {}) {
  const { supabaseAdmin } = require('../../config/supabase');
  const q = applyFilters(supabaseAdmin.from('credit_notes').select(CREDIT_NOTE_COLS), filters);
  const { data, error } = await q.order('issued_at', { ascending: false });
  if (noNotesTable(error)) return [];
  if (error) throw error;
  return data || [];
}

// Server-side paginated register of 'invoices' or 'credit_notes'.
async function fetchRegister(filters = {}, { page = 1, limit = 50 } = {}, table = 'invoices') {
  const { supabaseAdmin } = require('../../config/supabase');
  const p = Math.max(1, Number(page) || 1);
  const l = Math.min(500, Math.max(1, Number(limit) || 50));
  let q = applyFilters(supabaseAdmin.from(table).select(table === 'credit_notes' ? CREDIT_NOTE_COLS : INVOICE_COLS, { count: 'exact' }), filters);
  q = q.order('issued_at', { ascending: false }).range((p - 1) * l, p * l - 1);
  const { data, error, count } = await q;
  if (noNotesTable(error)) return { rows: [], total: 0, page: p, limit: l };
  if (error) throw error;
  return { rows: data || [], total: count || 0, page: p, limit: l };
}

// An invoice or a credit note, full row (`credit_note_number` tells them apart).
async function fetchInvoiceById(id) {
  const { supabaseAdmin } = require('../../config/supabase');
  const { data: inv } = await supabaseAdmin.from('invoices').select('*').eq('id', id).maybeSingle();
  if (inv) return inv;
  const { data: note } = await supabaseAdmin.from('credit_notes').select('*').eq('id', id).maybeSingle();
  return note ? { ...note, invoice_number: note.credit_note_number } : null;
}

module.exports = {
  INVOICE_COLS, sellerStateCode: seller.stateCode, ratePct,
  summarize, liability, byHead, byRate, byPos, bySource, gstr3bWorking, gstr1Working,
  CREDIT_NOTE_CSV_HEADER, creditNoteCsvRow,
  asDeductions, fetchInvoiceRows, fetchCreditNoteRows, fetchRegister, fetchInvoiceById,
};
