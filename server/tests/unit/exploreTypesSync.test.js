// The client and the server each list the Explore pages that are open. If they drift,
// the API answers 400 for a page guests can reach, or suggests a page that isn't there.
// Reads the client file as text, like reservedSegmentsSync.test.js.
const fs = require('fs');
const path = require('path');
const { OPEN_TYPES } = require('../../lib/exploreTypes');

test('client and server open the same Explore pages', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../../client/src/config/exploreTypes.js'), 'utf8');
  const body = src.match(/export const OPEN_TYPES = \[([^\]]*)\]/)[1];
  const client = [...body.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  expect(client.length).toBeGreaterThan(0);
  expect(client).toEqual([...OPEN_TYPES]);
});
