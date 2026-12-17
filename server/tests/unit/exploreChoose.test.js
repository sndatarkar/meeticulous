'use strict';
// Which Explore page a search opens (spec 2026-12-16, section 6.1).
const { chooseType } = require('../../lib/exploreChoose');

const ALL = ['services', 'hosts', 'courses', 'products'];
const hit = (strength, match = 'exact', total = 1) => ({ strength, match, total });
const none = { strength: 0, match: 'none', total: 0 };
const choose = (q, found, over = {}) => chooseType({
  q, found: { services: none, hosts: none, courses: none, products: none, ...found }, hostNames: ['asha rao', 'priya sharma'], open: ALL, ...over,
});

test.each([
  ['yoga in Nagpur', { services: hit(3), hosts: hit(3) }, 'services'],
  ['resume template', { services: hit(3), products: hit(3) }, 'products'],
  ['react course', { services: hit(3), courses: hit(3) }, 'courses'],
  ['asha', { services: hit(2), hosts: hit(2), courses: hit(2) }, 'hosts'],
  ['asha r', { services: hit(2), hosts: hit(2) }, 'hosts'],
  ['lawyer', { services: hit(2), hosts: hit(2) }, 'services'],
  ['system design', { services: hit(1), courses: hit(3), products: hit(2) }, 'courses'],
])('%s opens the right page', (q, found, type) => expect(choose(q, found)).toBe(type));

test('a type word whose page has no exact match falls through', () => {
  expect(choose('yoga class', { services: hit(3), courses: hit(1, 'partial') })).toBe('services');
});
test('host name: every word must belong to the same name, and the first three letters are needed', () => {
  expect(choose('asha sharma', { services: hit(2), hosts: hit(2) })).toBe('services');
  expect(choose('asha yoga', { services: hit(2), hosts: hit(2) })).toBe('services');
  expect(choose('as', { services: hit(2), hosts: hit(2) })).toBe('services');
});
test('ties: Services when it is among them, else the first tab', () => {
  expect(choose('seo', { services: hit(3), courses: hit(3), products: hit(3) })).toBe('services');
  expect(choose('seo', { services: hit(1), courses: hit(3), products: hit(3) })).toBe('courses');
});
test('nothing anywhere, or only fallbacks → Services', () => {
  expect(choose('zzz', {})).toBe('services');
  expect(choose('zzz in Nagpur', { services: hit(0, 'relaxed_topic', 5) })).toBe('services');
});
test('prefer keeps the guest where they are when that page has matches', () => {
  expect(choose('resume', { services: hit(3), courses: hit(1) }, { prefer: 'courses' })).toBe('courses');
  expect(choose('resume', { services: hit(3) }, { prefer: 'courses' })).toBe('services');
  expect(choose('resume', { services: none, products: hit(3) }, { prefer: 'services' })).toBe('products');
});
test('a place means a person: a course or product never wins over the Services fallback', () => {
  const found = { services: hit(0, 'relaxed_location', 3), hosts: hit(0, 'relaxed_location', 2), products: hit(2) };
  expect(choose('lawyer in Delhi', found, { place: true })).toBe('services');
  expect(choose('lawyer in Delhi', found, { place: true, prefer: 'services' })).toBe('services');
  expect(choose('lawyer template in Delhi', found, { place: true })).toBe('products'); // asked for by name
  expect(choose('lawyer', found, { place: true, prefer: 'products' })).toBe('products'); // already there
});
test('a type word beats prefer', () => {
  expect(choose('resume template', { courses: hit(3), products: hit(3) }, { prefer: 'courses' })).toBe('products');
});
test('a closed page is never chosen', () => {
  expect(choose('react course', { services: hit(1), courses: hit(3) }, { open: ['services'] })).toBe('services');
  expect(choose('asha', { services: hit(2), hosts: hit(2) }, { open: ['services', 'courses'] })).toBe('services');
});
test('a page whose list failed to load is never chosen', () => {
  expect(choose('react course', { services: hit(1), courses: undefined })).toBe('services');
});
