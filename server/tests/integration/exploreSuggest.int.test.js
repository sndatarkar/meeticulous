/**
 * tests/integration/exploreSuggest.int.test.js
 *
 * GET /api/explore/suggest?q= — suggestions while typing. It must never log a
 * search, never error into the guest's face, and have its own rate limit, because
 * typing would use up the 30 a minute allowed for real searches.
 */
jest.mock('../../config/supabase', () => require('./helpers').makeSbMock());

const request = require('supertest');
const express = require('express');
const { supabaseAdmin } = require('../../config/supabase');
const exploreRoutes = require('../../routes/exploreRoutes');
const { suggestLimiter, searchLimiter } = require('../../middleware/security');

const app = express();
app.use('/api/explore', exploreRoutes);

const chain = (resolved) => {
  const o = {};
  for (const m of ['select', 'eq', 'not', 'limit', 'gt']) o[m] = jest.fn().mockReturnValue(o);
  o.then = (res, rej) => Promise.resolve(resolved).then(res, rej);
  return o;
};
const services = [{
  id: 's1', slug: 'morning', title: 'Morning yoga', price: 500, currency: 'INR',
  profiles: { name: 'Asha Rao', username: 'asha', location: 'Nagpur', primary_category: 'yoga-teacher', is_indexable: true },
}];
const mockDb = (svcRes) => supabaseAdmin.from.mockImplementation((table) => chain(
  table === 'services' ? svcRes
    : { data: table === 'categories' ? [{ slug: 'yoga-teacher', label: 'Yoga teacher' }] : [], error: null }));

beforeEach(() => { supabaseAdmin.from.mockReset(); require('../../services/responseCache').clear(); });

test('returns a host and their service, and never logs a search', async () => {
  mockDb({ data: services, error: null });
  const res = await request(app).get('/api/explore/suggest?q=yoga');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ suggestions: [
    { type: 'host', title: 'Asha Rao', subtitle: 'Yoga teacher, Nagpur', url: '/asha' },
    { type: 'service', title: 'Morning yoga', subtitle: 'Service by Asha Rao', url: '/asha/morning' },
  ] });
  expect(supabaseAdmin.from).not.toHaveBeenCalledWith('search_events');
});

test.each(['', '?q=', '?q=y', '?q=%20y%20'])('"%s" is under 2 characters → empty list, no DB query', async (qs) => {
  const res = await request(app).get(`/api/explore/suggest${qs}`);
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ suggestions: [] });
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});

test('a catalogue failure returns 200 with an empty list, and is not cached', async () => {
  const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
  mockDb({ data: null, error: { message: 'down' } });
  const res = await request(app).get('/api/explore/suggest?q=yoga');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ suggestions: [] });
  expect(res.headers['cache-control'] || '').not.toMatch(/public/);
  quiet.mockRestore();
});

test('the route is guarded by its own limiter, not the search one', () => {
  const layer = exploreRoutes.stack.find((l) => l.route && l.route.path === '/suggest' && l.route.methods.get);
  const handles = layer.route.stack.map((x) => x.handle);
  expect(handles).toContain(suggestLimiter);
  expect(handles).not.toContain(searchLimiter);
});
