// "Compared with the run before" in the page inspector (v3.265 empties old page details).
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
jest.mock('../../services/seo/gscData', () => ({ loadGscMap: async () => new Map(), loadQueryMap: async () => new Map() }));
jest.mock('../../services/seo/robotsAudit', () => ({ getMap: async () => ({}) }));
const { supabaseAdmin } = require('../../config/supabase');
const { getPage } = require('../../services/seo/seoAuditService');

const PAGE = { id: 'p2', crawl_id: 'a-newer', url: 'https://meeticulous.com/x', page_type: 'static', http_status: 200, title: 'T', raw_signals: {} };
let calls; let oldDetails;
beforeEach(() => {
  calls = [];
  supabaseAdmin.from.mockImplementation((table) => {
    const q = {}; const used = [];
    for (const m of ['select', 'eq', 'lt', 'order', 'limit', 'maybeSingle']) q[m] = (...args) => { used.push([m, ...args]); return q; };
    q.then = (ok, no) => {
      calls.push([table, used]);
      const has = (m, col) => used.some((u) => u[0] === m && u[1] === col);
      let data = [];
      if (table === 'seo_crawls') data = has('lt', 'started_at') ? [{ id: 'z-older' }] : { started_at: '2026-12-16T18:00:00Z' };
      if (table === 'seo_crawl_pages') data = has('eq', 'id') ? PAGE : { ...PAGE, id: 'p1', crawl_id: 'z-older', created_at: '2026-12-15', raw_signals: oldDetails };
      return Promise.resolve({ data, error: null }).then(ok, no);
    };
    return q;
  });
});

test('the run before is found by date, not by its random id', async () => {
  oldDetails = { headings: [{ tag: 'h1', text: 'T' }] };
  expect((await getPage('p2')).previous).toMatchObject({ at: '2026-12-15' });
  const lookup = calls.filter(([t]) => t === 'seo_crawls').flatMap(([, used]) => used).find((u) => u[0] === 'lt');
  expect(lookup).toEqual(['lt', 'started_at', '2026-12-16T18:00:00Z']);
});

test('a run whose details were emptied gives no comparison, not a false one', async () => {
  oldDetails = {};
  expect((await getPage('p2')).previous).toBeNull();
});
