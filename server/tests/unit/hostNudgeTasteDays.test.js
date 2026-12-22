'use strict';
// The taste API returns the host's own trial length so the countdown can scale its urgency.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { plan: 'free' } }) }) }) }) } }));
jest.mock('../../services/planService', () => ({ isFreeSlug: () => true, resolveVendorPlan: () => 'free' }));
jest.mock('../../services/proTaste', () => ({ ...jest.requireActual('../../services/proTaste'), firstBookingAt: jest.fn() }));
const proTaste = require('../../services/proTaste');
const { tasteFor } = require('../../controllers/hostNudgeController');

test('taste payload carries tasteDays: 14 for a new host, 60 for a grandfathered one', async () => {
  proTaste.firstBookingAt.mockResolvedValue('2027-02-01T00:00:00Z');
  expect((await tasteFor('h1')).tasteDays).toBe(14);
  proTaste.firstBookingAt.mockResolvedValue('2026-12-01T00:00:00Z');
  expect((await tasteFor('h1')).tasteDays).toBe(60);
});
