'use strict';
// A tiny in-memory stand-in for supabaseAdmin, for tests about STATE (which row changed,
// how many times) rather than about which query ran. Supports what the membership code uses.
module.exports = function fakeDb(tables = {}, { unique = {} } = {}) {
  let seq = 0;
  const rows = (t) => (tables[t] = tables[t] || []);
  const at = (r, k) => (k in r ? r[k] : k.split(/->>?|\./).reduce((o, p) => o?.[p], r)); // 'profiles.role' reads the embed, 'payload->>key' the JSON
  const has = (got, want) => (want && typeof want === 'object' ? Object.entries(want).every(([k, v]) => (Array.isArray(want) ? (got || []).includes(v) : has(got?.[k], v))) : got === want);
  const from = (t) => {
    const f = []; let op = 'select', payload = null, max = null, order = null, returning = false, head = false;
    const q = {
      select: (_c, o) => { if (op !== 'select') returning = true; if (o?.head) head = true; return q; },
      insert: (r) => { op = 'insert'; payload = r; return q; },
      update: (p) => { op = 'update'; payload = p; return q; },
      delete: () => { op = 'delete'; return q; },
      eq: (k, v) => { f.push((r) => at(r, k) === v); return q; },
      neq: (k, v) => { f.push((r) => at(r, k) !== v); return q; },
      in: (k, vs) => { f.push((r) => vs.includes(r[k])); return q; },
      not: (k, _is, v) => { f.push((r) => (at(r, k) ?? null) !== v); return q; },
      is: (k, v) => { f.push((r) => (at(r, k) ?? null) === v); return q; },
      ilike: (k, v) => { f.push((r) => String(at(r, k) ?? '').toLowerCase() === String(v).toLowerCase()); return q; },
      contains: (k, vs) => { f.push((r) => has(r[k], vs)); return q; },
      like: (k, v) => { f.push((r) => String(at(r, k) ?? '').startsWith(v.replace(/%$/, ''))); return q; }, // 'start%' only
      gte: (k, v) => { f.push((r) => r[k] != null && r[k] >= v); return q; },
      lte: (k, v) => { f.push((r) => r[k] != null && r[k] <= v); return q; },
      lt: (k, v) => { f.push((r) => r[k] != null && r[k] < v); return q; },
      gt: (k, v) => { f.push((r) => r[k] != null && r[k] > v); return q; },
      // Only what services/hostPage.js asks: 'a.eq.true,b.eq.true'.
      or: (text) => { const any = text.split(',').map((c) => c.split('.eq.')); f.push((r) => any.some(([k, v]) => String(at(r, k)) === v)); return q; },
      order: (k, o) => { order = [k, o?.ascending !== false]; return q; },
      limit: (n) => { max = n; return q; },
      range: (a, b) => { f.range = [a, b]; return q; },
      single: () => run(true), maybeSingle: () => run(true),
      then: (a, b) => run(false).then(a, b),
    };
    const run = async (one) => {
      let hit = rows(t).filter((r) => f.every((fn) => fn(r)));
      let error = null;
      if (op === 'insert') {
        const row = { id: `${t}_${++seq}`, ...payload };
        if (unique[t] && rows(t).some((r) => unique[t](r, row))) return { data: null, error: { code: '23505', message: 'duplicate key' } };
        rows(t).push(row); hit = [row];
      } else if (op === 'update') hit.forEach((r) => Object.assign(r, payload));
      else if (op === 'delete') tables[t] = rows(t).filter((r) => !hit.includes(r));
      if (order) hit = [...hit].sort((a, b) => (a[order[0]] < b[order[0]] ? -1 : 1) * (order[1] ? 1 : -1));
      if (f.range) hit = hit.slice(f.range[0], f.range[1] + 1);
      if (max != null) hit = hit.slice(0, max);
      if (head) return { count: hit.length, error };
      const data = hit.map((r) => ({ ...r }));
      return { data: one ? data[0] || null : (op === 'select' || returning ? data : null), error };
    };
    return q;
  };
  return { from, tables, rpc: async () => ({ data: 1, error: null }) };
};
