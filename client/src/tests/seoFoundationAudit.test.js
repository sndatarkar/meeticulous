/**
 * seoFoundationAudit.test.js — Automated regression checks for Meeticulous's
 * core technical SEO, indexing, crawler, metadata, and AI-visibility invariants.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { fillPrices, FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from '../data/plans.js';
import { resolvePrices } from '../__tests__/helpers/priceText';

const ROOT = path.resolve(__dirname, '../../..');
const CLIENT = path.join(ROOT, 'client');
const SERVER = path.join(ROOT, 'server');
const read = (abs) => fs.readFileSync(abs, 'utf8');

describe('Prerender & SPA shell integrity', () => {
  const indexHtml = read(path.join(CLIENT, 'index.html'));

  it('omits hardcoded canonical and og:url in client/index.html (prevents SPA-shell canonical poisoning)', () => {
    expect(indexHtml).not.toMatch(/<link[^>]+rel=["']canonical["']/i);
    expect(indexHtml).not.toMatch(/<meta[^>]+property=["']og:url["']/i);
  });

  it('marks /spa-shell.html and /embed/* as X-Robots-Tag: noindex in client/vercel.json', () => {
    const vercel = JSON.parse(read(path.join(CLIENT, 'vercel.json')));
    const hasNoindexHeader = (src) =>
      vercel.headers.some(
        (h) => h.source === src && h.headers.some((x) => x.key === 'X-Robots-Tag' && x.value === 'noindex'),
      );
    expect(hasNoindexHeader('/spa-shell.html')).toBe(true);
    expect(hasNoindexHeader('/embed/(.*)')).toBe(true);
  });
});

describe('robots.txt private-path and crawler governance', () => {
  const robots = read(path.join(CLIENT, 'public/robots.txt')).replace(/\r\n/g, '\n');

  it('blocks private and funnel paths', () => {
    for (const p of ['/admin', '/super-dashboard', '/backstage', '/dashboard', '/user/', '/vendor-register', '/login', '/*/booking/']) {
      expect(robots).toContain(`Disallow: ${p}\n`);
    }
  });

  // A Disallow hides the page's own noindex from Google (reverted once in 08797c64).
  it('never Disallows a page that relies on noindex', () => {
    for (const p of ['/manage-booking', '/host-lab', '/embed', '/invite', '/presentation', '/unsubscribe', '/submit-review', '/report-a-bug', '/community/alerts', '/community/new', '/*/checkout', '/*/enrolled']) {
      expect(robots).not.toContain(`Disallow: ${p}`);
    }
  });

  it('declares the canonical XML sitemap index URL', () => {
    expect(robots).toContain('Sitemap: https://meeticulous.com/sitemap.xml');
  });
});

describe('Noindex protection on non-indexable pages', () => {
  const noindexPages = [
    'src/pages/ServiceBooking.jsx',
    'src/pages/AdminLogin.jsx',
    'src/pages/hostlab/HostLab.jsx',
    'src/pages/ManageBooking.jsx',
    'src/pages/InviteLanding.jsx',
    'src/pages/ProductCheckout.jsx',
    'src/pages/UnifiedLogin.jsx',
    'src/pages/ForgotPassword.jsx',
    'src/pages/ResetPassword.jsx',
    'src/pages/CourseCheckout.jsx',
    'src/pages/CourseEnrolled.jsx',
    'src/pages/presentation/Presentation.jsx',
    'src/components/error/ErrorLayout.jsx',
  ];

  it.each(noindexPages)('%s renders a noindex robots directive', (relPath) => {
    const src = read(path.join(CLIENT, relPath));
    expect(src).toMatch(/robots=["']noindex/);
  });
});

describe('Sitemap STATIC_ROUTES hygiene', () => {
  const sitemapSrc = read(path.join(SERVER, 'services/sitemapService.js'));
  const staticPaths = [...sitemapSrc.matchAll(/path:\s*'([^']+)'/g)].map((m) => m[1]);

  it('contains no private, auth, admin, checkout, or prototype routes', () => {
    const forbidden = /^\/(admin|super-dashboard|backstage|dashboard|user|login|signup|vendor-register|manage-booking|host-lab|preview|embed|search|opening|inaugurators)/;
    const bad = staticPaths.filter((p) => forbidden.test(p));
    expect(bad).toEqual([]);
  });

  it('uses consistent non-trailing-slash paths (except root /)', () => {
    const bad = staticPaths.filter((p) => p !== '/' && p.endsWith('/'));
    expect(bad).toEqual([]);
  });

  it('has no duplicate static paths', () => {
    expect(new Set(staticPaths).size).toBe(staticPaths.length);
  });

  it('keeps HELP_DOC_SLUGS, GLOSSARY_SLUGS, MOMENT_SLUGS, JOB_SLUGS, and /for/* in lockstep with client sources', () => {
    const extractArr = (src, name) => {
      const m = src.match(new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`));
      return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort() : [];
    };
    const helpClient = [...read(path.join(CLIENT, 'src/content/helpDocsList.js')).matchAll(/slug:\s*'([^']+)'/g)].map((m) => m[1]).sort();
    expect(extractArr(sitemapSrc, 'HELP_DOC_SLUGS')).toEqual(helpClient);

    const glossClient = [...read(path.join(CLIENT, 'src/data/glossaryData.js')).matchAll(/slug:\s*'([^']+)'/g)].map((m) => m[1]).sort();
    expect(extractArr(sitemapSrc, 'GLOSSARY_SLUGS')).toEqual(glossClient);

    const momClient = [...read(path.join(CLIENT, 'src/data/moments.js')).matchAll(/slug:\s*'([^']+)'/g)].map((m) => m[1]).sort();
    expect(extractArr(sitemapSrc, 'MOMENT_SLUGS')).toEqual(momClient);

    const carClient = [...read(path.join(CLIENT, 'src/components/careers/careersContent.js')).matchAll(/slug:\s*'([^']+)'[\s\S]*?status:\s*'(open|closed)'/g)].filter((m) => m[2] === 'open').map((m) => m[1]).sort();
    expect(extractArr(sitemapSrc, 'JOB_SLUGS')).toEqual(carClient);

    const sitemapFor = [...sitemapSrc.matchAll(/path:\s*'(\/for\/[^']+)'/g)].map((m) => m[1]).sort();
    const prerenderFor = [...read(path.join(CLIENT, 'scripts/prerender.mjs')).matchAll(/'(\/for\/[^']+)'/g)].map((m) => m[1]).sort();
    expect(sitemapFor).toEqual(prerenderFor);
  });
});

describe('Middleware & internal-link hygiene', () => {
  it('keeps middleware.js AI_BOT_RE 100% synced with robots.txt named AI agents', () => {
    const mw = read(path.join(CLIENT, 'middleware.js'));
    const robots = read(path.join(CLIENT, 'public/robots.txt'));
    const mwAgents = (mw.match(/AI_BOT_RE\s*=\s*\/([^/]+)\//)?.[1] || '').split('|').sort();
    const robotAgents = [...robots.matchAll(/^User-agent:\s*(\S+)/gm)].map((m) => m[1]).filter((a) => a !== '*').sort();
    expect(mwAgents).toEqual(robotAgents);
  });

  it('has zero internal links on /compare/* pages pointing to retired /blog/* or /lp/* redirect hops', () => {
    const vercel = JSON.parse(read(path.join(CLIENT, 'vercel.json')));
    const redirectSources = new Set(vercel.redirects.filter((r) => !r.has && !r.source.includes(':')).map((r) => r.source));
    const compareDir = path.join(CLIENT, 'src/pages/compare');
    const hits = [];
    for (const file of fs.readdirSync(compareDir).filter((f) => f.endsWith('.jsx'))) {
      const txt = read(path.join(compareDir, file));
      for (const m of txt.matchAll(/(?:to|href)=["'](\/[a-z0-9\-\/]+)["']/gi)) {
        const target = m[1].replace(/\/+$/, '') || '/';
        if (redirectSources.has(target) || /^\/lp\//.test(target)) hits.push(`${file} -> ${target}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('keeps flagship static meta descriptions within the 160-char SERP budget', () => {
    const pages = [
      'src/pages/AppointmentBookingSoftware.jsx',
      'src/pages/Press.jsx',
      'src/pages/tools/GstCalculator.jsx',
    ];
    for (const p of pages) {
      const txt = resolvePrices(read(path.join(CLIENT, p)));
      const seoBlock = txt.match(/<Seo\b[\s\S]*?\/>/)?.[0] || '';
      // A page on HomeLayout passes its meta as `seo: { description: "…" }`.
      const desc = (seoBlock.match(/\bdescription=\{?["'`]([^"'`]+)["'`]/) || txt.match(/\bseo: \{[\s\S]*?\bdescription: "([^"]+)"/))?.[1];
      expect(desc, `${p} missing static description`).toBeTruthy();
      expect(desc.length, `${p} description too long (${desc.length}c)`).toBeLessThanOrEqual(160);
    }
  });
});

describe('AI visibility manifests and prompt bank', () => {
  const llms = fillPrices(read(path.join(CLIENT, 'public/llms.txt')));
  const aiCatalog = JSON.parse(read(path.join(CLIENT, 'public/ai-catalog.json')));
  const ard = JSON.parse(read(path.join(CLIENT, 'public/.well-known/ard.json')));
  const promptBank = JSON.parse(read(path.join(ROOT, 'docs/seo-ai/ai-visibility-prompt-bank.json')));

  it('llms.txt includes key product pages and accurate Starter/Pro plan rates', () => {
    expect(llms).toContain('https://meeticulous.com/appointment-booking-software');
    expect(llms).toContain('https://meeticulous.com/pricing');
    expect(llms).toContain('https://meeticulous.com/host-fees');
    expect(llms).toContain(`${STARTER_COMMISSION_PCT}% commission on paid appointments`);
    expect(llms).toContain(`₹${PREMIUM_PLAN.monthly}/month`);
    expect(llms).toContain(`₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')}/year`);
    expect(llms).toContain(`${FREE_PLAN.name}`);
  });

  it('ai-catalog.json and .well-known/ard.json expose both llms.txt and llms-full.txt', () => {
    const catalogUrls = aiCatalog.entries.map((e) => e.url);
    const ardUrls = ard.entries.map((e) => e.url);
    expect(catalogUrls).toContain('https://meeticulous.com/llms.txt');
    expect(catalogUrls).toContain('https://meeticulous.com/llms-full.txt');
    expect(ardUrls).toContain('https://meeticulous.com/llms.txt');
    expect(ardUrls).toContain('https://meeticulous.com/llms-full.txt');
  });

  it('ai-visibility-prompt-bank.json contains >= 30 valid buyer-intent prompts across core categories', () => {
    expect(Array.isArray(promptBank.prompts)).toBe(true);
    expect(promptBank.prompts.length).toBeGreaterThanOrEqual(30);
    const categories = new Set(promptBank.prompts.map((p) => p.category));
    for (const c of [
      'general-appointment-booking',
      'appointment-booking-india',
      'coaches-and-mentors',
      'consultants',
      'clinics',
      'upi-payments',
      'whatsapp-reminders',
      'calendly-alternatives',
      'selling-digital-products',
      'memberships',
      'courses',
    ]) {
      expect(categories.has(c)).toBe(true);
    }
  });
});
