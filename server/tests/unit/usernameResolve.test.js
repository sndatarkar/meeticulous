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
