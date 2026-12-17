/** POST /api/explore/view and GET /api/admin/search/report (v3.264). */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), rpc: jest.fn() }, supabase: {} }));
let mockPerms = ['search.view'];
jest.mock('../../middleware/adminMiddleware', () => {
  const { hasPermission } = require('../../lib/adminPermissions');
  const gate = (perm) => (req, res, next) => (hasPermission(mockPerms, perm) ? next() : res.status(403).json({}));
  return { requireAdmin: gate, requireSuperAdmin: gate('*') };
});

const request = require('supertest');
const express = require('express');
const { supabaseAdmin } = require('../../config/supabase');

const app = express();
app.use(express.json());
app.use('/admin', require('../../routes/adminRoutes'));
app.use('/explore', require('../../routes/exploreRoutes'));

const VIEW = { id: '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90', type: 'services', match: 'none', query: 'doctor', total: 0, seen: [], clicked: [] };
const send = (body, ua = 'Mozilla/5.0 Chrome/130') => request(app).post('/explore/view').set('User-Agent', ua).send(body);
beforeEach(() => { mockPerms = ['search.view']; supabaseAdmin.rpc.mockReset().mockResolvedValue({ data: null, error: null }); supabaseAdmin.from.mockReset(); });

test('a guest view is stored, and answers 204', async () => {
  expect((await send(VIEW)).status).toBe(204);
  expect(supabaseAdmin.rpc).toHaveBeenCalledWith('log_search_view', { v: expect.objectContaining({ query: 'doctor', match: 'none' }) });
  expect(JSON.stringify(supabaseAdmin.rpc.mock.calls)).not.toMatch(/ip|user_agent|Mozilla/i);
});

test('bots and rubbish get the same 204, and nothing is stored', async () => {
  expect((await send(VIEW, 'Googlebot')).status).toBe(204);
  expect((await send({ hello: 1 })).status).toBe(204);
  expect(supabaseAdmin.rpc).not.toHaveBeenCalled();
});

test('a database failure never reaches the guest', async () => {
  const quiet = jest.spyOn(console, 'warn').mockImplementation(() => {});
  supabaseAdmin.rpc.mockRejectedValue(new Error('down'));
  expect((await send(VIEW)).status).toBe(204);
  quiet.mockRestore();
});

test('the report names listings and drops IDs that match none', async () => {
  const real = '00000000-0000-4000-8000-000000000001';
  supabaseAdmin.rpc.mockResolvedValue({ data: { totals: { views: 2 }, before: null, days: [], queries: [], items: [
    { type: 'services', id: real, seen: 5, clicks: 1, rank: 2 }, { type: 'services', id: 'made-up', seen: 99, clicks: 99, rank: 1 },
    { type: 'hosts', id: 'asha', seen: 3, clicks: 0, rank: 1 },
  ] }, error: null });
  supabaseAdmin.from.mockImplementation((t) => ({ select: () => ({ in: async () => ({ data: t === 'services' ? [{ id: real, title: 'Yoga' }] : [{ username: 'asha', name: 'Asha' }] }) }) }));
  const { body } = await request(app).get('/admin/search/report?days=999');
  expect(supabaseAdmin.rpc).toHaveBeenCalledWith('search_report', { p_days: 30 });
  expect(body).toMatchObject({ ready: true, period: 30, days: [] });
  expect(body.items.map((i) => i.name)).toEqual(['Yoga', 'Asha']);
});

test('before the migration the console is told, not broken', async () => {
  supabaseAdmin.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
  expect((await request(app).get('/admin/search/report')).body).toEqual({ period: 30, ready: false });
});

test('needs the search permission', async () => {
  mockPerms = [];
  expect((await request(app).get('/admin/search/report')).status).toBe(403);
});
