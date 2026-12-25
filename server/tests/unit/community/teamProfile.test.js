'use strict';
// GET /community/team/:slug: a team member's month in the community. Team only, public posts only.
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../../../utils/sitemapCache', () => ({ bustSitemapCache: jest.fn() }));
jest.mock('../../../config/supabase', () => {
  const db = { handlers: {}, calls: [] };
  db.on = (table, fn) => { db.handlers[table] = fn; };
  const chain = (table) => {
    const ops = [];
    const resolve = () => Promise.resolve((db.handlers[table] || (() => ({ data: [], error: null })))(ops));
    const c = { then: (ok, bad) => resolve().then(ok, bad), single: () => resolve(), maybeSingle: () => resolve() };
    for (const m of ['select', 'eq', 'neq', 'in', 'or', 'is', 'gt', 'gte', 'lt', 'order', 'limit', 'range']) {
      c[m] = (...args) => { ops.push([m, ...args]); return c; };
    }
    db.calls.push({ table, ops });
    return c;
  };
  return { supabaseAdmin: { from: jest.fn(chain), __db: db } };
});

const { supabaseAdmin } = require('../../../config/supabase');
const ctrl = require('../../../controllers/communityController');
const { buildDays, monthStart } = require('../../../services/community/teamProfile');

const db = supabaseAdmin.__db;
const TITHI = 'aaaaaaaa-0000-4000-8000-000000000001';
const has = (ops, m) => ops.some((o) => o[0] === m);
const post = (id, created_at, over = {}) => ({
  id, slug: `s-${id}`, kind: 'post', title: `Title ${id}`, body: `Body ${id}`, status: 'visible', audience: 'public', admin_note: null, created_at, ...over,
});
const comment = (id, post_id, created_at, body = `Reply ${id}`) => ({ id, post_id, body, created_at });

function call(params, query = {}) {
  return new Promise((resolve) => {
    const res = { headers: {}, statusCode: 200 };
    res.status = (c) => { res.statusCode = c; return res; };
    res.set = (k, v) => { res.headers[k] = v; return res; };
    res.vary = () => res;
    res.json = (body) => resolve({ status: res.statusCode, body, headers: res.headers });
    ctrl.teamMonth({ user: null, params, query }, res);
  });
}

function setup({ posts = [], comments = [], parents = [] } = {}) {
  db.on('community_posts', (ops) => {
    if (has(ops, 'in')) return { data: parents, error: null };
    if (has(ops, 'range')) return { data: posts, error: null };
    if (has(ops, 'limit')) return { data: posts.slice(0, 1), error: null };
    return { count: 475, error: null };
  });
  db.on('community_comments', (ops) => {
    if (has(ops, 'range')) return { data: comments, error: null };
    if (has(ops, 'limit')) return { data: comments.slice(0, 1), error: null };
    return { count: 139, error: null };
  });
}

beforeEach(() => { db.calls.length = 0; db.handlers = {}; process.env.COMMUNITY_TITHI_USER_ID = TITHI; });
afterEach(() => { delete process.env.COMMUNITY_TITHI_USER_ID; });

test('a month: posts and replies counted on their India-time day, each linked', async () => {
  setup({
    posts: [post('a', '2026-12-23T19:00:00Z'), post('b', '2026-12-23T05:00:00Z', { kind: 'thread' })], // a is 24 Dec, 00:30 in India
    comments: [comment('c', 'p1', '2026-12-23T06:00:00Z', 'You are invited!')],
    parents: [post('p1', '2026-12-20T00:00:00Z')],
  });
  const { status, body, headers } = await call({ slug: 'tithi' }, { month: '2026-12' });
  expect(status).toBe(200);
  expect(headers['Cache-Control']).toMatch(/^public/);
  expect(body).toEqual({
    month: '2026-12', total: { posts: 475, replies: 139 },
    days: [
      { day: 23, posts: 1, replies: 1, items: [
        { kind: 'post', text: 'Title b', url: '/community/t/s-b' },
        { kind: 'reply', text: 'You are invited!', url: '/community/p/s-p1' }] },
      { day: 24, posts: 1, replies: 0, items: [{ kind: 'post', text: 'Title a', url: '/community/p/s-a' }] },
    ],
  });
});

test('only rows of that person and that India-time month are asked for', async () => {
  setup();
  await call({ slug: 'tithi' }, { month: '2026-12' });
  const { ops } = db.calls.find((c) => c.table === 'community_posts' && has(c.ops, 'range'));
  expect(ops).toEqual(expect.arrayContaining([
    ['eq', 'author_id', TITHI], ['eq', 'status', 'visible'],
    ['gte', 'created_at', '2026-11-30T18:30:00.000Z'], ['lt', 'created_at', '2026-12-31T18:30:00.000Z']]));
  expect(monthStart('2026-12', 1)).toBe(monthStart('2027-01'));
});

test('members-only posts, demo posts, and replies under them never show or count', () => {
  const at = '2026-12-10T10:00:00Z';
  const days = buildDays(
    [post('gated', at, { audience: 'members' }), post('demo', at, { admin_note: 'demo-seed' })],
    [comment('1', 'gated', at, 'SECRET'), comment('2', 'demo', at), comment('3', 'gone', at), comment('4', 'hid', at)],
    new Map([['gated', post('gated', at, { audience: 'members' })], ['demo', post('demo', at, { admin_note: 'demo-seed' })], ['hid', post('hid', at, { status: 'hidden' })]]),
  );
  expect(days).toEqual([]);
});

test('the same words show once, four lines at most, and the count stays true', () => {
  const at = '2026-12-23T10:00:00Z';
  const same = ['1', '2', '3'].map((i) => post(i, at, { title: 'The December updates are live' }));
  const [d] = buildDays([...same, ...['4', '5', '6', '7'].map((i) => post(i, at))], [], new Map());
  expect(d.posts).toBe(7);
  expect(d.items.map((i) => i.text)).toEqual(['The December updates are live', 'Title 4', 'Title 5', 'Title 6']);
});

test('a title that is only the cut-off start of the text gives way to the text', () => {
  const [d] = buildDays([post('x', '2026-12-24T10:00:00Z', { title: 'Hosts can now pick a style for their', body: 'Hosts can now pick a style for their member passes.' })], [], new Map());
  expect(d.items[0].text).toBe('Hosts can now pick a style for their member passes.');
});

test('a long line is cut at a word, without a stray full stop', () => {
  const body = "Good question, I want to get this exactly right, so I'm pulling in the team to confirm. Hang tight for me.";
  const [d] = buildDays([post('x', '2026-12-24T10:00:00Z', { title: null, body })], [], new Map());
  expect(d.items[0].text).toBe("Good question, I want to get this exactly right, so I'm pulling in the team to confirm…");
});

test('no month given: the last month they were seen in', async () => {
  setup({ posts: [post('old', '2026-11-05T10:00:00Z')] });
  expect((await call({ slug: 'tithi' })).body.month).toBe('2026-11');
});

test('hosts, guests and made-up names have no such page; a bad month is refused', async () => {
  setup();
  for (const slug of ['asha', 'constructor', '__proto__', '']) expect((await call({ slug })).status).toBe(404);
  expect(db.calls).toHaveLength(0);
  for (const month of ['2026-13', '2026-1', "2026-12'"]) expect((await call({ slug: 'tithi' }, { month })).status).toBe(400);
  delete process.env.COMMUNITY_TITHI_USER_ID;
  expect((await call({ slug: 'tithi' })).status).toBe(404);
});
