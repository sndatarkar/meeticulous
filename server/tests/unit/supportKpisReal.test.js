// KPIs against the REAL supportHours (no mock) — the string-tolerant fake in
// supportKpis.test.js once hid a Date-vs-string crash that made the panel read "unavailable".
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { computeKpis } = require('../../services/supportInsightsService');

// Wed 2026-12-09; support hours 10:00-18:00 IST = 04:30-12:30 UTC
const NOW = Date.parse('2026-12-09T10:00:00Z'); // 15:30 IST
const CUTOFF = '2026-12-01T00:00:00Z';
function qb(result) {
  const b = {};
  ['select', 'eq', 'gte', 'in'].forEach((m) => { b[m] = () => b; });
  b.then = (res) => res(result);
  return b;
}
function wire({ win = [], open = [], esc = [] } = {}) {
  const threads = [{ data: win, error: null }, { data: open, error: null }];
  supabaseAdmin.from.mockImplementation((t) =>
    t === 'support_threads' ? qb(threads.shift()) : qb({ data: esc, error: null }));
}

test('real hours: FHRT 75 and 180 business min, SLA 50%', async () => {
  const row = (resp) => ({ first_waiting_at: '2026-12-09T05:00:00Z', first_human_response_at: resp, resolved_at: null, reopen_count: 0 });
  wire({ win: [row('2026-12-09T06:15:00Z'), row('2026-12-09T08:00:00Z')] });
  const k = await computeKpis(CUTOFF, NOW);
  expect(k.available).toBe(true);
  expect(k.fhrt).toEqual({ median_min: 75, p90_min: 180, n: 2 });
  expect(k.sla_attainment).toEqual({ pct: 0.5, n: 2 });
});

test('fractional business minutes are rounded to whole minutes', async () => {
  // 75.5 min and 90.4 min
  wire({ win: [
    { first_waiting_at: '2026-12-09T05:00:00Z', first_human_response_at: '2026-12-09T06:15:30Z', resolved_at: null, reopen_count: 0 },
    { first_waiting_at: '2026-12-09T05:00:00Z', first_human_response_at: '2026-12-09T06:30:24Z', resolved_at: null, reopen_count: 0 },
  ] });
  const k = await computeKpis(CUTOFF, NOW);
  expect(Number.isInteger(k.fhrt.median_min)).toBe(true);
  expect(k.fhrt.median_min).toBe(76);
});

test('a pair with first_waiting_at after the response is skipped', async () => {
  wire({ win: [
    { first_waiting_at: '2026-12-09T08:00:00Z', first_human_response_at: '2026-12-09T06:00:00Z', resolved_at: null, reopen_count: 0 },
    { first_waiting_at: '2026-12-09T05:00:00Z', first_human_response_at: '2026-12-09T06:00:00Z', resolved_at: null, reopen_count: 0 },
  ] });
  const k = await computeKpis(CUTOFF, NOW);
  expect(k.fhrt.n).toBe(1);
  expect(k.fhrt.median_min).toBe(60);
});

test('backlog age measures the CURRENT wait (sla_waiting_since) for a reopened thread', async () => {
  wire({ open: [{ first_waiting_at: '2026-11-20T05:00:00Z', sla_waiting_since: '2026-12-09T09:00:00Z', created_at: '2026-11-19T05:00:00Z' }] });
  const k = await computeKpis(CUTOFF, NOW);
  expect(k.backlog).toEqual({ lt1: 1, d1to3: 0, gt3: 0 });
});
