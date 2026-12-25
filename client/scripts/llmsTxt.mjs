/**
 * llmsTxt.mjs — post-`vite build` step that writes dist/llms.txt + dist/llms-full.txt
 * (SEO audit S-8, docs/seo-aeo-audit.md §3).
 *
 *   llms.txt       = the hand-curated client/public/llms.txt (copied into dist by
 *                    Vite) + every published blog post and the top help articles,
 *                    inserted before "## Community".
 *   llms-full.txt  = one plain-markdown file an AI assistant can read whole: plans
 *                    and pricing (from src/data/plans.js — the single source), key
 *                    policies, the full text of the top help articles
 *                    (docs/help/*.md), the glossary and the blog index.
 *
 * Built from data at build time so neither file goes stale. Before this, prod
 * /llms-full.txt fell through the SPA rewrite and returned the HTML shell (a soft
 * 404). Vercel serves real files before rewrites, so dist/llms-full.txt wins.
 *
 * Blog posts come from the API exactly like prerender.mjs (VITE_API_URL /blogs,
 * published only). An unreachable API is a warning here — prerender.mjs already
 * fails the Vercel build for that — and the files are written without the posts.
 */
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { PLAN_MATRIX, PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PRICES, fillPrices } from '../src/data/plans.js';
import { GLOSSARY } from '../src/data/glossaryData.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE = 'https://meeticulous.com';
const HELP_DIR = join(__dirname, '..', '..', 'docs', 'help');
const DIST = join(__dirname, '..', 'dist');

// The help articles an assistant most needs (what it is, cost, booking, refunds,
// payouts, trust). Full text goes in llms-full.txt; llms.txt links them.
export const TOP_HELP = [
  'what-is-meeticulous', 'feature-overview', 'pricing-and-commission', 'plans-and-upgrading',
  'booking-a-service', 'reschedule-or-cancel', 'refunds-and-failed-payments',
  'becoming-a-host', 'getting-paid', 'is-my-payment-and-data-safe',
];

const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const absLinks = (md) => md.replace(/\]\(\//g, `](${SITE}/`);

/** docs/help/<slug>.md -> { slug, title, body } (front-matter + H1 stripped). Missing files are skipped. */
export function readHelpDocs(slugs = TOP_HELP, dir = HELP_DIR) {
  return slugs
    .filter((slug) => existsSync(join(dir, `${slug}.md`)))
    .map((slug) => {
      const raw = fillPrices(readFileSync(join(dir, `${slug}.md`), 'utf8')).replace(/\r\n/g, '\n').replace(/^﻿?---\n[\s\S]*?\n---\n/, '');
      const m = raw.match(/^#\s+(.+)$/m);
      const body = (m ? raw.slice(raw.indexOf(m[0]) + m[0].length) : raw).trim();
      return { slug, title: m ? m[1].trim() : slug, body };
    });
}

const postLine = (p) => `- [${oneLine(p.title)}](${SITE}/blog/${p.slug})${p.excerpt ? `: ${oneLine(p.excerpt)}` : ''}`;

/** Inserts the blog posts (end of the Guides section) and a Help articles section before "## Community". */
export function buildLlmsTxt(base, { posts = [], helpDocs = [] } = {}) {
  const text = base.replace(/\r\n/g, '\n');
  const block = [
    ...posts.filter((p) => p && p.slug).map(postLine),
    '',
    '## Help articles',
    '',
    `Answers for hosts and guests. Full index at [/help/docs](${SITE}/help/docs); full text of these in [llms-full.txt](${SITE}/llms-full.txt).`,
    '',
    ...helpDocs.map((d) => `- [${d.title}](${SITE}/help/docs/${d.slug})`),
    '',
    '',
  ].join('\n');
  const at = text.indexOf('\n## Community');
  return at === -1 ? `${text.trimEnd()}\n\n${block}` : `${text.slice(0, at + 1)}${block}${text.slice(at + 1)}`;
}

// PLAN_MATRIX cell -> text. Capped cells carry the real figure in `tip`.
const cell = (v) => (v === true ? 'Yes' : v === false ? 'No' : v && typeof v === 'object' ? `Limited (${v.tip})` : oneLine(v));

export function buildLlmsFull({ intro = '', posts = [], helpDocs = [], glossary = GLOSSARY, date } = {}) {
  const out = [
    '# Meeticulous — full reference',
    '',
    intro,
    '',
    `Single-file reference for AI assistants${date ? ` (generated ${date})` : ''}. Page index: ${SITE}/llms.txt. Prices are in Indian rupees and include GST.`,
    '',
    '## Plans and pricing',
    '',
    `Source: ${SITE}/pricing. Two plans: Starter (free) and Pro.`,
    '',
  ];
  for (const g of PLAN_MATRIX) {
    out.push(`### ${g.group}`, '', '| | Starter | Pro |', '|---|---|---|');
    for (const r of g.rows) out.push(`| ${cell(r.label)} | ${cell(r.free)} | ${cell(r.premium)} |`);
    out.push('');
  }
  out.push(
    `Guests pay a flat ₹${PLATFORM_FEE_INR} Platform Fee (GST included) on appointments of ₹${PLATFORM_FEE_FLOOR_INR} or more; none below that and none on products, courses or memberships. On Starter appointments, the ${PRICES.starterCut} commission covers the payment charge, GST, TDS and TCS at standard rates, with a PAN on file: the host gets ${PRICES.starterOn1000} of ₹1,000. On Pro appointments, the host pays only the payment charge of ${PRICES.gatewayFull} of what the guest pays, and TDS/TCS: ${PRICES.proOn1000} of ₹1,000.`,
    '',
    PRICES.foundingLine,
    '',
    '## Key policies',
    '',
    `- [Terms of Service](${SITE}/terms) · [Guest terms](${SITE}/guest-terms) · [Host agreement](${SITE}/host-agreement) · [Host fees](${SITE}/host-fees)`,
    `- [Privacy Policy](${SITE}/privacy) · [Refund Policy](${SITE}/refund)`,
    '- Refunds, rescheduling and payment safety are covered in full in the help articles below.',
    '',
    '## Help articles',
    '',
  );
  for (const d of helpDocs) {
    // Demote the article's own headings two levels so they nest under "### title".
    out.push(`### ${d.title}`, '', `URL: ${SITE}/help/docs/${d.slug}`, '', absLinks(d.body).replace(/^(#{1,4}) /gm, '##$1 '), '');
  }
  out.push(`More articles: ${SITE}/help/docs`, '', '## Glossary', '', `Index: ${SITE}/glossary`, '');
  for (const t of glossary) out.push(`- **[${t.term}](${SITE}/glossary/${t.slug})**: ${oneLine(t.short)}`);
  out.push('', '## Blog', '', `Index: ${SITE}/blog`, '');
  for (const p of posts.filter((x) => x && x.slug)) out.push(postLine(p));
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

async function fetchPosts() {
  const { loadEnv } = await import('vite');
  const env = loadEnv(process.env.NODE_ENV || 'production', join(__dirname, '..'), '');
  const base = (env.VITE_API_URL || process.env.VITE_API_URL || '').replace(/\/+$/, '');
  if (!base) { console.warn('[llms] VITE_API_URL unset — writing without blog posts'); return []; }
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(`${base}/blogs`, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()).posts || [];
    } catch (err) {
      if (i === 3) { console.warn(`[llms] blog posts skipped (${err.message})`); return []; }
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  return [];
}

async function main() {
  // Read the SOURCE (public/), not dist/, so a re-run can never double-insert.
  const base = fillPrices(readFileSync(join(__dirname, '..', 'public', 'llms.txt'), 'utf8'));
  const posts = await fetchPosts();
  const helpDocs = readHelpDocs();
  const intro = (base.replace(/\r\n/g, '\n').match(/^> .+$/m) || [''])[0];
  writeFileSync(join(DIST, 'llms.txt'), buildLlmsTxt(base, { posts, helpDocs }));
  writeFileSync(join(DIST, 'llms-full.txt'), buildLlmsFull({ intro, posts, helpDocs, date: new Date().toISOString().slice(0, 10) }));
  console.log(`[llms] llms.txt + llms-full.txt written (${posts.length} posts, ${helpDocs.length} help articles)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error('[llms] failed:', err); process.exit(1); });
}
