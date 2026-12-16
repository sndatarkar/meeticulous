// The client and the server each list the Explore pages that are open. If they drift,
// the API answers 400 for a page guests can reach, or suggests a page that isn't there.
// Reads the client file as text, like reservedSegmentsSync.test.js.
const fs = require('fs');
const path = require('path');
const { OPEN_TYPES, TYPE_FILTERS, PRODUCT_KINDS } = require('../../lib/exploreTypes');

const src = fs.readFileSync(path.resolve(__dirname, '../../../client/src/config/exploreTypes.js'), 'utf8');

test('client and server open the same Explore pages', () => {
  const body = src.match(/export const OPEN_TYPES = \[([^\]]*)\]/)[1];
  const client = [...body.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  expect(client.length).toBeGreaterThan(0);
  expect(client).toEqual([...OPEN_TYPES]);
});

// A filter only one side knows would either do nothing or make a tab's count wrong.
test.each(Object.keys(TYPE_FILTERS))('%s has the same filters on both sides', (type) => {
  const filters = src.match(new RegExp(`\\n  ${type}: \\{[^}]*?filters: \\[([^\\]]*)\\]`))[1];
  const client = [...filters.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  // `service` comes only from directory links, so the page has no box for it.
  expect(client.sort()).toEqual(TYPE_FILTERS[type].filter((f) => f !== 'service').sort());
});

test('product types and their names match', () => {
  const body = src.match(/export const KIND_OPTIONS = \[([\s\S]*?)\n\];/)[1];
  const client = [...body.matchAll(/value: '([^']+)', label: '([^']+)'/g)].map(([, value, label]) => [value, label]);
  expect(client).toEqual(Object.entries(PRODUCT_KINDS));
});
