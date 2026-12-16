/**
 * tests/integration/searchAdmin.int.test.js — the search console API.
 * Real routes, permissions and ranking; a small in-memory stand-in for the database.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));
jest.mock('../../services/auditService', () => ({ audit: jest.fn() }));
let mockPerms = ['*'];
jest.mock('../../middleware/adminMiddleware', () => {
  const { hasPermission } = require('../../lib/adminPermissions');
  const gate = (perm) => (req, res, next) => {
    if (!hasPermission(mockPerms, perm)) return res.status(403).json({ message: 'Forbidden' });
    req.admin = { id: 'adm', email: 'ops@example.com', role: 'operations' };
    return next();
  };
  return { requireAdmin: gate, requireSuperAdmin: gate('*') };
});

const request = require('supertest');
const express = require('express');
const { supabaseAdmin } = require('../../config/supabase');
const { audit } = require('../../services/auditService');
const { roleGrants } = require('../../lib/adminPermissions');
const cache = require('../../services/responseCache');

const app = express();
app.use(express.json());
app.use('/admin', require('../../routes/adminRoutes'));
app.use('/explore', require('../../routes/exploreRoutes'));

const id = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const HOST = id(9);
const service = (n, title, eff, host = {}) => ({
  id: id(n), host_id: HOST, slug: `s${n}`, title, is_active: true, price: 100,
  profiles: { name: 'Asha', username: 'asha', role: 'host', is_verified: true, is_banned: false, location: 'Pune', ...host },
  service_scores: {
    quality_score: eff * 2, effective_score: eff, computed_at: '2026-12-16T00:00:00Z',
    score_components: { B: { recent: 10 }, C: { cancel: 8 }, penalties: { inactive: true } },
  },
});

let db;
let insertError;
beforeEach(() => {
  mockPerms = ['*'];
  insertError = null;
  cache.clear();
  audit.mockClear();
  db = {
    services: [service(1, 'Resume review', 40), service(2, 'Mock interview', 30), service(3, 'Resume template help', 20, { is_verified: false })],
    profiles: [{ id: HOST, name: 'Asha' }],
    search_hidden: [], search_pins: [], admin_audit_logs: [],
    badges: [{ id: 'team-badge', slug: 'team-member-of-meeticulous' }], vendor_badges: [], categories: [], service_categories: [],
  };
  supabaseAdmin.from.mockImplementation((table) => {
    let rows = db[table];
    let error = null;
    let one = false;
    const q = {
      select: () => q, order: () => q, limit: () => q, not: () => q, like: () => q,
      gt: (c, v) => { rows = rows.filter((r) => r[c] > v); return q; },
      in: (c, v) => { rows = rows.filter((r) => v.includes(r[c])); return q; },
      is: (c, v) => { rows = rows.filter((r) => (r[c] ?? null) === v); return q; },
      eq: (c, v) => {
        const [a, b] = c.split('.');
        rows = rows.filter((r) => (b ? r[a]?.[b] : r[a]) === v);
        if (q.deleting) db[table] = db[table].filter((r) => !rows.includes(r));
        return q;
      },
      insert: (r) => {
        error = insertError;
        const made = { id: id(db[table].length + 5), ...r };
        if (!error) db[table].push(made);
        rows = [made];
        return q;
      },
      delete: () => { q.deleting = true; return q; },
      single: () => { one = true; return q; },
      maybeSingle: () => { one = true; return q; },
      then: (ok, no) => Promise.resolve({ data: error ? null : one ? rows[0] || null : rows, error }).then(ok, no),
    };
    return q;
  });
});

const guestSees = async (qs = '') => (await request(app).get(`/explore?log=0${qs}`)).body.services.map((s) => s.title);

test('listings: score, place and why a listing cannot be found', async () => {
  const { body } = await request(app).get('/admin/search/listings');
  expect(body.listings.map((l) => [l.title, l.place, l.state, l.blocked])).toEqual([
    ['Resume review', 1, 'live', null],
    ['Mock interview', 2, 'live', null],
    ['Resume template help', null, 'blocked', 'Host is not verified'],
  ]);
});

test('hide takes a listing out of search at once, is audited, and can be undone', async () => {
  expect(await guestSees()).toContain('Resume review'); // catalogue now cached
  const made = await request(app).post('/admin/search/hidden').send({ item_type: 'service', item_id: id(1), reason: 'Team test item' });
  expect(made.status).toBe(201);
  expect(await guestSees()).toEqual(['Mock interview']);
  expect(audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'search.hide', resource_id: id(1) }));
  const list = await request(app).get('/admin/search/hidden');
  expect(list.body.hidden[0]).toMatchObject({ name: 'Resume review', reason: 'Team test item', created_by_email: 'ops@example.com' });

  expect((await request(app).delete(`/admin/search/hidden/${made.body.hidden.id}`)).status).toBe(200);
  expect(await guestSees()).toContain('Resume review');
  expect(audit).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ action: 'search.unhide' }));
});

test('hiding a host marks each of their listings hidden', async () => {
  await request(app).post('/admin/search/hidden').send({ item_type: 'host', item_id: HOST, reason: 'Duplicate account' });
  expect(await guestSees()).toEqual([]);
  const { body } = await request(app).get('/admin/search/listings');
  expect(body.listings.every((l) => l.state === 'hidden')).toBe(true);
});

test.each([
  [{ item_type: 'course', item_id: id(1), reason: 'why' }, 400],
  [{ item_type: 'service', item_id: 'nope', reason: 'why' }, 400],
  [{ item_type: 'service', item_id: id(1), reason: ' ' }, 400],
  [{ item_type: 'service', item_id: id(8), reason: 'why' }, 404],
])('hide refuses %j', async (body, status) => {
  expect((await request(app).post('/admin/search/hidden').send(body)).status).toBe(status);
  expect(db.search_hidden).toEqual([]);
});

test('pin: stored by topic, shown to guests, then removed', async () => {
  const made = await request(app).post('/admin/search/pins').send({ service_id: id(2), query: 'Best Resume in Pune', position: 1, days: 7 });
  expect(made.status).toBe(201);
  expect(made.body.pin.query).toBe('resume');
  expect(Date.parse(made.body.pin.ends_at) - Date.parse(made.body.pin.starts_at)).toBe(7 * 864e5);
  expect(await guestSees('&q=resume')).toEqual(['Mock interview', 'Resume review']);
  const cards = (await request(app).get('/explore?log=0&q=resume')).body.services;
  expect(cards.map((c) => Boolean(c.teamPick))).toEqual([true, false]); // guests are told
  const tried = await request(app).get('/admin/search/try?q=resume');
  expect(tried.body.results.map((r) => [r.title, r.pinned])).toEqual([['Mock interview', true], ['Resume review', false]]);

  await request(app).delete(`/admin/search/pins/${made.body.pin.id}`);
  expect(await guestSees('&q=resume')).toEqual(['Resume review']);
});

test('try a search reads words as filters exactly as guests get them', async () => {
  for (const q of ['free resume', 'resume under 1000', 'mock interview']) {
    const tried = await request(app).get(`/admin/search/try?q=${encodeURIComponent(q)}`);
    expect([q, tried.body.results.map((r) => r.title)]).toEqual([q, await guestSees(`&q=${encodeURIComponent(q)}`)]);
  }
});

test.each([
  [{ position: 4 }, 400], [{ days: 0 }, 400], [{ days: 400 }, 400], [{ query: 'Pune' }, 400],
  [{ service_id: 'x' }, 400], [{ service_id: id(3) }, 409], // unverified host: guests cannot find it
])('pin refuses %j', async (over, status) => {
  const res = await request(app).post('/admin/search/pins').send({ service_id: id(1), query: 'resume', position: 1, days: 30, ...over });
  expect(res.status).toBe(status);
  expect(db.search_pins).toEqual([]);
});

describe('our own listings cannot be team picks', () => {
  const pin = () => request(app).post('/admin/search/pins').send({ service_id: id(1), query: 'resume', position: 1 });
  const holds = (over = {}) => ({ vendor_id: HOST, badge_id: 'team-badge', revoked_at: null, ...over });

  test('refused for a host with the team badge, allowed once it is revoked', async () => {
    db.vendor_badges = [holds()];
    const res = await pin();
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/our own team/);
    expect((await request(app).get('/admin/search/listings')).body.listings[0].team).toBe(true);
    db.vendor_badges = [holds({ revoked_at: '2026-12-01' })];
    expect((await pin()).status).toBe(201);
  });

  test('a pin made before the host joined the team stops working', async () => {
    db.services.push({ ...service(4, 'Resume help', 1), host_id: id(7) });
    await request(app).post('/admin/search/pins').send({ service_id: id(4), query: 'resume', position: 1 });
    expect((await guestSees('&q=resume'))[0]).toBe('Resume help');
    db.vendor_badges = [holds({ vendor_id: id(7) })];
    cache.clear();
    expect((await guestSees('&q=resume'))[0]).toBe('Resume review');
  });

  test('refused when the badge is missing, so we cannot tell', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    db.badges = [];
    expect((await pin()).status).toBe(500);
    expect(db.search_pins).toEqual([]);
    quiet.mockRestore();
  });
});

test('a taken place and a repeated listing get their own message', async () => {
  const send = () => request(app).post('/admin/search/pins').send({ service_id: id(1), query: '', position: 2 });
  insertError = { code: '23P01', message: 'conflicting key value violates exclusion constraint "search_pins_one_per_place"' };
  expect((await send()).body.message).toBe('Place 2 is already taken for that search');
  insertError = { code: '23P01', message: 'conflicting key value violates exclusion constraint "search_pins_one_per_service"' };
  expect((await send()).body.message).toBe('This listing is already pinned for that search');
});

test('one listing: points by group, with the penalty that applied', async () => {
  const { body } = await request(app).get(`/admin/search/listings/${id(1)}`);
  expect(body.score).toMatchObject({ quality: 80, effective: 40, penalties: [{ label: 'Host inactive for 45 days', factor: 0.6 }] });
  expect(body.score.groups.find((g) => g.label === 'Bookings').points).toBe(10);
  expect(body.score.groups.reduce((n, g) => n + g.max, 0)).toBe(100);
  expect((await request(app).get(`/admin/search/listings/${id(8)}`)).status).toBe(404);
});

test('permissions: operations can manage, support cannot look, view-only cannot change', async () => {
  mockPerms = roleGrants('operations');
  expect((await request(app).get('/admin/search/listings')).status).toBe(200);
  mockPerms = roleGrants('support');
  expect((await request(app).get('/admin/search/listings')).status).toBe(403);
  mockPerms = ['search.view'];
  expect((await request(app).get('/admin/search/pins')).status).toBe(200);
  for (const [verb, path] of [['post', 'hidden'], ['post', 'pins'], ['delete', `hidden/${id(1)}`], ['delete', `pins/${id(1)}`]]) {
    expect((await request(app)[verb](`/admin/search/${path}`).send({})).status).toBe(403);
  }
});

test('try a search shows either ranking, and each place in the other one', async () => {
  db.services[1].title = 'Payment test resume';
  db.services[1].service_scores.effective_score = 90;
  const old = (await request(app).get('/admin/search/try?q=resume+review')).body;
  expect(old).toMatchObject({ ranker: 'old', live: 'old' });
  const next = (await request(app).get('/admin/search/try?q=resume+review&ranker=new')).body;
  expect(next.ranker).toBe('new');
  expect(next.results[0]).toMatchObject({ title: 'Resume review', place: 1, otherPlace: 1 });
  expect(next.results[0].total).toBeCloseTo(next.results[0].matchStrength * (75 + next.results[0].score));
});

test('one listing: the trust points of the new ranking add up', async () => {
  const { body } = await request(app).get(`/admin/search/listings/${id(1)}`);
  expect(body.trust).toMatchObject({ max: 25, live: false });
  expect(body.trust.items.reduce((n, i) => n + i.points, 0)).toBeCloseTo(body.trust.points, 1);
  expect((await request(app).get(`/admin/search/listings/${id(3)}`)).body.trust).toBeNull(); // not in search
});
