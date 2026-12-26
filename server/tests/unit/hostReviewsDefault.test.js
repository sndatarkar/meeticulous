'use strict';
/**
 * New doctors, dentists, dermatologists, advocates and CAs start with guest reviews off
 * (founder, 2026-12-26). Only the sign-up choice sets it: after that the switch is the host's.
 */
const mockDb = { from: null };
jest.mock('../../config/supabase', () => ({ supabaseAdmin: mockDb, supabase: mockDb }));
jest.mock('../../utils/posthog', () => ({ capture: jest.fn() }));
const fakeDb = require('../helpers/fakeDb');
const hostReviews = require('../../services/hostReviews');
const onboarding = require('../../controllers/vendorOnboardingController');

let tables;
const start = (over = {}) => {
  tables = { profiles: [{ id: 'h1', username: 'asha', reviews_enabled: true, onboarding_step_completed: 3, onboarding_completed: false, ...over }] };
  mockDb.from = fakeDb(tables).from;
  hostReviews.clear();
};
const reviewsOn = () => tables.profiles[0].reviews_enabled;

test.each(['doctor', 'dentist', 'dermatologist', 'advocate', 'chartered-accountant'])('a new %s starts with reviews off', async (slug) => {
  start();
  await onboarding.savePersona('h1', slug);
  expect(reviewsOn()).toBe(false);
  expect(await hostReviews.reviewsOff({ id: 'h1' })).toBe(true);
});

test('every other profession starts with reviews on', async () => {
  start();
  await onboarding.savePersona('h1', 'yoga-trainer');
  expect(reviewsOn()).toBe(true);
});

test('picked doctor by mistake, then designer: reviews are on again', async () => {
  start();
  await onboarding.savePersona('h1', 'doctor');
  await onboarding.savePersona('h1', 'graphic-designer');
  expect(reviewsOn()).toBe(true);
});

test('the older sign-up step does the same', async () => {
  start();
  await onboarding.updateOnboardingStep('h1', 'asha', 4, { primary_category: 'advocate' });
  expect(reviewsOn()).toBe(false);
});

test('a host who has finished sign-up keeps their own choice', async () => {
  start({ onboarding_completed: true, onboarding_step_completed: 6 });
  await onboarding.savePersona('h1', 'doctor');
  expect(reviewsOn()).toBe(true);
});
