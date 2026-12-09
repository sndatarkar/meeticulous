// Support holidays (audit M7): in-memory IST date Set consulted by supportHours.
const mockResult = { select: { data: [], error: null }, insert: { error: null }, del: { error: null } };
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ order: async () => mockResult.select }),
      insert: async () => mockResult.insert,
      delete: () => ({ eq: async () => mockResult.del }),
    }),
  },
}));

const h = require('../../utils/supportHours');
const ctl = require('../../controllers/supportHolidaysController');

const res = () => { const r = { statusCode: 200 }; r.status = (c) => { r.statusCode = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.end = () => r; r.send = () => r; return r; };

beforeEach(() => {
  h.setHolidays([]);
  mockResult.select = { data: [], error: null }; mockResult.insert = { error: null }; mockResult.del = { error: null };
});

// Mon 2026-08-31 is the holiday. 11am IST = 05:30Z.
const MON_11 = new Date('2026-08-31T05:30:00Z');

test('isOpen is false at 11am IST on a holiday weekday', () => {
  expect(h.isOpen(MON_11)).toBe(true);
  h.setHolidays(['2026-08-31']);
  expect(h.isOpen(MON_11)).toBe(false);
});

test('businessMinutesBetween skips a holiday', () => {
  h.setHolidays(['2026-08-31']);
  // Fri 28th 10:00 IST -> Tue Sep 1 10:00 IST: Fri 480 only (Mon holiday).
  expect(h.businessMinutesBetween(new Date('2026-08-28T04:30:00Z'), new Date('2026-09-01T04:30:00Z'))).toBe(480);
});

test('nextOpen skips a holiday Monday to Tuesday 10am IST', () => {
  h.setHolidays(['2026-08-31']);
  expect(h.nextOpen(new Date('2026-08-29T06:00:00Z')).toISOString()).toBe('2026-09-01T04:30:00.000Z');
});

test('nextOpenLabel names the day after the holiday', () => {
  h.setHolidays(['2026-08-31']);
  expect(h.nextOpenLabel(new Date('2026-08-29T06:00:00Z'))).toBe('Tuesday, 10am IST');
});

test('holidaysLoaded is false until refreshHolidays succeeds, and stays false on a query error', async () => {
  expect(h.holidaysLoaded()).toBe(false);
  mockResult.select = { data: null, error: { code: '42P01' } };
  await h.refreshHolidays();
  expect(h.holidaysLoaded()).toBe(false);
  mockResult.select = { data: [{ date: '2026-08-31', label: 'x' }], error: null };
  await h.refreshHolidays();
  expect(h.holidaysLoaded()).toBe(true);
  expect(h.isHoliday(MON_11)).toBe(true);
});

test('POST validates the date and label', async () => {
  for (const body of [{ date: 'nope', label: 'x' }, { date: '2026-02-30', label: 'x' }, { date: '2026-08-31', label: 'x'.repeat(61) }]) {
    const r = res(); await ctl.add({ body }, r);
    expect(r.statusCode).toBe(400);
  }
});

test('POST/DELETE refresh the cache', async () => {
  mockResult.select = { data: [{ date: '2026-08-31', label: 'x' }], error: null };
  const r = res(); await ctl.add({ body: { date: '2026-08-31', label: 'x' } }, r);
  expect(r.statusCode).toBe(201);
  expect(h.isHoliday(MON_11)).toBe(true);
  mockResult.select = { data: [], error: null };
  const d = res(); await ctl.remove({ params: { date: '2026-08-31' } }, d);
  expect(d.statusCode).toBe(204);
  expect(h.isHoliday(MON_11)).toBe(false);
});

test('23505 duplicate -> 409', async () => {
  mockResult.insert = { error: { code: '23505' } };
  const r = res(); await ctl.add({ body: { date: '2026-08-31', label: 'x' } }, r);
  expect(r.statusCode).toBe(409);
  expect(r.body.message).toBe('That date is already a holiday.');
});

test('missing table (42P01) -> 409', async () => {
  mockResult.insert = { error: { code: '42P01' } };
  const r = res(); await ctl.add({ body: { date: '2026-08-31', label: 'x' } }, r);
  expect(r.statusCode).toBe(409);
  expect(r.body.message).toBe('Support holidays need migration v3.242.');
  mockResult.select = { data: null, error: { code: '42P01' } };
  const l = res(); await ctl.list({}, l);
  expect(l.statusCode).toBe(409);
});

test('POST accepts a blank label (the page treats it as optional)', async () => {
  mockResult.select = { data: [{ date: '2026-08-31', label: '' }], error: null };
  const r = res(); await ctl.add({ body: { date: '2026-08-31', label: '  ' } }, r);
  expect(r.statusCode).toBe(201);
});
