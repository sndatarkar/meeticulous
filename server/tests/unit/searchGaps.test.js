// Two gaps closed on 2026-12-16:
// 1. GET /api/host/search was public and listed unverified and banned hosts.
// 2. A new service had no Explore score until Friday or its first booking.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));
const fs = require('fs');
const path = require('path');

test('the old public host search is gone', () => {
  const paths = require('../../routes/hostRoutes').stack.filter((l) => l.route).map((l) => l.route.path);
  expect(paths).not.toContain('/search');
  expect(paths).toContain('/:username'); // the route file still loads as before
});

test('every column the score reads from a service also triggers a rescore', () => {
  const dir = path.join(__dirname, '../../migrations');
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/--.*$/gm, '');
  const fn = read('v3.259_service_score_visible_reviews.sql');
  const trigger = read('v3.261_score_new_listings.sql').match(/UPDATE OF ([^;]*?)\s+ON public\.services/)[1];
  const watched = trigger.split(',').map((c) => c.trim());
  const used = [...new Set([...fn.matchAll(/\bs\.([a-z_]+)/g)].map((m) => m[1]))].filter((c) => c !== 'id');
  expect(used.length).toBeGreaterThan(5);
  for (const column of used) expect(watched).toContain(column);
});
