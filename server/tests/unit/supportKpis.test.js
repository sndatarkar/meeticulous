// Support KPIs (FHRT, SLA, backlog, reopen) — supabaseAdmin mocked per table/call.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../utils/supportHours', () => ({
  BUSINESS_DAY_MIN: 480,
  // test double: business minutes == wall minutes
  businessMinutesBetween: (a, b) => Math.round((new Date(b) - new Date(a)) / 60000),
}));
const { supabaseAdmin } = require('../../config/supabase');
const { computeKpis } = require('../../services/supportInsightsService');

const NOW = Date.parse('2026-12-09T12:00:00Z');
const ago = (m) => new Date(NOW - m * 60000).toISOString();
function qb(result) {
  const b = {};
  ['select', 'eq', 'gte', 'in'].forEach((m) => { b[m] = () => b; });
  b.then = (res) => res(result);
  return b;
}
// threads call order: window rows, then open rows; escalations: open rows
function wire({ win = [], open = [], esc = [], err } = {}) {
  const threads = [{ data: win, error: err || null }, { data: open, error: err || null }];
  supabaseAdmin.from.mockImplementation((t) =>
    t === 'support_threads' ? qb(threads.shift()) : qb({ data: esc, error: err || null }));
}

test('FHRT median/p90 and SLA share over business minutes', async () => {
  const mk = (m) => ({ first_waiting_at: ago(1000), first_human_response_at: ago(1000 - m), resolved_at: null, reopen_count: 0 });
  wire({ win: [10, 20, 30, 40, 200].map(mk) });
  const k = await computeKpis(ago(86400), NOW);
  expect(k.available).toBe(true);
  expect(k.fhrt).toEqual({ median_min: 30, p90_min: 200, n: 5 });
  expect(k.sla_attainment).toEqual({ pct: 0.8, n: 5 });
});

test('reopen rate = reopened / resolved in window', async () => {
  const r = (c) => ({ resolved_at: ago(5), reopen_count: c });
  wire({ win: [r(0), r(0), r(1), r(2)] });
  const k = await computeKpis(ago(86400), NOW);
  expect(k.reopen_rate).toEqual({ pct: 0.5, n: 4 });
});

test('backlog buckets at the 480 and 1440 edges', async () => {
  const t = (m) => ({ first_waiting_at: ago(m), created_at: ago(9999) });
  wire({ open: [t(479), t(480), t(1440), t(1441)], esc: [{ created_at: ago(10) }] });
  const k = await computeKpis(ago(86400), NOW);
  expect(k.backlog).toEqual({ lt1: 2, d1to3: 2, gt3: 1 });
});

test('available:false with nulls on 42703', async () => {
  wire({ err: { code: '42703' } });
  const k = await computeKpis(ago(86400), NOW);
  expect(k).toEqual({ available: false, fhrt: null, sla_attainment: null, backlog: null, reopen_rate: null });
});
