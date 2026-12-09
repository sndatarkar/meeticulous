// Moments: client/src/data/moments.js is the live list; server sitemapService.js
// mirrors it by hand (CJS can't import the ESM data file). They drifted on 2026-11-13
// (FIFA moment swapped for Diwali) and the sitemap kept a dead URL that served the
// unbaked SPA shell. Also guard that no edge redirect shadows a live moment.
import fs from 'fs';
import path from 'path';
import { MOMENTS } from '../data/moments.js';

const vercel = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../vercel.json'), 'utf8'));
const sitemapSrc = fs.readFileSync(path.resolve(__dirname, '../../../server/services/sitemapService.js'), 'utf8');
const sitemapSlugs = JSON.parse(
  sitemapSrc.match(/const MOMENT_SLUGS = (\[[^\]]*\]);/)[1].replace(/'/g, '"'),
);
const liveSlugs = MOMENTS.map((m) => m.slug);

describe('moments: sitemap mirror + redirects', () => {
  it('sitemapService MOMENT_SLUGS matches moments.js', () => {
    expect([...sitemapSlugs].sort()).toEqual([...liveSlugs].sort());
  });

  it.each(liveSlugs)('/moments/%s is not redirected', (slug) => {
    expect(vercel.redirects.some((r) => r.source === `/moments/${slug}`)).toBe(false);
  });
});
