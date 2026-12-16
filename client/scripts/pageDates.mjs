#!/usr/bin/env node
// Real "last changed" dates for the public marketing routes (readiness 2026-12-10, P1).
//
// For every plain `<Route path="…" element={<Page />} />` (text props allowed) in src/App.jsx: the newest
// git commit date of the page's file plus the content files it imports directly
// (its own pages/<section>/ folder, or a data/ or content/ folder). Feeds the sitemap <lastmod>
// (server/services/sitemapService.js) and the visible "Updated" byline
// (src/data/pageReviews.js). Never the build clock: that stamped 121 URLs "today".
//
// Committed output, because neither runtime has git history (Vercel builds remotely,
// Render ships no .git, CI checks out depth 1). Re-run after editing a public page:
//   node scripts/pageDates.mjs --write     (from client/)
// A stale file only ever UNDER-states freshness, never fakes it.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(CLIENT, 'src');
const OUT = [path.join(SRC, 'data', 'pageDates.json'), path.join(CLIENT, '..', 'server', 'config', 'pageDates.json')];

const app = readFileSync(path.join(SRC, 'App.jsx'), 'utf8');

// Component name -> module path, from lazy() and static imports.
const modOf = {};
for (const m of app.matchAll(/const\s+(\w+)\s*=\s*lazy\(\s*\(\)\s*=>\s*import\(\s*['"](\.[^'"]+)['"]/g)) modOf[m[1]] = m[2];
for (const m of app.matchAll(/^import\s+(\w+)\s+from\s+['"](\.[^'"]+)['"]/gm)) modOf[m[1]] ??= m[2];

const resolveFile = (fromDir, spec) => {
  const base = path.resolve(fromDir, spec);
  return ['', '.jsx', '.js', '/index.jsx', '/index.js'].map((e) => base + e).find((f) => statSync(f, { throwIfNoEntry: false })?.isFile());
};

// The page file + content it imports directly: siblings, data/, content/.
const sourcesOf = (file) => {
  const dir = path.dirname(file);
  const files = [file];
  for (const m of readFileSync(file, 'utf8').matchAll(/^import[^'"]*['"](\.[^'"]+)['"]/gm)) {
    const f = resolveFile(dir, m[1]);
    if (!f || !/\.(jsx?|json)$/.test(f)) continue;
    // Siblings only inside a page's own folder (pages/for/…): every file in pages/
    // is a sibling of every other there, e.g. ErrorPage, which is not content.
    const sibling = path.dirname(f) === dir && dir !== path.join(SRC, 'pages');
    if (sibling || /[\\/](data|content)[\\/]/.test(path.relative(SRC, f))) files.push(f);
  }
  return files;
};

const dateCache = {};
const gitDate = (f) => (dateCache[f] ??= execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { cwd: CLIENT }).toString().trim());

const dates = {};
for (const m of app.matchAll(/<Route\s+path="([^"*]+)"\s+element=\{<(\w+)(?:\s+\w+="[^"]*")*\s*\/>\}/g)) {
  const [, route, comp] = m;
  const file = modOf[comp] && resolveFile(SRC, modOf[comp]);
  // Skip '/:username…': host pages date from the DB, and as a pattern it would
  // swallow every '/section/slug' path in the consumers' matchers.
  if (!file || dates[route] || route.startsWith('/:')) continue;
  const newest = sourcesOf(file).map(gitDate).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop();
  if (newest) dates[route] = newest;
}

const json = `${JSON.stringify(Object.fromEntries(Object.entries(dates).sort()), null, 2)}\n`;
if (process.argv.includes('--write')) {
  for (const f of OUT) writeFileSync(f, json);
  console.log(`pageDates: ${Object.keys(dates).length} routes -> ${OUT.map((f) => path.relative(path.join(CLIENT, '..'), f)).join(', ')}`);
} else {
  process.stdout.write(json);
}
