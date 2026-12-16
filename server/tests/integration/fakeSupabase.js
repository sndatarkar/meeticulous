'use strict';
/**
 * fakeSupabase.js — a small in-memory stand-in for supabaseAdmin, for end-to-end
 * tests that need REAL reads-after-writes across services (not per-call stubs).
 *
 * Supports the PostgREST builder surface the payout rail uses: select / insert /
 * update / upsert / delete, eq / neq / is / not(col,'is',null) / in / lt / lte / gt / or("a.op.v,…"),
 * order (sorts; nulls last) / limit, then / maybeSingle / single, and two RPCs:
 *   post_journal_entry  idempotent on (source_type, source_id), rejects an
 *                       unbalanced entry (as the DB function does);
 *   anything else       → { data: null, error: null }.
 * `_missing(table, cols)` makes those columns absent (PostgREST 42703 error), to
 * exercise the code's schema fallbacks. Unique: product_purchases.razorpay_order_id; host_webhook_deliveries (webhook_id, event_key).
 * ponytail: linear scans, no joins (a select's embedded relations are ignored).
 */

const crypto = require('crypto');

// An entry is a column, or an array of columns for a composite key.
const UNIQUE = { product_purchases: ['razorpay_order_id'], host_webhook_deliveries: [['webhook_id', 'event_key']] };

function makeFakeSupabase() {
  let tables = {};
  let missing = {};

  const rowsOf = (t) => (tables[t] = tables[t] || []);
  const missingErr = (t, c) => ({ code: '42703', message: `column ${t}.${c} does not exist` });
  const findMissing = (t, cols) => cols.find((c) => missing[t]?.has(c));

  const val = (v) => (typeof v === 'string' ? v.replace(/^"|"$/g, '') : v);
  const cmp = (op, a, b) => {
    switch (op) {
      case 'eq': return a != null && String(a) === String(b);
      case 'neq': return a == null || String(a) !== String(b);
      case 'is': return b === null || b === 'null' ? a == null : a === b;
      case 'lt': return a != null && a < b;
      case 'gt': return a != null && a > b;
      case 'lte': return a != null && a <= b;
      default: throw new Error(`fakeSupabase: op ${op}`);
    }
  };

  function builder(table) {
    const q = { op: 'select', filters: [], cols: [], limit: null, patch: null, rows: null, order: [] };
    const filter = (col, fn) => { q.cols.push(col); q.filters.push(fn); return api; };

    function run() {
      const bad = findMissing(table, q.cols);
      if (bad) return { data: null, error: missingErr(table, bad) };
      const all = rowsOf(table);
      if (q.op === 'insert' || q.op === 'upsert') {
        const out = [];
        for (const r of q.rows) {
          const bad2 = findMissing(table, Object.keys(r));
          if (bad2) return { data: null, error: missingErr(table, bad2) };
          if (q.op === 'upsert' && q.onConflict) {
            const keys = q.onConflict.split(',');
            const hit = all.find((x) => keys.every((k) => x[k] === r[k]));
            if (hit) { Object.assign(hit, r); out.push(hit); continue; }
          }
          for (const u of UNIQUE[table] || []) {
            const ks = [].concat(u);
            if (ks.every((k) => r[k] != null) && all.some((x) => ks.every((k) => x[k] === r[k]))) {
              return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint (${ks.join(',')})` } };
            }
          }
          const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...r };
          all.push(row); out.push(row);
        }
        return { data: out.map((r) => ({ ...r })), error: null };
      }
      let hits = all.filter((r) => q.filters.every((f) => f(r)));
      if (q.op === 'update') {
        const bad3 = findMissing(table, Object.keys(q.patch));
        if (bad3) return { data: null, error: missingErr(table, bad3) };
        hits.forEach((r) => Object.assign(r, q.patch));
      }
      if (q.op === 'delete') tables[table] = all.filter((r) => !hits.includes(r));
      if (q.order.length) {
        hits = [...hits].sort((a, b) => {
          for (const { col, asc } of q.order) {
            if (a[col] === b[col]) continue;
            if (a[col] == null) return 1; // nulls last, as Postgres does for ascending
            if (b[col] == null) return -1;
            return (a[col] < b[col] ? -1 : 1) * (asc ? 1 : -1);
          }
          return 0;
        });
      }
      if (q.limit != null) hits = hits.slice(0, q.limit);
      return { data: hits.map((r) => ({ ...r })), error: null };
    }

    const api = {
      select(cols) {
        if (q.op === 'select' && typeof cols === 'string' && cols !== '*') {
          q.cols.push(...cols.split(',').map((c) => c.trim()).filter((c) => c && !c.includes('(') && !c.includes(')')));
        }
        return api;
      },
      insert(r) { q.op = 'insert'; q.rows = Array.isArray(r) ? r : [r]; return api; },
      upsert(r, o = {}) { q.op = 'upsert'; q.rows = Array.isArray(r) ? r : [r]; q.onConflict = o.onConflict; return api; },
      delete() { q.op = 'delete'; return api; },
      update(p) { q.op = 'update'; q.patch = p; return api; },
      eq: (c, v) => filter(c, (r) => cmp('eq', r[c], v)),
      neq: (c, v) => filter(c, (r) => cmp('neq', r[c], v)),
      is: (c, v) => filter(c, (r) => cmp('is', r[c], v)),
      lt: (c, v) => filter(c, (r) => cmp('lt', r[c], v)),
      lte: (c, v) => filter(c, (r) => cmp('lte', r[c], v)),
      gt: (c, v) => filter(c, (r) => cmp('gt', r[c], v)),
      in: (c, arr) => filter(c, (r) => arr.map(String).includes(String(r[c]))),
      not: (c, op, v) => filter(c, (r) => !cmp(op, r[c], v)),
      or(expr) {
        const parts = expr.split(',').map((p) => {
          const [c, op, ...rest] = p.split('.');
          return { c, op, v: val(rest.join('.')) };
        });
        parts.forEach((p) => q.cols.push(p.c));
        q.filters.push((r) => parts.some((p) => cmp(p.op, r[p.c], p.v)));
        return api;
      },
      order(col, o = {}) { q.cols.push(col); q.order.push({ col, asc: o.ascending !== false }); return api; },
      range: () => api,
      limit(n) { q.limit = n; return api; },
      maybeSingle: async () => { const r = run(); return r.error ? r : { data: r.data[0] || null, error: null }; },
      single: async () => {
        const r = run();
        if (r.error) return r;
        return r.data[0] ? { data: r.data[0], error: null } : { data: null, error: { code: 'PGRST116', message: 'no rows' } };
      },
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    };
    return api;
  }

  async function rpc(name, args) {
    if (name !== 'post_journal_entry') return { data: null, error: null };
    const p = args.p;
    const j = rowsOf('journal_entries');
    const hit = j.find((e) => e.source_type === p.source_type && String(e.source_id) === String(p.source_id));
    if (hit) return { data: hit.id, error: null };
    const sum = (s) => Math.round(p.lines.reduce((t, l) => t + (l[s] || 0), 0) * 100);
    if (sum('debit') !== sum('credit')) return { data: null, error: { message: 'unbalanced entry' } };
    if (p.lines.some((l) => l.debit < 0 || l.credit < 0)) return { data: null, error: { message: 'line amounts cannot be negative' } };
    const entry = { id: crypto.randomUUID(), ...p };
    j.push(entry);
    return { data: entry.id, error: null };
  }

  return {
    from: (t) => builder(t),
    rpc,
    // test controls
    _reset(seed = {}) { tables = JSON.parse(JSON.stringify(seed)); missing = {}; },
    _rows: (t) => rowsOf(t),
    _missing(t, cols) { missing[t] = new Set(cols); },
  };
}

module.exports = { makeFakeSupabase };
