// SEO audit M-3 guard: every /for/* page keeps a SERP-safe meta title (<= 60 chars
// incl. the " | Meeticulous" suffix) and description (120-160 chars). Covers the
// data-driven catch-all (v1 + v2 data files) and the bespoke pages, whose
// `const seo = { title, description }` literal is read from source.
import { describe, test, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PROFESSION_LANDING } from '../professionLandingData.js';
import { V2_LANDING } from '../professionLandingV2Data.js';
import { resolvePrices } from '../../../__tests__/helpers/priceText';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const entries = [
  ...Object.entries(PROFESSION_LANDING).map(([k, v]) => [`v1:${k}`, v.seo.title, v.seo.description]),
  ...Object.entries(V2_LANDING).map(([k, v]) => [`v2:${k}`, v.seo.title, v.seo.description]),
];
const bespoke = fs.readdirSync(dir).filter((f) => f.endsWith('.jsx')).flatMap((f) => {
  const m = resolvePrices(fs.readFileSync(path.join(dir, f), 'utf8'))
    .match(/const seo = \{\s*title: '(.*?)',\s*description:\s*['`](.*?)['`],\s*keywords/s);
  return m ? [[`page:${f}`, m[1], m[2]]] : [];
});
entries.push(...bespoke);

describe('/for/* meta length', () => {
  test('finds the data entries and the bespoke pages', () => {
    expect(bespoke.length).toBeGreaterThanOrEqual(19);
    expect(entries.length).toBeGreaterThanOrEqual(41);
  });

  test.each(entries)('%s title <= 60, description 120-160', (_id, title, description) => {
    expect(title.length).toBeLessThanOrEqual(60);
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
  });
});
