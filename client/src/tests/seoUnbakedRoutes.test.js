// SEO audit S-7 (docs/seo-aeo-audit.md): public routes that served the bare SPA shell or
// were indexable-but-thin. Guards the three fixes so a later edit can't silently undo them:
//   1. /agents + /how-it-works are baked by prerender.mjs AND listed in the pages sitemap.
//   2. Hub / shortcut URLs with no page of their own 301 at the edge (vercel.json).
//   3. Promo / hand-written pages keep rendering but carry robots="noindex,follow".
import fs from 'fs';
import path from 'path';

const read = (p) => fs.readFileSync(path.resolve(__dirname, p), 'utf8');
const vercel = JSON.parse(read('../../vercel.json'));
const prerender = read('../../scripts/prerender.mjs');
const sitemap = read('../../../server/services/sitemapService.js');

describe('S-7: baked + sitemapped', () => {
  it.each(['/how-it-works', '/agents', '/security', '/features', '/features/cancellations-and-refunds'])('%s is prerendered and in sitemap STATIC_ROUTES', (route) => {
    expect(prerender).toContain(`'${route}',`);
    expect(sitemap).toMatch(new RegExp(`path: '${route}',`));
  });

  it('/how-it-works has exactly one H1', () => {
    const src = read('../pages/howitworks-v2/components/howItWorks/ProcessOverview.jsx')
      + read('../pages/HowItWorks.jsx');
    expect(src.match(/<h1[\s>]/g)).toHaveLength(1);
  });
});

describe('S-7: edge redirects', () => {
  const to = (source) => vercel.redirects.find((r) => r.source === source);

  it.each([
    ['/for', '/solutions'],
    ['/get-in-touch', '/contact'],
    ['/register', '/become-a-host'],
    ['/my-bookings', '/user/my-bookings'],
    ['/profile', '/user/profile'],
    ['/reviews', '/user/reviews'],
    ['/loyalty', '/user/loyalty'],
  ])('%s → %s (301)', (source, destination) => {
    expect(to(source)).toMatchObject({ destination, statusCode: 301 });
  });

  it('hub redirects are exact-match: /features/* and /for/* children are not shadowed', () => {
    const shadowing = vercel.redirects.filter((r) => /^\/(features|for)\/:/.test(r.source));
    expect(shadowing).toEqual([]);
  });
});

describe('S-7: noindex,follow on thin / promo pages', () => {
  it.each([
    '../pages/Opening.jsx',
    '../pages/Inaugurators.jsx',
    '../pages/community/CommunityTeam.jsx',
    // /community/tithi and /agent-tithi are one page; the other is /community/sndatarkar
    '../pages/community/ContributorTithi.jsx',
    '../components/community/ContributorProfile.jsx',
  ])('%s', (file) => {
    expect(read(file)).toContain('robots="noindex,follow"');
  });
});
