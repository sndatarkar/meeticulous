/**
 * stampOgHeads.mjs — Zero-Puppeteer static <head> OG tag stamper (<0.2s).
 *
 * When a build skips Puppeteer prerendering (`npm run build:no-prerender` or a
 * route skipped by the prerender budget), this pure-Node script clones
 * `dist/spa-shell.html` for every static sitemap route that does not already
 * have a baked `dist/<route>/index.html`, replacing the generic site-wide
 * `<title>`, `<meta name="description">`, `og:*`, `twitter:*`, and `<link rel="canonical">`
 * with the route's exact metadata and `1200x630` `/og/<card>.jpg` card from
 * `src/config/ogManifest.js`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../src/pages/features/featureData.js';
import { HELP_SLUGS } from '../src/content/helpDocsList.js';
import { MOMENTS } from '../src/data/moments.js';
import { RELEASES } from '../src/data/changelog.js';
import { GLOSSARY_SLUGS } from '../src/data/glossaryData.js';
import { OG_CARDS, resolveStaticOgMeta } from '../src/config/ogManifest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'dist');
const shellPath = fs.existsSync(path.join(DIST, 'spa-shell.html'))
  ? path.join(DIST, 'spa-shell.html')
  : path.join(DIST, 'index.html');

if (!fs.existsSync(shellPath)) {
  throw new Error(`[stampOgHeads] ${shellPath} not found — run \`vite build\` first.`);
}

if (!fs.existsSync(path.join(DIST, 'spa-shell.html'))) {
  fs.copyFileSync(path.join(DIST, 'index.html'), path.join(DIST, 'spa-shell.html'));
}

const bareShell = fs.readFileSync(path.join(DIST, 'spa-shell.html'), 'utf8');

const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function stampShellWithOg(shellHtml, meta) {
  const t = esc(meta.title);
  const d = esc(meta.description);
  const img = esc(meta.image);
  const url = esc(meta.canonical);

  let html = shellHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${d}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${t}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${d}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${img}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${t}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${d}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${img}" />`);

  if (!html.includes('rel="canonical"')) {
    html = html.replace(
      /<meta\s+property="og:type"/,
      `<link rel="canonical" href="${url}" />\n    <meta property="og:url" content="${url}" />\n    <meta property="og:type"`,
    );
  }
  return html;
}

const forRoutes = Object.keys(OG_CARDS)
  .filter((k) => k.startsWith('for-'))
  .map((k) => `/for/${k.slice(4)}`);

const ALL_STATIC_ROUTES = [
  '/',
  '/pricing', '/appointment-booking-software', '/how-it-works', '/become-a-host',
  '/enterprise', '/explore', '/explore/services', '/explore/hosts', '/explore/courses', '/explore/products',
  '/agents', '/agent-tithi', '/solutions', '/services', '/compare',
  '/compare/calendly-alternative', '/compare/topmate-alternative', '/compare/bookasloth-vs-meeticulous',
  '/compare/setmore-alternative', '/compare/acuity-alternative', '/compare/simplybook-alternative', '/compare/zoho-bookings-alternative',
  '/compare/cal-com-alternative', '/compare/tidycal-alternative',
  ...FEATURES.map((f) => `/features/${f.slug}`),
  ...forRoutes,
  '/tools', '/earnings-calculator', '/tools/no-show-cost-calculator', '/tools/gst-calculator', '/templates',
  '/glossary', ...GLOSSARY_SLUGS.map((s) => `/glossary/${s}`),
  '/help', '/help/docs', ...HELP_SLUGS.map((s) => `/help/docs/${s}`), '/support',
  '/blog', '/about', '/careers', '/careers/digital-marketeer', '/careers/mern-stack-developer', '/careers/sales-associate',
  '/wall-of-love', '/press', '/stats', '/newsletter', '/contact', '/report-a-bug',
  '/changelog', ...RELEASES.map((r) => `/changelog/${r.version}`),
  '/moments', ...MOMENTS.map((m) => `/moments/${m.slug}`),
  '/opening', '/inaugurators',
  '/privacy', '/terms', '/refund', '/guest-terms', '/host-agreement', '/host-fees',
  '/leaderboard',
];

let stamped = 0;
let keptBaked = 0;

for (const route of ALL_STATIC_ROUTES) {
  const meta = resolveStaticOgMeta(route);
  if (!meta) continue;
  const outPath = route === '/' ? path.join(DIST, 'index.html') : path.join(DIST, route.slice(1), 'index.html');
  if (fs.existsSync(outPath)) {
    const existing = fs.readFileSync(outPath, 'utf8');
    // Never overwrite a full prerendered page (non-empty #root)
    if (!existing.includes('<div id="root"></div>')) {
      keptBaked++;
      continue;
    }
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, stampShellWithOg(bareShell, meta), 'utf8');
  stamped++;
}

console.log(`[stampOgHeads] Stamped ${stamped} static <head> OG shells (${keptBaked} baked pages preserved).`);
