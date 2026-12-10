#!/usr/bin/env node
/**
 * PageSpeed Insights check — only for pages whose content changed.
 *
 *   node --env-file=.env scripts/psiCheck.mjs                 # changed pages (vs state file) + ALWAYS list
 *   node --env-file=.env scripts/psiCheck.mjs <url> [url…]    # just these URLs
 *   flags: --state=<file> (default .psi-state.json)  --desktop  --all (ignore state, check every sitemap page)
 *
 * "Changed" = the visible text of the baked HTML differs from the last run. Script/style
 * tags are stripped first, so a new JS bundle hash alone does not count as a change —
 * bundle-wide regressions are caught by the ALWAYS pages, which run every time.
 * ponytail: only sitemap-pages + sitemap-blog are diffed (baked HTML). Host/service pages
 * are SPA shells for normal UAs, so their text never changes here; add them if needed.
 *
 * Needs PSI_API_KEY (Google Cloud key restricted to the PageSpeed Insights API).
 * Exits 1 when any checked page misses a threshold. Writes a markdown table to
 * $GITHUB_STEP_SUMMARY when present.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';

const SITE = 'https://meeticulous.com';
const SITEMAPS = ['/sitemap-pages.xml', '/sitemap-blog.xml'];
const ALWAYS = ['/', '/pricing', '/blog/get-started-with-meeticulous'];
// Gate. Mobile performance is the hard one for a React SPA; the rest should stay near 100.
export const MIN = { performance: 80, seo: 95, accessibility: 95, 'best-practices': 90 };

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => (args.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1] || d;
const explicit = args.filter((a) => !a.startsWith('--'));
const stateFile = opt('state', '.psi-state.json');
const strategies = flag('desktop') ? ['mobile', 'desktop'] : ['mobile'];

export function pageText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<link[^>]*>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const sha = (s) => createHash('sha1').update(s).digest('hex');

async function sitemapUrls() {
  const out = [];
  for (const sm of SITEMAPS) {
    const xml = await (await fetch(SITE + sm)).text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) out.push(m[1]);
  }
  return out;
}

async function pool(items, n, fn) {
  const res = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; res[k] = await fn(items[k]); }
  }));
  return res;
}

async function changedPages() {
  const prev = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
  const urls = await sitemapUrls();
  const next = {};
  const changed = [];
  await pool(urls, 6, async (u) => {
    try {
      const r = await fetch(u);
      if (!r.ok) return;
      const h = sha(pageText(await r.text()));
      next[u] = h;
      if (flag('all') || prev[u] !== h) changed.push(u);
    } catch { /* network blip: keep old hash so it is retried next run */ if (prev[u]) next[u] = prev[u]; }
  });
  return { changed, next, firstRun: !Object.keys(prev).length };
}

async function psi(url, strategy) {
  const q = new URLSearchParams({ url, strategy, key: process.env.PSI_API_KEY });
  for (const c of Object.keys(MIN)) q.append('category', c);
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`);
    const j = await r.json();
    if (j.error) { if (attempt) return { url, strategy, error: j.error.message.slice(0, 120) }; continue; }
    const lh = j.lighthouseResult;
    const scores = Object.fromEntries(Object.entries(lh.categories).map(([k, v]) => [k, Math.round(v.score * 100)]));
    const a = lh.audits;
    const fails = Object.entries(MIN).filter(([k, min]) => scores[k] < min).map(([k]) => k);
    // Top fixes: failing audits with the biggest estimated savings, else lowest score.
    const fixes = Object.values(a)
      .filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== 'informative' && x.scoreDisplayMode !== 'notApplicable')
      .sort((x, y) => (y.metricSavings?.LCP || 0) - (x.metricSavings?.LCP || 0) || x.score - y.score)
      .slice(0, 3).map((x) => x.title);
    return {
      url, strategy, scores, fails, fixes,
      lcp: a['largest-contentful-paint']?.displayValue, cls: a['cumulative-layout-shift']?.displayValue,
      tbt: a['total-blocking-time']?.displayValue, field: j.loadingExperience?.overall_category || '—',
    };
  }
}

async function main() {
  if (!process.env.PSI_API_KEY) { console.error('PSI_API_KEY not set'); process.exit(2); }
  let targets = explicit.map((u) => (u.startsWith('http') ? u : SITE + u));
  let state = null;
  if (!targets.length) {
    const { changed, next, firstRun } = await changedPages();
    state = next;
    // First run only records a baseline — otherwise it would PSI all ~180 pages at once.
    targets = [...new Set([...ALWAYS.map((p) => SITE + p), ...(firstRun && !flag('all') ? [] : changed)])];
    console.log(`${changed.length} changed page(s)${firstRun ? ' (first run: baseline recorded, not checked)' : ''}; checking ${targets.length}.`);
  }
  const jobs = targets.flatMap((u) => strategies.map((s) => [u, s]));
  const results = await pool(jobs, 3, ([u, s]) => psi(u, s));

  const rows = results.map((r) => r.error
    ? `| ${r.url.replace(SITE, '') || '/'} | ${r.strategy} | error: ${r.error} |||||| |`
    : `| ${r.url.replace(SITE, '') || '/'} | ${r.strategy} | ${['performance', 'seo', 'accessibility', 'best-practices'].map((k) => (r.fails.includes(k) ? `**${r.scores[k]}** ❌` : r.scores[k])).join(' | ')} | ${r.lcp} / ${r.cls} / ${r.tbt} | ${r.field} | ${r.fixes.join('; ')} |`);
  const md = [
    `### PageSpeed (gate: perf ≥${MIN.performance}, SEO ≥${MIN.seo}, a11y ≥${MIN.accessibility}, BP ≥${MIN['best-practices']})`,
    '| Page | Device | Perf | SEO | A11y | BP | LCP / CLS / TBT | Real users | Top fixes |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  if (state) writeFileSync(stateFile, JSON.stringify(state));

  const failed = results.filter((r) => r.error || r.fails.length);
  if (failed.length) { console.error(`${failed.length} check(s) below gate.`); process.exit(1); }
}

if (process.argv[1]?.endsWith('psiCheck.mjs')) main();
