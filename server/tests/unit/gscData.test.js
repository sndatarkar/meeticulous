// server/tests/unit/gscData.test.js — Search Console read side (audit T-2):
// URL-key normalisation, variant merging, pagination past PostgREST's 1000-row
// cap, fail-soft loading, and that the data actually moves the v2 score.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));

const gscData = require('../../services/seo/gscData');
const v2 = require('../../services/seo/scoring');

// Minimal chainable PostgREST stub: .range(from,to) slices `rows`.
const fakeDb = (tables, calls = []) => ({
  from: (t) => {
    const q = {};
    ['select', 'order', 'eq'].forEach((m) => (q[m] = () => q));
    q.range = (from, to) => {
      calls.push({ t, from, to });
      const src = tables[t];
      if (src instanceof Error) return Promise.resolve({ data: null, error: src });
      return Promise.resolve({ data: src.slice(from, to + 1), error: null });
    };
    return q;
  },
});

describe('gscUrlKey', () => {
  it('folds http/www/trailing-slash/fragment/host-case variants onto the crawled URL', () => {
    const k = gscData.gscUrlKey('https://meeticulous.com/pricing');
    for (const v of ['http://meeticulous.com/pricing', 'https://www.meeticulous.com/pricing', 'https://meeticulous.com/pricing/', 'https://Meeticulous.com/pricing#faq']) {
      expect(gscData.gscUrlKey(v)).toBe(k);
    }
  });
  it('keeps root as "/" and keeps path case + query string distinct', () => {
    expect(gscData.gscUrlKey('https://www.meeticulous.com')).toBe('https://meeticulous.com/');
    expect(gscData.gscUrlKey('https://meeticulous.com/')).toBe('https://meeticulous.com/');
    expect(gscData.gscUrlKey('https://meeticulous.com/A')).not.toBe(gscData.gscUrlKey('https://meeticulous.com/a'));
    expect(gscData.gscUrlKey('https://meeticulous.com/a?x=1')).not.toBe(gscData.gscUrlKey('https://meeticulous.com/a'));
  });
  it('does not throw on junk', () => {
    expect(gscData.gscUrlKey(null)).toBe('');
    expect(gscData.gscUrlKey('not a url/')).toBe('not a url');
  });
});

describe('indexGscRows / indexQueryRows', () => {
  it('a GSC row stored under the www URL is found by the crawled apex URL', () => {
    const m = gscData.indexGscRows([{ url: 'https://www.meeticulous.com/pricing/', impressions: 40, clicks: 2, position: 8 }]);
    expect(m.get('https://meeticulous.com/pricing')).toMatchObject({ impressions: 40, clicks: 2 });
    expect(m.has('https://meeticulous.com/pricing')).toBe(true);
  });
  it('merges an analytics row and an inspection row for the same page', () => {
    const m = gscData.indexGscRows([
      { url: 'https://meeticulous.com/pricing', impressions: null, coverage_state: 'Submitted and indexed' },
      { url: 'https://www.meeticulous.com/pricing', impressions: 90, clicks: 3, position: 6, coverage_state: null },
    ]);
    expect(m.size).toBe(1);
    expect(m.get('https://meeticulous.com/pricing')).toMatchObject({ impressions: 90, clicks: 3, coverage_state: 'Submitted and indexed' });
  });
  it('groups query rows across URL variants', () => {
    const m = gscData.indexQueryRows([
      { url: 'https://meeticulous.com/pricing', query: 'a' },
      { url: 'https://meeticulous.com/pricing/', query: 'b' },
    ]);
    expect(m.get('https://meeticulous.com/pricing').map((r) => r.query)).toEqual(['a', 'b']);
  });
});

describe('loaders', () => {
  it('pages past 1000 rows instead of silently truncating', async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => ({ url: `https://meeticulous.com/p${i}`, query: `q${i}`, impressions: 1 }));
    const calls = [];
    const m = await gscData.loadQueryMap(fakeDb({ seo_gsc_queries: rows }, calls));
    expect(calls.map((c) => c.from)).toEqual([0, 1000, 2000]);
    expect(m.get('https://meeticulous.com/p2499')).toHaveLength(1);
  });
  it('fails soft to an empty map on a DB error (pre-migration / unsynced)', async () => {
    const m = await gscData.loadGscMap(fakeDb({ seo_gsc_urls: new Error('relation does not exist') }));
    expect(m.size).toBe(0);
    expect(m.get('https://meeticulous.com/')).toBeUndefined();
  });
  it('loadGscForUrl returns the row + queries sorted by impressions', async () => {
    const db = fakeDb({
      seo_gsc_urls: [{ url: 'https://www.meeticulous.com/pricing', impressions: 50, clicks: 1, position: 7 }],
      seo_gsc_queries: [
        { url: 'https://meeticulous.com/pricing', query: 'low', impressions: 2 },
        { url: 'https://meeticulous.com/pricing', query: 'high', impressions: 30 },
        { url: 'https://meeticulous.com/other', query: 'x', impressions: 99 },
      ],
    });
    const r = await gscData.loadGscForUrl('https://meeticulous.com/pricing', db);
    expect(r.gsc).toMatchObject({ impressions: 50 });
    expect(r.queries.map((q) => q.query)).toEqual(['high', 'low']);
  });
  it('loadGscForUrl → { gsc: null, queries: [] } when nothing is synced', async () => {
    const r = await gscData.loadGscForUrl('https://meeticulous.com/pricing', fakeDb({ seo_gsc_urls: [], seo_gsc_queries: [] }));
    expect(r).toEqual({ gsc: null, queries: [] });
  });
});

describe('GSC data reaches the v2 score', () => {
  const page = {
    page_type: 'static', url: 'https://meeticulous.com/pricing', http_status: 200, indexable: true,
    robots: 'index,follow', title: 'Simple pricing for creators | Meeticulous',
    meta_description: 'Transparent pricing with no hidden fees for creators who sell their time on Meeticulous.',
    canonical: 'https://meeticulous.com/pricing', h1: ['Simple pricing for creators'], word_count: 900,
    raw_signals: {
      headings: [{ tag: 'h1', text: 'Simple pricing for creators' }, { tag: 'h2', text: 'Plans' }, { tag: 'h2', text: 'FAQ' }],
      links: { internal: [], external: [] }, images: [], jsonLd: [],
      bodyText: 'Simple pricing for creators. Plans for booking software and scheduling.', contentModel: null,
    },
  };
  const dim = (axis, key) => axis.dimensions.find((d) => d.key === key);

  it('without GSC: search_performance and answer_coverage say "no data"', () => {
    const r = v2.scorePage(page, {});
    expect(dim(r.seo, 'search_performance').reason).toMatch(/No Search Console/);
    expect(dim(r.geo, 'answer_coverage').reason).toMatch(/Not enough search data yet/);
  });

  it('with a matched (www-variant) GSC row + queries: both dimensions use real data', async () => {
    const db = fakeDb({
      seo_gsc_urls: [{ url: 'https://www.meeticulous.com/pricing/', impressions: 120, clicks: 9, ctr: 0.075, position: 4.2 }],
      seo_gsc_queries: [
        { url: 'https://meeticulous.com/pricing/', query: 'booking software pricing', impressions: 80 },
        { url: 'https://meeticulous.com/pricing/', query: 'scheduling plans', impressions: 9 },
        { url: 'https://meeticulous.com/pricing/', query: 'pricing for creators', impressions: 4 },
      ],
    });
    const ctx = await gscData.loadGscForUrl(page.url, db);
    const r = v2.scorePage(page, ctx);
    expect(dim(r.seo, 'search_performance').reason).toMatch(/Ranking well/);
    expect(dim(r.seo, 'search_performance').score).toBe(100);
    expect(dim(r.geo, 'answer_coverage').reason).toMatch(/top ranking queries/);
  });
});
