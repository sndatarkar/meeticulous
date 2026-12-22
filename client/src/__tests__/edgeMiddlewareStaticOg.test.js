import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import middleware from '../../middleware.js';
import { OG_CARDS, resolveStaticOgMeta, buildStaticOgHtml } from '../config/ogManifest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_ROOT = path.resolve(__dirname, '../..');

const WHATSAPP = 'WhatsApp/2.24.20.82 A';
const LINKEDIN = 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)';
const TWITTER = 'Twitterbot/1.0';
const FACEBOOK = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const GPTBOT = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const req = (urlPath, ua) => new Request(`https://meeticulous.com${urlPath}`, {
  headers: { 'user-agent': ua },
});

describe('ogManifest + edge social-scraper OG shell', () => {
  let fetchMock;
  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response('upstream', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['/', WHATSAPP, 'home.jpg'],
    ['/pricing', LINKEDIN, 'pricing.jpg'],
    ['/for/doctors', WHATSAPP, 'for-doctors.jpg'],
    ['/for/sports-turf', TWITTER, 'for-sports-turf.jpg'],
    ['/compare/calendly-alternative', FACEBOOK, 'lp-calendly-alternative.jpg'],
    ['/tools/gst-calculator', WHATSAPP, 'tools-gst-calculator.jpg'],
    ['/glossary/upi', LINKEDIN, 'glossary-term.jpg'],
    ['/services/dentists', WHATSAPP, 'for-dentists.jpg'],
    ['/leaderboard/doctors/mumbai', TWITTER, 'leaderboard-default.jpg'],
    ['/help/docs/getting-paid', FACEBOOK, 'help-article.jpg'],
    ['/privacy', WHATSAPP, 'privacy.jpg'],
  ])('serves instant 1200x630 OG HTML shell to social bot on %s -> %s without upstream fetch', async (route, ua, expectedCard) => {
    const res = await middleware(req(route, ua));
    expect(res).toBeDefined();
    expect(res.status).toBe(200);
    expect(res.headers.get('x-og-shell')).toBe('static');
    expect(fetchMock).not.toHaveBeenCalled();

    const html = await res.text();
    expect(html).toContain(`<meta property="og:image" content="https://meeticulous.com/og/${expectedCard}">`);
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('<meta property="og:image:height" content="630">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it('never intercepts /blog/:slug so editorial Supabase blog OG cards remain untouched', async () => {
    expect(resolveStaticOgMeta('/blog/how-to-price-consultations')).toBeNull();
    const res = await middleware(req('/blog/how-to-price-consultations', WHATSAPP));
    expect(res).toBeUndefined();
  });

  it('never intercepts normal browsers, Googlebot, or AI crawlers on static pages', async () => {
    expect(await middleware(req('/pricing', CHROME))).toBeUndefined();
    expect(await middleware(req('/pricing', GOOGLEBOT))).toBeUndefined();
    expect(await middleware(req('/pricing', GPTBOT))).toBeUndefined();
  });

  it('resolves every static route declared in server/services/sitemapService.js to an existing 1200x630 OG card on disk', () => {
    const sitemapSrc = fs.readFileSync(
      path.resolve(CLIENT_ROOT, '../server/services/sitemapService.js'),
      'utf8',
    );
    const literalPaths = [...sitemapSrc.matchAll(/\{\s*path:\s*'([^']+)'/g)]
      .map((m) => m[1])
      .filter((p) => !p.includes('${'));

    // Plus representative parameterized static sitemap families
    const representativeDynamicStatic = [
      '/careers/mern-stack-developer',
      '/changelog/2.2.0',
      '/glossary/upi',
      '/moments/diwali-2026',
      '/help/docs/getting-paid',
      '/features/online-scheduling',
      '/features/google-calendar',
      '/services/doctors',
      '/leaderboard',
      '/leaderboard/doctors/mumbai',
      '/invite/ananya',
    ];

    const allRoutes = [...new Set([...literalPaths, ...representativeDynamicStatic])];
    expect(allRoutes.length).toBeGreaterThan(75);

    for (const route of allRoutes) {
      const meta = resolveStaticOgMeta(route);
      expect(meta, `Expected resolveStaticOgMeta('${route}') to return OG metadata`).not.toBeNull();
      expect(OG_CARDS[meta.card], `Expected OG_CARDS['${meta.card}'] for route '${route}'`).toBeDefined();
      const diskFile = path.resolve(CLIENT_ROOT, 'public/og', `${meta.card}.jpg`);
      expect(fs.existsSync(diskFile), `Expected ${diskFile} on disk for '${route}'`).toBe(true);
      const html = buildStaticOgHtml(meta);
      expect(html).toContain(`https://meeticulous.com/og/${meta.card}.jpg`);
    }
  });
});
