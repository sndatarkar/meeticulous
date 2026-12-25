'use strict';
// services/hostReviews.js: who is off, how long we remember it, and what happens when we can't ask.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));

const fakeDb = require('../helpers/fakeDb');
const { supabaseAdmin } = require('../../config/supabase');
const hostReviews = require('../../services/hostReviews');

const HOSTS = () => ({ profiles: [
  { id: 'h1', username: 'Asha', reviews_enabled: false },
  { id: 'h2', username: 'ravi', reviews_enabled: true },
] });
const failing = (message) => () => {
  const q = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok) => ok({ data: null, error: { message } }) : () => q) });
  return q;
};
const use = (db) => { supabaseAdmin.from.mockReset(); supabaseAdmin.from.mockImplementation(db.from || db); };
const settle = () => new Promise((r) => setImmediate(r));

let clock;
beforeEach(() => {
  hostReviews.clear();
  clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('finds a host by id and by username in any letter case; a missing name is never off', async () => {
  use(fakeDb(HOSTS()));
  expect(await hostReviews.reviewsOff({ id: 'h1' })).toBe(true);
  expect(await hostReviews.reviewsOff({ username: 'aSHA' })).toBe(true);
  expect(await hostReviews.reviewsOff({ id: 'h2', username: 'ravi' })).toBe(false);
  expect(await hostReviews.reviewsOff({})).toBe(false);
});

test('one read serves everybody for a minute, then refreshes behind the old answer', async () => {
  use(fakeDb(HOSTS()));
  await Promise.all([hostReviews.reviewsOffHosts(), hostReviews.reviewsOffHosts()]);
  clock.mockReturnValue(1_059_000);
  await hostReviews.reviewsOffHosts();
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(1_061_000);
  use(fakeDb({ profiles: [] }));
  expect(await hostReviews.reviewsOff({ id: 'h1' })).toBe(true);
  await settle(); await settle();
  expect(await hostReviews.reviewsOff({ id: 'h1' })).toBe(false);
});

test('a failed read keeps the last answer', async () => {
  use(fakeDb(HOSTS()));
  await hostReviews.reviewsOffHosts();
  clock.mockReturnValue(1_061_000);
  use(failing('fetch failed'));
  await hostReviews.reviewsOffHosts();
  await settle();
  expect(await hostReviews.reviewsOff({ id: 'h1' })).toBe(true);
});

test('before v3.282: nobody is off, turning off is refused, turning on is a no-op', async () => {
  use(failing('column profiles.reviews_enabled does not exist'));
  expect((await hostReviews.reviewsOffHosts()).ids.size).toBe(0);
  expect(console.error).not.toHaveBeenCalled();
  expect(await hostReviews.setReviewsEnabled('h1', false)).toEqual({ ok: false });
  expect(await hostReviews.setReviewsEnabled('h1', true)).toEqual({ ok: true, reviews_enabled: true });
});

test('a change shows at once, both ways, and a read already on its way cannot undo it', async () => {
  const db = fakeDb(HOSTS());
  use(db);
  await hostReviews.reviewsOffHosts();
  clock.mockReturnValue(1_061_000);
  const slow = hostReviews.reviewsOffHosts(); // starts a refresh with the old rows
  expect(await hostReviews.setReviewsEnabled('h2', false)).toEqual({ ok: true, reviews_enabled: false });
  await slow; await settle();
  expect(await hostReviews.reviewsOff({ username: 'ravi' })).toBe(true);
  await hostReviews.setReviewsEnabled('h2', true);
  expect(await hostReviews.reviewsOff({ id: 'h2' })).toBe(false);
  expect(db.tables.profiles[1].reviews_enabled).toBe(true);
});

test('any other database error on save is thrown', async () => {
  use(failing('permission denied'));
  await expect(hostReviews.setReviewsEnabled('h1', false)).rejects.toMatchObject({ message: 'permission denied' });
});
