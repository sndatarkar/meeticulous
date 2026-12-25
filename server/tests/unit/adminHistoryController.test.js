/**
 * Daily history behind the admin charts: IST day edges, zero-filled days, demo money
 * left out, revenue ex-GST, and a failed read reported as a failure (never as zeros).
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { AREAS, buildHistory } = require('../../controllers/adminHistoryController');
const { PERMISSION_SET } = require('../../lib/adminPermissions');

const NOW = Date.parse('2026-12-25T06:00:00Z');
let tables; let writes;
beforeEach(() => {
  tables = {}; writes = [];
  supabaseAdmin.from.mockImplementation((t) => {
    const calls = {};
    const q = new Proxy({}, { get: (_, m) => {
      if (m === 'then') return (ok, no) => Promise.resolve(tables[t]?.error ? { data: null, error: tables[t].error } : { data: tables[t] || [], error: null }).then(ok, no);
      return (...a) => { if (['insert', 'update', 'upsert', 'delete', 'rpc'].includes(m)) writes.push(m); calls[m] = a; return q; };
    } });
    return q;
  });
});
const day = (h, d) => h.rows.find((r) => r.date === d);

it('puts a payment on its IST day, fills quiet days with 0, and skips demo money', async () => {
  const b = { payment_status: 'paid', customer_total: 1100, vendor_amount: 900, platform_fee_amount: 0, platform_fee_gst: 0, commission_applied: 118, commission_gst: 18 };
  tables.bookings = [
    { ...b, id: 1, paid_at: '2026-12-23T18:29:00Z' }, // 23:59 IST on the 23rd
    { ...b, id: 2, paid_at: '2026-12-23T18:31:00Z' }, // 00:01 IST on the 24th
    { ...b, id: 3, paid_at: '2026-12-23T18:31:00Z', razorpay_payment_id: 'pay_demo_1' },
  ];
  const h = await buildHistory('revenue', NOW);
  expect(day(h, '2026-12-23')).toEqual({ date: '2026-12-23', gross: 118, bookingFees: 100, subscriptions: 0, tax: 18 });
  expect(day(h, '2026-12-24').gross).toBe(118);
  expect(day(h, '2026-12-22').gross).toBe(0);
  expect([h.from, h.to]).toEqual(['2026-06-30', '2026-12-25']);
  expect(h.rows).toHaveLength(179);
});

it('parts add up: every booking is paid or not', async () => {
  tables.bookings = [{ id: 1, created_at: '2026-12-25T01:00:00Z', payment_status: 'paid' }, { id: 2, created_at: '2026-12-25T01:00:00Z', payment_status: 'pending' }];
  expect(day(await buildHistory('bookings', NOW), '2026-12-25')).toEqual({ date: '2026-12-25', total: 2, paid: 1, other: 1 });
});

it('counts only a host\'s first paid booking', async () => {
  tables.bookings = [{ id: 1, host_id: 'h', paid_at: '2026-12-20T06:00:00Z' }, { id: 2, host_id: 'h', paid_at: '2026-12-10T06:00:00Z' }];
  const h = await buildHistory('activation', NOW);
  expect(h.rows.reduce((t, r) => t + r.firstPaid, 0)).toBe(1);
  expect(day(h, '2026-12-10').firstPaid).toBe(1);
});

it('searches use the same match rule as the search report', async () => {
  tables.search_views = ['exact', 'partial', 'relaxed_city', 'none'].map((match, id) => ({ id, match, created_at: '2026-12-25T01:00:00Z' }));
  expect(day(await buildHistory('search', NOW), '2026-12-25')).toEqual({ date: '2026-12-25', searches: 4, found: 2, empty: 2 });
});

it('a failed read is an error, not a row of zeros', async () => {
  tables.support_threads = { error: { message: 'boom' } };
  await expect(buildHistory('support', NOW)).rejects.toMatchObject({ message: 'boom' });
});

it.each(Object.keys(AREAS))('%s: only numbers per day, no writes, a real permission', async (area) => {
  const h = await buildHistory(area, NOW);
  h.rows.forEach((r) => Object.entries(r).forEach(([k, v]) => k !== 'date' && expect(typeof v).toBe('number')));
  expect(writes).toEqual([]);
  expect(PERMISSION_SET.has(AREAS[area].perm)).toBe(true);
});
