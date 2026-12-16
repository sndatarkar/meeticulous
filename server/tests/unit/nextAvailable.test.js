'use strict';
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/availabilityService', () => ({ computeSlots: jest.fn() }));
jest.mock('../../utils/profileSecrets', () => ({ attachGoogleTokens: jest.fn(async () => {}) }));
const { supabaseAdmin } = require('../../config/supabase');
const { computeSlots } = require('../../services/availabilityService');
const { findNext, nextFor } = require('../../services/nextAvailable');

const NOW = Date.parse('2026-12-16T20:00:00Z'); // already the 17th in India
let rows;
beforeEach(() => {
  require('../../services/responseCache').clear();
  rows = { services: [{ id: 'long', duration: 60 }, { id: 'short', duration: 15 }], profiles: { id: 'h' }, availability: { timezone: 'Asia/Kolkata' } };
  supabaseAdmin.from.mockImplementation((table) => {
    const answer = () => Promise.resolve({ data: rows[table], error: null });
    const c = { select: () => c, eq: () => c, single: answer, maybeSingle: answer, then: (a, b) => answer().then(a, b) };
    return c;
  });
  computeSlots.mockReset().mockResolvedValue({ slots: [] });
});

test('the first day with a free slot, counted in the host’s own timezone', async () => {
  computeSlots.mockImplementation(async ({ dateStr }) => ({ slots: dateStr === '2026-12-19' ? ['10:00'] : [] }));
  expect(await findNext('h', NOW)).toEqual({ date: '2026-12-19', timezone: 'Asia/Kolkata' });
  expect(computeSlots.mock.calls.map(([a]) => a.dateStr)).toEqual(['2026-12-17', '2026-12-18', '2026-12-19']);
  expect(computeSlots.mock.calls[0][0].service.id).toBe('short');
});
test('a day that could not be checked against their calendar is not promised', async () => {
  computeSlots.mockResolvedValue({ slots: ['10:00'], calendarUnverified: true });
  expect(await findNext('h', NOW)).toEqual({ date: null });
});
test('nothing free in three weeks, or no service: no day', async () => {
  expect(await findNext('h', NOW)).toEqual({ date: null });
  expect(computeSlots).toHaveBeenCalledTimes(21);
  rows.services = [];
  expect(await findNext('h', NOW)).toEqual({ date: null });
});
test('kept for a while, and a failure is no day rather than an error', async () => {
  computeSlots.mockResolvedValue({ slots: ['10:00'] });
  await nextFor('h'); await nextFor('h');
  expect(computeSlots).toHaveBeenCalledTimes(1);
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  computeSlots.mockRejectedValue(new Error('down'));
  expect(await nextFor('other')).toEqual({ date: null });
  quiet.mockRestore();
});
