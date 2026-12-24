/**
 * usernameService.resolve is public (profile URLs, edge redirect). The slug must
 * match one name exactly: a pattern character may never act as a wildcard.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { resolve } = require('../../services/usernameService');

// PostgREST ilike: % and * match anything, _ one character, \ escapes the next one.
const ilike = (value, pattern) => {
  const re = pattern.replace(/\\?[\s\S]/g, (t) => {
    if (t.length === 2) return t[1].replace(/\W/, '\\$&');
    if (t === '%' || t === '*') return '.*';
    if (t === '_') return '.';
    return t.replace(/\W/, '\\$&');
  });
  return new RegExp(`^${re}$`, 'i').test(value);
};

// Small in-memory stand-in for the two tables; maybeSingle needs exactly one match.
const db = (tables) => supabaseAdmin.from.mockImplementation((table) => {
  let rows = tables[table] || [];
  const q = {
    select: () => q,
    eq: (col, v) => { rows = rows.filter((r) => r[col] === v); return q; },
    ilike: (col, p) => { rows = rows.filter((r) => ilike(r[col], p)); return q; },
    maybeSingle: async () => (rows.length === 1 ? { data: rows[0], error: null } : { data: null, error: null }),
  };
  return q;
});

const HISTORY = [{ user_id: 'u1', username: 'priya-sharma', is_current: true }];
const PROFILES = [{ id: 'u2', username: 'old_name' }];

beforeEach(() => db({ username_history: HISTORY, profiles: PROFILES }));

test.each(['priya%', 'priya*', 'priya_sharma', '%', '*', 'old%', 'old*', 'ol__name', 'priya\\-sharma'])(
  'pattern %s finds nobody', async (slug) => {
    expect(await resolve(slug)).toBeNull();
  },
);

test('an exact name resolves in any letter case', async () => {
  expect(await resolve('Priya-Sharma')).toEqual({ userId: 'u1', currentUsername: 'priya-sharma', isCurrent: true });
});

test('an older name with an underscore still resolves', async () => {
  expect(await resolve('old_name')).toEqual({ userId: 'u2', currentUsername: 'old_name', isCurrent: true });
});

describe('a lookup that fails is not a missing name', () => {
  const express = require('express');
  const request = require('supertest');
  const hostPage = require('../../services/hostPage');
  const app = express().get('/r/:slug', require('../../controllers/usernameController').resolveUsername);
  const HISTORY2 = [...HISTORY, { user_id: 'u1', username: 'priya-old', is_current: false }];
  // The nth query on `table` answers with an error.
  const failOn = (table, nth) => {
    db({ username_history: HISTORY2, profiles: PROFILES });
    const from = supabaseAdmin.from.getMockImplementation();
    let seen = 0;
    supabaseAdmin.from.mockImplementation((t) => {
      const q = from(t);
      if (t === table && (seen += 1) === nth) q.maybeSingle = async () => ({ data: null, error: { message: 'timeout' } });
      return q;
    });
  };
  beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); hostPage.clear(); });

  test.each([
    ['history', 'username_history', 1, 'priya-sharma'],
    ['profile', 'profiles', 1, 'old_name'],
    ['current name of an old one', 'username_history', 2, 'priya-old'],
  ])('%s lookup fails: 500, and nothing for the CDN to keep', async (_n, table, nth, slug) => {
    failOn(table, nth);
    const r = await request(app).get(`/r/${slug}`);
    expect(r.status).toBe(500);
    expect(r.headers['cdn-cache-control']).toBeUndefined();
  });

  test('a name nobody has is still 404', async () => {
    expect((await request(app).get('/r/nobody')).status).toBe(404);
  });

  test('a host page read is not remembered as "not found" when the old-name lookup fails', async () => {
    failOn('username_history', 1);
    const { getHostProfile } = require('../../controllers/hostController');
    const from = supabaseAdmin.from.getMockImplementation();
    supabaseAdmin.from.mockImplementation((t) => { const q = from(t); q.single = q.maybeSingle; return q; });
    const host = express().get('/h/:username', getHostProfile);
    expect((await request(host).get('/h/priya-old')).status).toBe(500);
    expect((await request(host).get('/h/priya-old')).body).toEqual({ redirect: true, username: 'priya-sharma' });
  });
});
