'use strict';
// The 60-day WhatsApp trial is anchored on the host's FIRST real booking. A booking
// that was later cancelled still started the trial: cancelling it must not restart
// the 60 days (audit F23). Only an unpaid `pending` hold does not count.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('../integration/fakeSupabase').makeFakeSupabase() }));
const { supabaseAdmin: db } = require('../../config/supabase');
const proTaste = require('../../services/proTaste');

beforeEach(() => proTaste.clearCache());

test('first booking cancelled → the anchor is still its created_at', async () => {
  db._reset({ bookings: [
    { id: 'b1', host_id: 'h1', status: 'cancelled', created_at: '2026-10-01T00:00:00.000Z' },
    { id: 'b2', host_id: 'h1', status: 'confirmed', created_at: '2026-11-15T00:00:00.000Z' },
  ] });
  expect(await proTaste.firstBookingAt('h1')).toBe('2026-10-01T00:00:00.000Z');
});

test('an unpaid pending hold does not start the trial', async () => {
  db._reset({ bookings: [
    { id: 'b0', host_id: 'h2', status: 'pending', created_at: '2026-09-01T00:00:00.000Z' },
    { id: 'b1', host_id: 'h2', status: 'completed', created_at: '2026-10-01T00:00:00.000Z' },
  ] });
  expect(await proTaste.firstBookingAt('h2')).toBe('2026-10-01T00:00:00.000Z');
});

test('an abandoned checkout the reaper cancelled (still unpaid) does not start the trial', async () => {
  db._reset({ bookings: [
    { id: 'b0', host_id: 'h3', status: 'cancelled', payment_status: 'unpaid', created_at: '2026-09-01T00:00:00.000Z' },
    { id: 'b1', host_id: 'h3', status: 'cancelled', payment_status: 'refunded', created_at: '2026-10-01T00:00:00.000Z' },
  ] });
  expect(await proTaste.firstBookingAt('h3')).toBe('2026-10-01T00:00:00.000Z');
});
