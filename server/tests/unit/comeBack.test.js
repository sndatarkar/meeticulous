'use strict';
// "Come back on the 3rd working day": the date, and what happens to follow-ups already due.
const mockRows = [];
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: () => {
  const w = []; let ins; let upd;
  const hit = () => mockRows.filter((r) => w.every((f) => f(r)));
  const run = () => {
    if (ins) { const row = { id: `n${mockRows.length}`, status: 'open', ...ins }; mockRows.push(row); return [row]; }
    const rows = hit(); if (upd) rows.forEach((r) => Object.assign(r, upd)); return rows;
  };
  const q = { select: () => q, insert: (r) => { ins = r; return q; }, update: (r) => { upd = r; return q; },
    eq: (c, v) => { w.push((r) => r[c] === v); return q; }, lte: (c, v) => { w.push((r) => r[c] <= v); return q; },
    single: async () => ({ data: run()[0], error: null }), then: (ok, no) => Promise.resolve({ data: run(), error: null }).then(ok, no) };
  return q;
} } }));
jest.mock('../../services/crm/activity', () => ({ logActivity: jest.fn() }));
jest.mock('../../utils/sendEmail', () => jest.fn());

const hours = require('../../utils/supportHours');
const { comeBack } = require('../../services/crm/followUpService');
const open = () => mockRows.filter((r) => r.status === 'open').map((r) => r.title);

beforeEach(() => { mockRows.length = 0; hours.setHolidays([]); jest.useFakeTimers({ now: new Date('2026-12-24T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate'] }); });
afterEach(() => { jest.useRealTimers(); hours.setHolidays([]); });

test('the 3rd working day skips the weekend and holidays, at 10am IST', () => {
  expect(hours.workingDayAfter(3).toISOString()).toBe('2026-12-29T04:30:00.000Z');   // Thu → Fri, Mon, Tue
  hours.setHolidays(['2026-12-25']);
  expect(hours.workingDayAfter(3).toISOString()).toBe('2026-12-30T04:30:00.000Z');
});

test('opens the next follow-up and closes only the ones already due', async () => {
  mockRows.push({ id: 'a', lead_id: 'L', status: 'open', title: 'due', due_at: '2026-12-20T00:00:00Z' },
    { id: 'b', lead_id: 'L', status: 'open', title: 'later', due_at: '2027-02-01T00:00:00Z' },
    { id: 'c', lead_id: 'other', status: 'open', title: 'not theirs', due_at: '2026-12-20T00:00:00Z' });
  const next = await comeBack({ leadId: 'L', workingDays: 3, title: 'Check in', actorAdminId: 'me' });
  expect(next.due_at).toBe('2026-12-29T04:30:00.000Z');
  expect(open()).toEqual(['later', 'not theirs', 'Check in']);
});

test.each([[{}], [{ workingDays: 0 }], [{ workingDays: 'x' }], [{ dueAt: '2020-01-01' }], [{ dueAt: 'nope' }]])('refuses %j and changes nothing', async (when) => {
  mockRows.push({ id: 'a', lead_id: 'L', status: 'open', title: 'due', due_at: '2026-12-20T00:00:00Z' });
  await expect(comeBack({ leadId: 'L', ...when })).rejects.toThrow('Choose a date in the future');
  expect(open()).toEqual(['due']);
});
