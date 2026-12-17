'use strict';
// Courses and products as Explore entries: who is listed, and what a card may carry.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/payoutEligibility', () => ({ readySellers: jest.fn() }));
const { supabaseAdmin } = require('../../config/supabase');
const { readySellers } = require('../../services/payoutEligibility');
const { loadCourses, loadProducts } = require('../../services/exploreGoods');

const host = { name: 'Asha Rao', username: 'asha', profile_image: 'a.jpg', primary_category: 'advocate' };
const item = (over = {}) => ({
  id: 'i1', host_id: 'h1', slug: 'react', title: 'React from scratch', description: 'Learn it', price: '499',
  thumbnail_url: 'c.jpg', purchase_count: 0, created_at: '2026-01-01T00:00:00Z', profiles: host, ...over,
});

let tables; let chains;
beforeEach(() => {
  chains = {};
  tables = { categories: { data: [{ slug: 'advocate', label: 'Advocate' }] }, search_hidden: { data: [] } };
  readySellers.mockReset().mockResolvedValue(new Set(['h1']));
  supabaseAdmin.from.mockImplementation((table) => {
    const c = { eq: jest.fn(() => c), not: jest.fn(() => c), limit: jest.fn(() => c), select: jest.fn(() => c),
      then: (ok, no) => Promise.resolve({ data: [], error: null, ...tables[table] }).then(ok, no) };
    chains[table] = c;
    return c;
  });
});
const idsOf = (entries) => entries.map((e) => e.card.id);

test('a paid item of a host who cannot sell is hidden; their free item stays', async () => {
  readySellers.mockResolvedValue(new Set());
  tables.courses = { data: [item({ id: 'paid' }), item({ id: 'free', price: 0 })] };
  expect(idsOf(await loadCourses())).toEqual(['free']);
});
test('when the seller check breaks, only free items are listed', async () => {
  readySellers.mockRejectedValue(new Error('down'));
  tables.products = { data: [item({ id: 'paid', type: 'pdf' }), item({ id: 'free', type: 'pdf', price: '0' })] };
  expect(idsOf(await loadProducts())).toEqual(['free']);
});
test('only active items of verified, unbanned hosts with a username are asked for', async () => {
  await loadCourses();
  const { eq, not } = chains.courses;
  expect(eq.mock.calls).toEqual([['is_active', true], ['profiles.role', 'host'], ['profiles.is_verified', true], ['profiles.is_banned', false]]);
  expect(not).toHaveBeenCalledWith('profiles.username', 'is', null);
});
test('a host hidden in the search console sells nothing here', async () => {
  tables.search_hidden = { data: [{ item_type: 'host', item_id: 'h1' }] };
  tables.courses = { data: [item({ price: 0 }), item({ id: 'other', host_id: 'h2', price: 0 })] };
  expect(idsOf(await loadCourses())).toEqual(['other']);
});
test('a hidden course or product is left out on its own', async () => {
  tables.search_hidden = { data: [{ item_type: 'product', item_id: 'i1' }, { item_type: 'course', item_id: 'i2' }] };
  tables.courses = { data: [item({ price: 0 }), item({ id: 'i2', price: 0 })] };
  tables.products = { data: [item({ price: 0 }), item({ id: 'i2', price: 0 })] };
  expect(idsOf(await loadCourses())).toEqual(['i1']);
  expect(idsOf(await loadProducts())).toEqual(['i2']);
});
test('a failed read is thrown, so an empty list is never saved', async () => {
  tables.courses = { data: null, error: { message: 'down' } };
  await expect(loadCourses()).rejects.toEqual({ message: 'down' });
});
test('course card: link, lessons, and a compare price only above the price', async () => {
  tables.courses = { data: [item({ compare_price: '999', course_lessons: [{ count: 8 }] }), item({ compare_price: '499' })] };
  const [a, b] = await loadCourses();
  expect(a.card).toMatchObject({ url: '/asha/courses/react', price: 499, currency: 'INR', lessonCount: 8, comparePrice: 999, profession: 'Advocate' });
  expect(b.card).toMatchObject({ lessonCount: 0, comparePrice: null });
  expect(a).toMatchObject({ mode: null, prof: 'advocate', profLabel: 'Advocate' });
});
test('product card: link, short text first, type label; an unknown type is "Other"', async () => {
  tables.products = { data: [item({ type: 'prompt_pack', short_description: 'Short', currency: 'USD' }), item({ type: 'zine' })] };
  const [a, b] = await loadProducts();
  expect(a.card).toMatchObject({ url: '/asha/products/react', description: 'Short', currency: 'USD', kind: 'prompt_pack', kindLabel: 'Prompt Pack' });
  expect(a).toMatchObject({ kind: 'prompt_pack', labels: 'prompt pack advocate advocate' });
  expect(b.card.kindLabel).toBe('Other');
});
test.each([[0, 1], [5, 1.25], [10, 1.5], [500, 1.5]])('%i sales → popularity %d', async (purchase_count, eff) => {
  tables.courses = { data: [item({ purchase_count })] };
  expect((await loadCourses())[0].eff).toBe(eff);
});
test('cards carry no private field, even when the row has one', async () => {
  const secret = { file_url: 'SECRET', product_url: 'SECRET', access_url: 'SECRET', pan_number: 'SECRET', gstin: 'SECRET' };
  tables.products = { data: [item({ type: 'pdf', ...secret, profiles: { ...host, billing_details: secret } })] };
  expect(JSON.stringify(await loadProducts())).not.toContain('SECRET');
  const asked = chains.products.select.mock.calls[0][0];
  expect(asked).not.toMatch(/file_url|product_url|access_url|billing|pan_number/);
});
