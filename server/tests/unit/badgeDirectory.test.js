// Public badge pages (/badges, /badges/<slug>): who is listed, in what order, and that
// the crawler HTML says the same thing as the API.
const tables = {};
jest.mock('../../config/supabase', () => ({
  supabaseAdmin: {
    from: (t) => {
      let rows = [...(tables[t] || [])];
      const q = {
        select: () => q,
        order: () => q,
        eq: (k, v) => { rows = rows.filter((r) => r[k] === v); return q; },
        is: (k, v) => { rows = rows.filter((r) => (r[k] ?? null) === v); return q; },
        in: (k, vs) => { rows = rows.filter((r) => vs.includes(r[k])); return q; },
        range: (a, b) => { rows = rows.slice(a, b + 1); return q; },
        then: (ok, bad) => Promise.resolve({ data: rows, error: null }).then(ok, bad),
      };
      return q;
    },
  },
}));
jest.mock('../../services/karma/karmaService', () => ({ HIDDEN_USERNAMES: new Set(['tithi', 'team']) }));

const express = require('express');
const request = require('supertest');
const { getBadgeIndex, getBadgePage, indexableBadgePaths } = require('../../services/badgeDirectory');
const { copyFor } = require('../../config/badgeCopy');
const ctrl = require('../../controllers/badgeDirectoryController');

const badge = (slug, over = {}) => ({ id: `b-${slug}`, slug, name: slug, description: `About ${slug}`, image_url: null, badge_type: 'automatic', rarity: 'rare', is_negative: false, status: 'active', ...over });
const host = (username, over = {}) => ({ id: username, username, name: username.toUpperCase(), role: 'host', is_banned: false, onboarding_completed: true, primary_category: 'life-coach', location: 'NAGPUR', ...over });
const award = (who, slug, at, over = {}) => ({ id: `${who}-${slug}`, vendor_id: who, badge_id: `b-${slug}`, assigned_at: at, revoked_at: null, ...over });

beforeEach(() => {
  tables.badges = [
    badge('reliable-host'), badge('linkedin-verified', { name: 'LinkedIn Verified' }),
    badge('vendor-of-the-month', { badge_type: 'manual' }), badge('brand-new'),
    badge('needs-improvement'), badge('team-member-of-meeticulous', { badge_type: 'manual' }),
    badge('secret', { is_negative: true }), badge('old', { status: 'archived' }),
  ];
  tables.categories = [{ slug: 'life-coach', label: 'Life Coach' }];
  tables.profiles = [
    host('asha'), host('ravi'), host('meera', { leaderboard_opt_out: true }), host('zoya'), host('kabir'),
    host('tithi'), host('guest1', { role: 'guest' }), host('banned1', { is_banned: true }), host('half', { onboarding_completed: false }),
  ];
  tables.vendor_badges = [
    award('ravi', 'linkedin-verified', '2026-12-02T10:00:00Z'),
    award('asha', 'linkedin-verified', '2026-11-04T10:00:00Z'),
    award('meera', 'linkedin-verified', '2026-12-01T10:00:00Z'),
    award('kabir', 'linkedin-verified', '2026-10-01T10:00:00Z', { revoked_at: '2026-10-02T10:00:00Z' }),
    ...['tithi', 'guest1', 'banned1', 'half'].map((u) => award(u, 'linkedin-verified', '2026-10-01T10:00:00Z')),
  ];
});

test('index: earnable public badges only, in page order, admin-made ones last', async () => {
  const { badges, groups } = await getBadgeIndex();
  expect(badges.map((b) => b.slug)).toEqual(['linkedin-verified', 'reliable-host', 'vendor-of-the-month', 'brand-new']);
  expect(badges[0]).toMatchObject({ holders: 3, manual: false, group: 'Trust' });
  expect(badges[3]).toMatchObject({ how: 'About brand-new', group: 'Milestones' });
  expect(groups).toEqual(['Trust', 'Quality', 'Milestones', 'Team picks']);
});

test('page: first to earn it is first; leaderboard opt-outs are listed; holders without a public page are not', async () => {
  const p = await getBadgePage('linkedin-verified');
  expect(p.holders.map((h) => [h.place, h.username])).toEqual([[1, 'asha'], [2, 'meera'], [3, 'ravi']]);
  expect(p.holders[0]).toMatchObject({ profession: 'Life Coach', city: 'Nagpur', earned_on: '4 Nov 2026' });
  expect(JSON.stringify(p)).not.toMatch(/onboarding_completed|is_banned|vendor_id|b-linkedin/);
});

test('hidden, negative, archived and unknown badges have no page', async () => {
  for (const s of ['needs-improvement', 'team-member-of-meeticulous', 'secret', 'old', 'nope']) {
    expect(await getBadgePage(s)).toBeNull();
  }
});

test('a page is indexed only from 5 holders, and the sitemap agrees', async () => {
  expect((await getBadgePage('linkedin-verified')).seo.robots).toBe('noindex,follow');
  expect(await indexableBadgePaths()).toEqual(['/badges']);
  tables.vendor_badges.push(award('zoya', 'linkedin-verified', '2026-12-03T10:00:00Z'), award('kabir', 'linkedin-verified', '2026-12-04T10:00:00Z', { id: 'again' }));
  expect((await getBadgePage('linkedin-verified')).seo.robots).toBe('index,follow');
  expect(await indexableBadgePaths()).toEqual(['/badges', '/badges/linkedin-verified']);
});

test('founder rulings 2026-12-17: reschedules are not cancellations, free bookings count', () => {
  const answer = (slug, q) => copyFor(badge(slug)).faqs.find((f) => q.test(f.q))?.a;
  expect(answer('reliable-host', /rescheduling/)).toMatch(/^No\./);
  expect(answer('hundred-bookings-club', /free bookings/)).toMatch(/^Yes\./);
});

describe('crawler HTML', () => {
  const app = express();
  app.get('/badges', ctrl.renderIndex);
  app.get('/badges/:slug', ctrl.renderPage);

  test('carries the same holders, title and canonical as the API, escaped', async () => {
    tables.profiles[0].name = '<b>Asha</b>';
    const { text } = await request(app).get('/badges/linkedin-verified').expect(200);
    const { seo } = await getBadgePage('linkedin-verified');
    expect(text).toContain(`<title>${seo.title}</title>`);
    expect(text).toContain(`<link rel="canonical" href="${seo.canonical}">`);
    expect(text).toContain('&lt;b&gt;Asha&lt;/b&gt;');
    expect(text).not.toContain('<b>Asha');
    expect(text.indexOf('/asha"')).toBeLessThan(text.indexOf('/meera"'));
    expect(text.match(/<h1>/g)).toHaveLength(1);
  });

  test('an unheld badge says its places are open; unknown and malformed slugs 404', async () => {
    const { text } = await request(app).get('/badges/reliable-host').expect(200);
    expect(text).toContain('All three places are open');
    await request(app).get('/badges/nope').expect(404);
    await request(app).get('/badges/%3Cscript%3E').expect(404);
    expect((await request(app).get('/badges').expect(200)).text).toContain('/badges/reliable-host');
  });
});
