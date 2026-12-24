'use strict';
// services/hostPage.js: who is closed, for how long we remember it, and what happens when we can't ask.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));

const fakeDb = require('../helpers/fakeDb');
const { supabaseAdmin } = require('../../config/supabase');

const HOSTS = () => ({ profiles: [
  { id: 'h1', username: 'asha', page_closed: true },
  { id: 'h2', username: 'ravi', page_closed: false },
] });
const MISSING = { message: 'column profiles.page_closed does not exist', code: '42703' };
const failing = (error) => {
  const q = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok) => ok({ data: null, error }) : () => q) });
  return () => q;
};

let hostPage;
let clock;
beforeEach(() => {
  jest.resetModules();
  jest.doMock('../../config/supabase', () => ({ supabaseAdmin }));
  clock = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  jest.spyOn(console, 'error').mockImplementation(() => {});
  hostPage = require('../../services/hostPage');
});
const use = (db) => { supabaseAdmin.from.mockReset(); supabaseAdmin.from.mockImplementation(db.from || db); };

test('finds a closed host by id and by username in any letter case', async () => {
  use(fakeDb(HOSTS()));
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(true);
  expect(await hostPage.isHostPageClosed({ username: 'Asha' })).toBe(true);
  expect(await hostPage.isHostPageClosed({ id: 'h2' })).toBe(false);
  expect(await hostPage.isHostPageClosed({ username: undefined })).toBe(false);
});

const settle = () => new Promise((r) => setImmediate(r));
const never = () => new Proxy({}, { get: (_t, k) => (k === 'then' ? () => {} : () => never()) });

test('one read serves everybody for 60 seconds, also when many ask at once', async () => {
  use(fakeDb(HOSTS()));
  await Promise.all([hostPage.closedHosts(), hostPage.closedHosts()]);
  clock.mockReturnValue(1_059_000);
  await hostPage.closedHosts();
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
});

test('after 60 seconds the old answer is given at once and one read refreshes it behind', async () => {
  use(fakeDb(HOSTS()));
  await hostPage.closedHosts();
  clock.mockReturnValue(1_061_000);
  use(fakeDb({ profiles: [{ id: 'h2', username: 'ravi', page_closed: true }] }));
  expect([await hostPage.isHostPageClosed({ id: 'h1' }), await hostPage.isHostPageClosed({ id: 'h2' })]).toEqual([true, false]);
  await settle();
  expect([await hostPage.isHostPageClosed({ id: 'h1' }), await hostPage.isHostPageClosed({ id: 'h2' })]).toEqual([false, true]);
  expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
});

test('a database that never answers holds nobody once there is an answer', async () => {
  use(fakeDb(HOSTS()));
  await hostPage.closedHosts();
  clock.mockReturnValue(1_061_000);
  use(never);
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(true);
});

describe('with a slow first read', () => {
  afterEach(() => jest.useRealTimers());

  test('nobody counts as closed after 2 seconds, later visitors do not wait, and a late answer still counts', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    let answer;
    use(() => { const q = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok) => { answer = ok; } : () => q) }); return q; });
    const first = hostPage.isHostPageClosed({ id: 'h1' });
    await jest.advanceTimersByTimeAsync(2_000);
    expect(await first).toBe(false);
    expect(console.error).toHaveBeenCalled();
    expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(false); // no timer moved: it did not wait
    expect(supabaseAdmin.from).toHaveBeenCalledTimes(1);
    answer({ data: HOSTS().profiles.slice(0, 1), error: null });
    await settle();
    expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(true);
  });

  test('a read that hangs is given up, so a later one can run', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    use(never);
    const first = hostPage.closedHosts();
    await jest.advanceTimersByTimeAsync(30_000);
    await first;
    use(fakeDb(HOSTS()));
    jest.setSystemTime(Date.now() + 60_000);
    await hostPage.closedHosts();
    await settle();
    expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(true);
  });
});

test('clear() makes the next visitor wait for a fresh read', async () => {
  use(fakeDb(HOSTS()));
  await hostPage.closedHosts();
  use(fakeDb({ profiles: [] }));
  hostPage.clear();
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(false);
});

test('column not there yet: nobody is closed, and nothing is logged as a fault', async () => {
  use(failing(MISSING));
  expect((await hostPage.closedHosts()).ids.size).toBe(0);
  expect(console.error).not.toHaveBeenCalled();
});

test('a failed read keeps the last answer, says so, and asks again soon', async () => {
  use(fakeDb(HOSTS()));
  await hostPage.closedHosts();
  clock.mockReturnValue(1_061_000);
  use(failing({ message: 'timeout' }));
  const unhandled = jest.fn();
  process.on('unhandledRejection', unhandled);
  await hostPage.closedHosts();
  await settle();
  process.off('unhandledRejection', unhandled);
  expect(unhandled).not.toHaveBeenCalled();
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(true);
  expect(console.error).toHaveBeenCalledWith(expect.stringContaining('[hostPage]'), 'timeout');
  clock.mockReturnValue(1_067_000);
  use(fakeDb({ profiles: [] }));
  await hostPage.closedHosts();
  await settle();
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(false);
});

test('closing and reopening take effect at once, even if the next read fails', async () => {
  use(fakeDb(HOSTS()));
  expect(await hostPage.isHostPageClosed({ id: 'h2' })).toBe(false);
  expect(await hostPage.setHostPageClosed('h2', true)).toEqual({ ok: true, page_closed: true });
  use(failing({ message: 'timeout' }));
  expect(await hostPage.isHostPageClosed({ username: 'ravi' })).toBe(true);
  use(fakeDb(HOSTS()));
  await hostPage.setHostPageClosed('h1', false);
  use(failing({ message: 'timeout' }));
  expect(await hostPage.isHostPageClosed({ id: 'h1' })).toBe(false);
});

test('a read that began before a change cannot bring the old answer back', async () => {
  const db = fakeDb(HOSTS());
  let release;
  const gate = new Promise((r) => { release = r; });
  use(() => { const q = new Proxy({}, { get: (_t, k) => (k === 'then' ? (ok) => gate.then(() => ok({ data: [], error: null })) : () => q) }); return q; });
  const early = hostPage.closedHosts();
  use(db);
  await hostPage.setHostPageClosed('h2', true);
  release();
  expect((await early).ids.has('h2')).toBe(true);
  expect(await hostPage.isHostPageClosed({ id: 'h2' })).toBe(true);
});

test('saving before the migration: closing is refused clearly, "not closed" is already true', async () => {
  use(failing({ message: "Could not find the 'page_closed' column of 'profiles' in the schema cache", code: 'PGRST204' }));
  expect(await hostPage.setHostPageClosed('h1', true)).toEqual({ ok: false });
  expect(await hostPage.setHostPageClosed('h1', false)).toEqual({ ok: true, page_closed: false });
});

test('any other save error is thrown, not hidden', async () => {
  use(failing({ message: 'permission denied' }));
  await expect(hostPage.setHostPageClosed('h1', true)).rejects.toMatchObject({ message: 'permission denied' });
});

test('a change clears every cache that could still list the host', async () => {
  const responseCache = require('../../services/responseCache');
  const { sitemapCache } = require('../../utils/sitemapCache');
  const invalidate = jest.spyOn(require('../../services/karma/karmaService'), 'invalidate');
  const keys = ['hostprofile:ravi', 'service:slug:x', 'explore:v10:services', 'svcdir:yoga'];
  for (const k of keys) await responseCache.getOrSet(k, 60_000, async () => 1);
  sitemapCache.set('hosts', '<xml/>');
  use(fakeDb(HOSTS()));
  await hostPage.setHostPageClosed('h2', true);
  for (const k of keys) expect(await responseCache.peek(k)).toBeUndefined();
  expect(sitemapCache.has('hosts')).toBe(false);
  expect(invalidate).toHaveBeenCalled();
});
