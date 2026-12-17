// The SEO lists read every page of the latest check (3.4 MB). On 2026-12-17 that reply was
// cut off partway three times and the lists showed up empty. They now load in batches.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/seo/gscData', () => ({ loadGscMap: async () => new Map(), loadQueryMap: async () => new Map() }));
jest.mock('../../services/seo/robotsAudit', () => ({ getMap: async () => ({}) }));
const { supabaseAdmin } = require('../../config/supabase');

const pageRow = (i) => ({ id: `p${String(i).padStart(3, '0')}`, crawl_id: 'c1', url: `https://meeticulous.com/x/products/${i}`, page_type: 'product', http_status: 200, indexable: true, title: `T${i}`, raw_signals: {} });
// What supabase-js returns for a 200 reply whose JSON stops halfway: the raw text as the message.
const cutOff = { data: null, error: { message: `[{"id":"p000","crawl_id":"c1"${'x'.repeat(5000)}` } };
let svc; let reads; let reply;

beforeEach(() => {
  jest.resetModules();
  jest.doMock('../../config/supabase', () => ({ supabaseAdmin }));
  svc = require('../../services/seo/seoAuditService');
  reads = [];
  reply = () => null;
  const all = Array.from({ length: 120 }, (_, i) => pageRow(i));
  supabaseAdmin.from.mockImplementation((table) => {
    const q = {}; let range = null; let byCrawl = false;
    for (const m of ['select', 'order', 'limit']) q[m] = () => q;
    q.eq = (col) => { if (col === 'crawl_id') byCrawl = true; return q; };
    q.range = (a, b) => { range = [a, b]; return q; };
    q.then = (ok, no) => {
      let out = { data: [], error: null };
      if (table === 'seo_crawls') out = { data: [{ id: 'c1', status: 'done' }], error: null };
      if (table === 'seo_crawl_pages' && byCrawl) {
        reads.push(range);
        out = reply(range, reads.length) || { data: all.slice(range[0], range[1] + 1), count: all.length, error: null };
      }
      return Promise.resolve(out).then(ok, no);
    };
    return q;
  });
});

test('loads every page in small batches, none missing or twice', async () => {
  const r = await svc.pageList({ type: 'product,product_list', pageSize: 200 });
  expect(r.total).toBe(120);
  expect(new Set(r.pages.map((p) => p.id)).size).toBe(120);
  expect(Math.max(...reads.map(([a, b]) => b - a + 1))).toBeLessThanOrEqual(50);
});

test('a batch that is cut off is asked for again', async () => {
  let failed = false;
  reply = ([a]) => { if (a === 50 && !failed) { failed = true; return cutOff; } return null; };
  expect((await svc.pageList({ type: 'product' })).total).toBe(120);
});

test('gives up after three tries with a short error, and the next visit starts fresh', async () => {
  reply = ([a]) => (a === 50 ? cutOff : null);
  const err = await svc.pageList({ type: 'product' }).catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err.message.length).toBeLessThan(300);
  expect(reads.filter(([a]) => a === 50)).toHaveLength(3);
  reply = () => null;
  expect((await svc.pageList({ type: 'product' })).total).toBe(120);
});

test('a real database error is not retried', async () => {
  reply = () => ({ data: null, error: { message: 'permission denied', code: '42501' } });
  await expect(svc.pageList({ type: 'product' })).rejects.toMatchObject({ code: '42501' });
  expect(reads).toHaveLength(1);
});

test('sorting or switching lists reuses the loaded check', async () => {
  await svc.pageList({ type: 'product' });
  const n = reads.length;
  await svc.pageList({ type: 'product', sort: 'geo', dir: 'desc' });
  expect(reads).toHaveLength(n);
});

test('a huge error is cut short in the server log', () => {
  const { safeError } = require('../../utils/httpError');
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  safeError(res, { message: 'x'.repeat(1_000_000) });
  expect(spy.mock.calls[0].join(' ').length).toBeLessThan(2100);
  spy.mockRestore();
});
