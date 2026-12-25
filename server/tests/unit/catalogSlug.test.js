// resolveCatalogItem: slug → id → legacy_slugs, with the pre-v3.229 schema
// fallback (no legacy_slugs column = "not found", never an error to the page).
// loadProductSeoExtras: the reviews behind a prerendered product page's aggregateRating.
jest.mock('../../config/supabase', () => {
  const calls = [];
  const replies = [];
  const tables = {}; // name -> (query) => reply; any other table takes the next queued reply
  const make = (table) => {
    const q = { filters: [] };
    const reply = () => (tables[table] ? tables[table](q) : replies.shift() || { data: [], error: null });
    ['select', 'order', 'range'].forEach((k) => { q[k] = jest.fn(() => q); });
    q.limit = jest.fn((n) => { q.max = n; return q; });
    ['neq', 'not'].forEach((k) => { q[k] = jest.fn((c, v) => { q.filters.push([k, c, v]); return q; }); });
    q.or = jest.fn((expr) => { expr.split(',').forEach((e) => q.filters.push(['or', e.split('.')[0]])); return q; });
    q.eq = jest.fn((c, v) => { q.filters.push(['eq', c, v]); return q; });
    q.contains = jest.fn((c, v) => { q.filters.push(['contains', c, v]); return q; });
    q.maybeSingle = jest.fn(async () => reply());
    q.then = (res, rej) => Promise.resolve(reply()).then(res, rej);
    calls.push(q);
    return q;
  };
  return { supabaseAdmin: { from: jest.fn(make) }, __calls: calls, __replies: replies, __tables: tables };
});

const { __calls: calls, __replies: replies, __tables: tables } = require('../../config/supabase');
const { resolveCatalogItem, loadProductSeoExtras } = require('../../services/catalogSlug');

const UUID = '3f2b8c1e-9d4a-4e6b-8f1a-2c3d4e5f6a7b';
const ROW = { id: UUID, slug: 'brand-kit' };
const has = (q, kind, col) => q.filters.some(([k, c]) => k === kind && c === col);

beforeEach(() => { calls.length = 0; replies.length = 0; });

test('current slug wins in one query', async () => {
  replies.push({ data: ROW, error: null });
  expect(await resolveCatalogItem('products', 'h1', 'brand-kit', 'id, slug')).toEqual({ data: ROW, error: null });
  expect(calls).toHaveLength(1);
  expect(has(calls[0], 'eq', 'slug')).toBe(true);
  expect(has(calls[0], 'eq', 'is_active')).toBe(true);
});

test('a UUID key falls back to the id', async () => {
  replies.push({ data: null, error: null }, { data: ROW, error: null });
  expect((await resolveCatalogItem('products', 'h1', UUID, 'id, slug')).data).toBe(ROW);
  expect(has(calls[1], 'eq', 'id')).toBe(true);
});

test('an old slug resolves through legacy_slugs', async () => {
  replies.push({ data: null, error: null }, { data: [ROW], error: null });
  expect((await resolveCatalogItem('courses', 'h1', 'demo-brand-kit', 'id, slug')).data).toBe(ROW);
  expect(calls[1].contains).toHaveBeenCalledWith('legacy_slugs', ['demo-brand-kit']);
});

test('pre-migration (no legacy_slugs column) → not found, no error', async () => {
  replies.push({ data: null, error: null }, { data: null, error: { message: 'column products.legacy_slugs does not exist' } });
  expect(await resolveCatalogItem('products', 'h1', 'demo-x', 'id')).toEqual({ data: null, error: null });
});

test('a key that is not a plain slug never reaches the array filter', async () => {
  replies.push({ data: null, error: null });
  expect(await resolveCatalogItem('products', 'h1', 'a,b}', 'id')).toEqual({ data: null, error: null });
  expect(calls).toHaveLength(1);
});

describe('loadProductSeoExtras', () => {
  // A reviews table with only the columns the migrations create (v1.6, v3.16, v3.64, v3.256).
  // Filtering on any other column errors, as Postgres does, and the filters are applied for real.
  const COLUMNS = ['id', 'rating', 'comment', 'created_at', 'product_id', 'direction', 'status'];
  const reviewsTable = (rows) => (q) => {
    const unknown = q.filters.find(([, col]) => !COLUMNS.includes(col));
    if (unknown) return { data: null, error: { code: '42703', message: `column reviews.${unknown[1]} does not exist` } };
    const keep = (r) => q.filters.every(([kind, col, v]) => (kind === 'neq' ? r[col] !== v : r[col] === v));
    return { data: rows.filter(keep).slice(0, q.max), error: null };
  };
  const review = (o) => ({ rating: 5, comment: 'Great', created_at: '2026-12-01', product_id: 'p1', direction: 'guest_to_host', status: 'visible', ...o });

  beforeEach(() => { tables.products = () => ({ data: [], error: null }); });
  afterEach(() => { Object.keys(tables).forEach((k) => delete tables[k]); });

  test('rates a product from its public guest reviews only, like the live page', async () => {
    tables.reviews = reviewsTable([
      review({ rating: 5 }),
      review({ rating: 4, status: 'flagged' }), // flagged stays public until a moderator hides it
      review({ rating: 1, status: 'hidden' }),
      review({ rating: 1, direction: 'host_to_guest' }),
      review({ rating: 1, product_id: 'p2' }),
    ]);
    const out = await loadProductSeoExtras('h1', 'p1');
    expect(out).toMatchObject({ reviewCount: 2, avgRating: 4.5 });
    expect(out.reviews.map((r) => r.rating)).toEqual([5, 4]);
  });

  test('counts and averages the latest 30 reviews, as the live page does', async () => {
    tables.reviews = reviewsTable(Array.from({ length: 35 }, (_, i) => review({ rating: i < 10 ? 5 : 4 })));
    expect(await loadProductSeoExtras('h1', 'p1')).toMatchObject({ reviewCount: 30, avgRating: 4.33 });
  });

  test('no public review means no rating', async () => {
    tables.reviews = reviewsTable([review({ status: 'hidden' })]);
    expect(await loadProductSeoExtras('h1', 'p1')).toMatchObject({ reviews: [], reviewCount: 0, avgRating: 0 });
  });
});
