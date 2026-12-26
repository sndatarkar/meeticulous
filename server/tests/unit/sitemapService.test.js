// supabase config throws without a service_role key; this suite exercises the
// pure URL/entry mappers plus fetchProfessions (its .from is stubbed per test).
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));

const { OPEN_TYPES } = require('../../lib/exploreTypes');
const { supabaseAdmin } = require('../../config/supabase');
const {
  toLastmod, hostUrl, serviceUrl, staticEntries, hostEntries, hostTabEntries, catalogItemEntries, serviceEntries, professionEntries, blogEntries,
  fetchProfessions, fetchBlogs,
} = require('../../services/sitemapService');

const SITE = 'https://meeticulous.com';

describe('url builders', () => {
  test('hostUrl joins site + username', () => {
    expect(hostUrl(SITE, 'john-doe')).toBe('https://meeticulous.com/john-doe');
  });
  test('serviceUrl joins site + username + slug', () => {
    expect(serviceUrl(SITE, 'john-doe', 'business-consultation'))
      .toBe('https://meeticulous.com/john-doe/business-consultation');
  });
  test('trailing slash on site is normalised away', () => {
    expect(hostUrl('https://meeticulous.com/', 'jane')).toBe('https://meeticulous.com/jane');
  });
});

describe('toLastmod', () => {
  test('returns the YYYY-MM-DD date portion of an ISO timestamp', () => {
    expect(toLastmod('2026-06-20T14:33:00.000Z')).toBe('2026-06-20');
  });
  test('returns undefined for missing/invalid input', () => {
    expect(toLastmod(null)).toBeUndefined();
    expect(toLastmod('not-a-date')).toBeUndefined();
  });
});

describe('staticEntries', () => {
  test('includes the homepage as an absolute URL', () => {
    const entries = staticEntries(SITE);
    expect(entries.some(e => e.loc === 'https://meeticulous.com/')).toBe(true);
  });
  test('every entry is an absolute URL under the site', () => {
    for (const e of staticEntries(SITE)) {
      expect(e.loc.startsWith('https://meeticulous.com/')).toBe(true);
    }
  });
  test('includes the marketing clusters (LPs, features, help docs, wall of love)', () => {
    const locs = new Set(staticEntries(SITE).map((e) => e.loc));
    for (const path of [
      '/compare/setmore-alternative', '/compare/acuity-alternative', '/compare/simplybook-alternative',
      '/compare/cal-com-alternative', '/compare/tidycal-alternative',
      '/compare/zoho-bookings-alternative', '/features/payments', '/features/online-scheduling',
      '/help/docs', '/help/docs/what-is-meeticulous', '/wall-of-love',
      '/careers',
    ]) {
      expect(locs.has(`https://meeticulous.com${path}`)).toBe(true);
    }
  });
  // Audit S-10: every static URL carries a W3C-date lastmod that is NOT a
  // per-request clock (repeat calls agree), with per-page dates where they exist.
  test('every entry has a stable W3C-date lastmod', () => {
    const a = staticEntries(SITE);
    for (const e of a) expect(e.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(staticEntries(SITE)).toEqual(a);
  });
  test('changelog releases use their release date; help docs their last_verified', () => {
    const byLoc = Object.fromEntries(staticEntries(SITE).map((e) => [e.loc, e.lastmod]));
    expect(byLoc['https://meeticulous.com/changelog/1.0.0']).toBe('2026-11-01');
    expect(byLoc['https://meeticulous.com/changelog/1.2.0']).toBe('2026-12-08');
    expect(byLoc['https://meeticulous.com/changelog/1.2.3']).toBe('2026-12-12');
    expect(byLoc['https://meeticulous.com/changelog/1.3.3']).toBe('2026-12-19');
    expect(byLoc['https://meeticulous.com/changelog/1.3.5']).toBe('2026-12-23');
    expect(byLoc['https://meeticulous.com/changelog/1.4.0']).toBe('2026-12-24');
    expect(byLoc['https://meeticulous.com/changelog/1.4.1']).toBe('2026-12-25');
    expect(byLoc['https://meeticulous.com/changelog']).toBe('2026-12-25');
    const raw = require('fs').readFileSync(require('path').join(__dirname, '../../../docs/help/what-is-meeticulous.md'), 'utf8');
    const verified = raw.match(/^last_verified:\s*(\d{4}-\d{2}-\d{2})/m)[1];
    expect(byLoc['https://meeticulous.com/help/docs/what-is-meeticulous']).toBe(verified);
  });

  // Readiness 2026-12-10: no deploy/build date. Each page carries its own source
  // date from config/pageDates.json (exact route, else its App.jsx pattern).
  test('marketing pages use their source date, not one shared deploy date', () => {
    const dates = require('../../config/pageDates.json');
    const byLoc = Object.fromEntries(staticEntries(SITE).map((e) => [e.loc, e.lastmod]));
    expect(byLoc[`${SITE}/pricing`]).toBe(dates['/pricing']);
    expect(byLoc[`${SITE}/for/lawyers`]).toBe(dates['/for/lawyers']);
    expect(byLoc[`${SITE}/for/coaches`]).toBe(dates['/for/:profession']);
    expect(byLoc[`${SITE}/glossary/no-show`]).toBe(dates['/glossary/:slug']);
    // host-profile patterns are never in the map (they'd swallow /section/slug paths)
    expect(Object.keys(dates).some((k) => k.startsWith('/:'))).toBe(false);
  });
  test('lists the Explore hub, not the pages it replaced', () => {
    const locs = staticEntries(SITE).map((e) => e.loc);
    expect(locs).toEqual(expect.arrayContaining([`${SITE}/explore`, ...OPEN_TYPES.map((t) => `${SITE}/explore/${t}`)]));
    for (const short of ['hosts', 'host', 'courses', 'course', 'products', 'product']) expect(locs).not.toContain(`${SITE}/${short}`);
    expect(locs.some((loc) => /\/(find|search)$/.test(loc))).toBe(false);
  });
  test('a page with no known date gets no <lastmod> rather than a made-up one', () => {
    let mod;
    jest.isolateModules(() => {
      jest.doMock('../../config/pageDates.json', () => ({}));
      mod = require('../../services/sitemapService');
    });
    const e = mod.staticEntries(SITE).find((x) => x.loc === `${SITE}/pricing`);
    expect(e).not.toHaveProperty('lastmod');
    jest.dontMock('../../config/pageDates.json');
  });
});

describe('hostEntries', () => {
  test('maps a host row to a profile URL with lastmod', () => {
    const entries = hostEntries([{ username: 'john-doe', updated_at: '2026-06-20T10:00:00Z' }], SITE);
    expect(entries).toEqual([
      { loc: 'https://meeticulous.com/john-doe', lastmod: '2026-06-20', changefreq: 'weekly', priority: '0.7' },
    ]);
  });
  test('skips rows with no username', () => {
    expect(hostEntries([{ username: null, updated_at: '2026-06-20T10:00:00Z' }], SITE)).toEqual([]);
  });
});

describe('hostTabEntries', () => {
  const hosts = [{ id: 'h1', username: 'john-doe', updated_at: '2026-06-20T10:00:00Z' }];
  test('maps a tab row under its listed host', () => {
    expect(hostTabEntries(hosts, [{ host_id: 'h1', tab: 'products' }], SITE)).toEqual([
      { loc: 'https://meeticulous.com/john-doe/products', lastmod: '2026-06-20', changefreq: 'weekly', priority: '0.6' },
    ]);
  });
  test('drops tabs of unlisted hosts and unknown tab names', () => {
    expect(hostTabEntries(hosts, [{ host_id: 'h2', tab: 'courses' }, { host_id: 'h1', tab: 'badges' }], SITE)).toEqual([]);
  });
});

describe('catalogItemEntries', () => {
  const hosts = [{ id: 'h1', username: 'john-doe', updated_at: '2026-06-20T10:00:00Z' }];
  test('product + course detail URLs (slug scheme) with the item lastmod', () => {
    expect(catalogItemEntries(hosts, [
      { host_id: 'h1', kind: 'products', slug: 'seo-checklist', updated_at: '2026-11-20T10:00:00Z' },
      { host_id: 'h1', kind: 'courses', slug: 'seo-101', updated_at: '2026-11-21T10:00:00Z' },
    ], SITE)).toEqual([
      { loc: 'https://meeticulous.com/john-doe/products/seo-checklist', lastmod: '2026-11-20', changefreq: 'weekly', priority: '0.6' },
      { loc: 'https://meeticulous.com/john-doe/courses/seo-101', lastmod: '2026-11-21', changefreq: 'weekly', priority: '0.6' },
    ]);
  });
  test('drops unlisted hosts, slug-less rows and unknown kinds (never an id URL)', () => {
    expect(catalogItemEntries(hosts, [
      { host_id: 'h2', kind: 'products', slug: 'x' },
      { host_id: 'h1', kind: 'products', slug: null, id: '3f2b8c1e-9d4a-4e6b-8f1a-2c3d4e5f6a7b' },
      { host_id: 'h1', kind: 'membership', slug: 'y' },
    ], SITE)).toEqual([]);
  });
});

describe('serviceEntries', () => {
  const rows = [
    { slug: 'consult', updated_at: '2026-06-20T10:00:00Z', profiles: { username: 'john-doe' } },
    { slug: 'no-host', updated_at: '2026-06-20T10:00:00Z', profiles: { username: null } }, // unresolvable
    { slug: null, updated_at: '2026-06-20T10:00:00Z', profiles: { username: 'john-doe' } }, // no slug
  ];
  test('maps a service to /username/slug and skips unresolvable rows', () => {
    expect(serviceEntries(rows, SITE)).toEqual([
      { loc: 'https://meeticulous.com/john-doe/consult', lastmod: '2026-06-20', changefreq: 'weekly', priority: '0.8' },
    ]);
  });
});

describe('professionEntries', () => {
  test('leads with the /services root entry (no lastmod)', () => {
    const entries = professionEntries([], SITE);
    expect(entries).toEqual([
      { loc: 'https://meeticulous.com/services', changefreq: 'weekly', priority: '0.6' },
    ]);
  });
  test('adds one URL per profession row with lastmod', () => {
    const rows = [
      { slug: 'therapy', updated_at: '2026-06-20T10:00:00Z' },
      { slug: 'coaching', updated_at: '2026-06-15T10:00:00Z' },
    ];
    expect(professionEntries(rows, SITE)).toEqual([
      { loc: 'https://meeticulous.com/services', changefreq: 'weekly', priority: '0.6' },
      { loc: 'https://meeticulous.com/services/therapy', lastmod: '2026-06-20', changefreq: 'weekly', priority: '0.6' },
      { loc: 'https://meeticulous.com/services/coaching', lastmod: '2026-06-15', changefreq: 'weekly', priority: '0.6' },
    ]);
  });
});

describe('blogEntries', () => {
  test('maps published posts to /blog/:slug', () => {
    const rows = [
      { slug: 'zero-commission-bet', published_at: '2026-06-25T10:00:00Z', updated_at: '2026-06-28T10:00:00Z' },
    ];
    expect(blogEntries(rows, SITE)).toEqual([
      { loc: 'https://meeticulous.com/blog/zero-commission-bet', lastmod: '2026-06-28', changefreq: 'monthly', priority: '0.6' },
    ]);
  });

  test('falls back to published_at when a post has never been edited', () => {
    const rows = [{ slug: 'hello-world', published_at: '2026-04-30T10:00:00Z', updated_at: null }];
    expect(blogEntries(rows, SITE)[0].lastmod).toBe('2026-04-30');
  });

  test('drops rows with no slug rather than emitting /blog/undefined', () => {
    expect(blogEntries([{ slug: null }, undefined], SITE)).toEqual([]);
    expect(blogEntries([], SITE)).toEqual([]);
    expect(blogEntries(null, SITE)).toEqual([]);
  });
});

describe('fetchBlogs', () => {
  // Mirrors blogController's public read: status + future-date gate, so the
  // sitemap never lists a scheduled post the API still 404s.
  const chain = (resolved) => {
    const obj = {};
    ['select', 'eq', 'lte', 'not', 'order'].forEach((m) => { obj[m] = jest.fn().mockReturnValue(obj); });
    obj.then = (resolve, reject) => Promise.resolve(resolved).then(resolve, reject);
    return obj;
  };

  test('filters to published, gates future dates, and returns rows', async () => {
    const c = chain({ data: [{ slug: 'a', published_at: '2026-07-01T00:00:00Z', updated_at: null }], error: null });
    supabaseAdmin.from.mockReturnValue(c);
    await expect(fetchBlogs()).resolves.toEqual([{ slug: 'a', published_at: '2026-07-01T00:00:00Z', updated_at: null }]);
    expect(supabaseAdmin.from).toHaveBeenCalledWith('blogs');
    expect(c.eq).toHaveBeenCalledWith('status', 'published');
    expect(c.lte).toHaveBeenCalledWith('published_at', expect.any(String));
  });

  test('propagates a query error instead of silently emitting an empty sitemap', async () => {
    supabaseAdmin.from.mockReturnValue(chain({ data: null, error: { message: 'boom' } }));
    await expect(fetchBlogs()).rejects.toBeDefined();
  });
});

describe('fetchProfessions', () => {
  // Awaitable fluent chain: .select()/.eq() return `this`; awaiting resolves `resolved`.
  const awaitable = (resolved) => {
    const obj = {};
    ['select', 'eq', 'not', 'order', 'range'].forEach((m) => { obj[m] = jest.fn().mockReturnValue(obj); });
    obj.then = (resolve, reject) => Promise.resolve(resolved).then(resolve, reject);
    return obj;
  };

  test('excludes professions whose categories row is not active (directory 404s them)', async () => {
    supabaseAdmin.from.mockImplementation((table) => mockTables({
      service_categories: [
        { primary_category: 'therapy', updated_at: '2026-06-20T10:00:00Z' },
        // profession disabled in `categories` → its rows must be dropped
        { primary_category: 'astrology', updated_at: '2026-06-21T10:00:00Z' },
      ],
      categories: [{ slug: 'therapy' }, { slug: 'yoga' }],
    })(table));

    const rows = await fetchProfessions();

    expect(rows).toEqual([{ slug: 'therapy', updated_at: '2026-06-20T10:00:00Z' }]);
  });

  // SEO-002: a profession is listed only with >= 3 real (non-internal) hosts.
  const realHosts = [
    ...['t1', 't2', 't3'].map((id) => ({ id, primary_category: 'therapy' })),
    ...['y1', 'y2', 'y3'].map((id) => ({ id, primary_category: 'yoga' })),
  ];
  const mockTables = (over) => (table) => awaitable({
    data: {
      profiles: realHosts,
      host_activation: [{ host_id: 'y3' }], // yoga drops to 2 real hosts
      ...over,
    }[table] || [],
    error: null,
  });

  test('excludes professions with fewer than 3 real hosts (internal hosts do not count)', async () => {
    supabaseAdmin.from.mockImplementation(mockTables({
      service_categories: [
        { primary_category: 'therapy', updated_at: '2026-06-20T10:00:00Z' },
        { primary_category: 'yoga', updated_at: '2026-06-20T10:00:00Z' },
      ],
      categories: [{ slug: 'therapy' }, { slug: 'yoga' }],
    }));

    expect((await fetchProfessions()).map((r) => r.slug)).toEqual(['therapy']);
  });
});
