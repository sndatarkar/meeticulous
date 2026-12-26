import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// Founder, 2026-12-24 and 2026-12-25: no italic text anywhere on the site. The second half of a
// headline stands out by colour (rose, or pink on maroon), or by <HeadlineFlow> on a public page.
const SRC = path.resolve(process.cwd(), 'src');
const OK = {
  'components/common/Markdown.jsx': 'members can write *emphasis* themselves',
  'components/dashboard/ListingFields.jsx': 'the editor’s own italic button',
  'components/home/IntegrationsMarquee.jsx': 'UPI’s own slanted mark',
  'styles/fonts.css': 'defines the face the brand tokens name; nothing draws with it',
  'styles/brand.css': 'generated copy of the design-system tokens',
};
// These draw <em> as a small upright label: their stylesheet sets font-style: normal.
const UPRIGHT_EM = ['components/loaders/MeeticulousLoader.jsx', 'components/profile/MembershipCheckout.jsx', 'components/profile/ProfileTabs.jsx',
  'pages/ServiceBooking.jsx', 'pages/compare/calcom/BookingDemo.jsx', 'pages/compare/setmore/Intro.jsx', 'pages/compare/setmore/SwitchSteps.jsx',
  'pages/links/Links.jsx', 'pages/upgrade/PlanCheckout.jsx'];

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
  const p = path.join(dir, f.name);
  if (f.isDirectory()) return /^(__tests__|tests)$/.test(f.name) ? [] : files(p);
  return /\.(jsx?|css)$/.test(f.name) && !/\.test\./.test(f.name) ? [p] : [];
});
const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('no italic text', () => {
  it('no file sets italic or the old serif accent', () => {
    const bad = files(SRC).flatMap((p) => {
      const rel = path.relative(SRC, p).replaceAll('\\', '/');
      if (OK[rel]) return [];
      const src = noComments(fs.readFileSync(p, 'utf8'));
      const hits = src.match(/(?<!not-)\bitalic\b|\bfont-serif\b|--font-script|Instrument Serif/g) || [];
      if (/<em>/.test(src) && !UPRIGHT_EM.includes(rel)) hits.push('<em>');
      return hits.length ? [`${rel}: ${[...new Set(hits)].join(', ')}`] : [];
    });
    expect(bad, 'Use the normal display font; let colour carry the accent (BRAND_RULES.md, "Type").').toEqual([]);
  });

  it('the link-preview images are drawn upright too', () => {
    const src = fs.readFileSync(path.resolve(SRC, '../scripts/generateOgCards.mjs'), 'utf8');
    expect(src.match(/\bitalic\b|Instrument Serif/g) || []).toEqual([]);
  });
});
