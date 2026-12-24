// Vercel Edge Middleware — three jobs:
//
// 1. BOT PRERENDER: detect social scrapers / non-JS crawlers and proxy them to
//    the server-side /prerender endpoint, which serves a lightweight HTML page
//    with correct <title>, OG tags, canonical, and JSON-LD from the DB. This
//    makes shared links on Twitter/LinkedIn/Slack show real metadata, and gives
//    non-JS search bots actual content.
//
// 2. USERNAME REDIRECT: for OLD/changed usernames, issue a 301 to the current
//    username (like Facebook/GitHub). The SPA can't emit real 301s.
//
// 3. USERNAME 404: a slug the resolver has NEVER seen returns a real 404
//    instead of the 200 SPA shell. Without this every dead/mistyped profile
//    URL is a soft-404 that stays indexed forever (2026-07-19 audit). Only an
//    explicit 404 from the resolver triggers it — network errors still fail
//    open to the SPA. Baked URLs under an unknown or closed host get the same 404.
//
// Requirements:
//   - Env var API_ORIGIN = your API base WITHOUT trailing /api
//     (e.g. https://<your-api>.onrender.com). Falls back to the live API origin.
//
// Fail-open: any error simply continues to the SPA.

import { RESERVED_FIRST_SEGMENTS } from './src/config/reservedSegments.js';
import { VANITY_SLUGS, VANITY_TARGET } from './src/config/vanityRedirects.js';
import { resolveStaticOgMeta, buildStaticOgHtml } from './src/config/ogManifest.js';

const API_ORIGIN = process.env.API_ORIGIN || 'https://meeticulous-api.onrender.com';

const SKIP = new Set(RESERVED_FIRST_SEGMENTS);

// Profile 404: the SPA shell sent with a real 404 status. The app boots, gets the
// API's 404 and renders the page itself (ErrorPage 404 + e-tac-toe, or HostPageClosed
// for a closed or suspended host), so the edge never keeps a second, hand-drawn
// copy of a design. `slug` is marked in the shell so the app does not paint what this
// tab remembers of that host (src/utils/hostSeed.js). The probe path has a dot, so it never re-enters this
// middleware. null = shell unreachable: the caller fails open to the SPA.
export async function profile404(origin, slug = '') {
  try {
    const res = await fetch(`${origin}/spa-shell.html`);
    if (!res.ok) return null;
    const html = await res.text();
    const marked = /^[\w.-]+$/.test(slug) ? html.replace('<head>', `<head><meta name="mt-host-gone" content="${slug}">`) : html;
    return new Response(marked, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch {
    return null;
  }
}

// Bot User-Agent patterns — social scrapers + major non-JS crawlers.
// Intentionally does NOT include Googlebot (renders JS fine) to avoid
// double-serving and cache-busting for the world's most important crawler.
const BOT_UA_RE = /Twitterbot|facebookexternalhit|LinkedInBot|Slackbot|Discordbot|WhatsApp|TelegramBot|Applebot|PinterestBot|Embedly|Quora Link Preview|Showyoubot|outbrain|vkShare|W3C_Validator|Baiduspider\/render|Sogou|YandexBot|ia_archiver/i;

// AI crawlers — the same agents as the AI group in public/robots.txt (a test keeps the
// two in sync). They get what Googlebot gets: the baked page when the route is baked,
// and the server meta-shell only when it isn't (audit S-6 — they used to get the 7 KB
// shell while Googlebot got the 146 KB page with reviews and about text).
export const AI_BOT_RE = /GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-Web|Claude-SearchBot|Claude-User|anthropic-ai|PerplexityBot|Perplexity-User|Google-Extended|Applebot-Extended|meta-externalagent/i;

// Is there a baked file for this path? A missing one is rewritten to spa-shell.html,
// whose root is empty. The probe path has a dot, so it never re-enters this middleware.
async function isBaked(url) {
  try {
    const res = await fetch(`${url.origin}${url.pathname.replace(/\/$/, '')}/index.html`);
    return res.ok && !(await res.text()).includes('<div id="root"></div>');
  } catch {
    return false;
  }
}

export const config = {
  matcher: ['/((?!api/|assets/|_next/|favicon|.*\\.).*)'],
};

// Community crawlers: Googlebot/Bing included HERE ONLY (see the /community branch in route()).
const SEARCH_BOT_RE = /Googlebot|bingbot/i;
// Community paths with no prerender renderer (App.jsx routes) — never sent to the prerender (SEO-001).
const COMMUNITY_SPA_ONLY = new Set(['tag', 'team', 'tithi', 'sndatarkar']);

// passStatus (community only): hand crawlers the prerender's real 301/404/410 instead of
// falling through to the 200 SPA shell, and don't follow the 301 (redirect: 'manual') —
// following it would fetch the public page and serve that as "prerender" HTML. Profiles keep
// the old behaviour (non-200 -> null -> SPA / username resolver).
async function fetchPrerender(pathname, { passStatus = false } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${API_ORIGIN}/prerender${pathname}`, {
      headers: { accept: 'text/html' },
      signal: controller.signal,
      ...(passStatus ? { redirect: 'manual' } : {}),
    });
    if (passStatus && [301, 404, 410].includes(res.status)) {
      const headers = { 'Cache-Control': res.headers.get('cache-control') || 'public, max-age=60', 'X-Prerender': 'true' };
      if (res.status === 301) {
        const location = res.headers.get('location');
        return location ? new Response(null, { status: 301, headers: { ...headers, Location: location } }) : null;
      }
      return new Response(await res.text(), { status: res.status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (!res.ok) return null;
    const html = await res.text();
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=120, s-maxage=300',
        'X-Prerender': 'true',
      },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Pricing country cookie ──────────────────────────────────────────────────
// The API lives on Render and never sees Vercel's geo header, so the edge hands
// the visitor's country to the SPA as `mt_cc` (read by src/lib/pricingRegion.js
// to show INR vs USD Pro pricing). Display only — never trusted for charging.
// Set only when the request continues to the SPA, and only when it changed.
function withCountryCookie(request) {
  const cc = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) return;
  if ((request.headers.get('cookie') || '').includes(`mt_cc=${cc}`)) return;
  return new Response(null, {
    headers: {
      'x-middleware-next': '1',
      'set-cookie': `mt_cc=${cc}; Path=/; Max-Age=86400; SameSite=Lax; Secure`,
    },
  });
}

export default async function middleware(request) {
  return (await route(request)) ?? withCountryCookie(request);
}

async function route(request) {
  const url = new URL(request.url);
  const segments = url.pathname.split('/').filter(Boolean);

  // ── Vanity easter-egg slugs → canonical profile ───────────────────────────
  // A real edge redirect (humans + bots), BEFORE the resolver — otherwise these
  // 404 like any unknown username and the SPA never boots. The in-app HostProfile
  // redirect only covers client-side navigation; this covers direct hits/shares.
  // 302 (not 301): the target is a config value that may change, so don't let
  // browsers cache it permanently.
  if (segments.length === 1 && VANITY_SLUGS.has(segments[0].toLowerCase())) {
    url.pathname = `/${VANITY_TARGET}`;
    return Response.redirect(url.toString(), 302);
  }

  // ── Community: crawlers get server HTML, Googlebot included ──────────────
  // Unlike profiles, Googlebot/bingbot are routed here too: community posts are created
  // after deploy, so build-time prerender can't cover them, and the server HTML carries
  // the same content a person sees (title, body, author, replies) — dynamic rendering,
  // not cloaking. Runs before the SKIP/bot logic below ('community' is in SKIP).
  // Prerender failure (timeout/5xx) falls through to the SPA.
  // Tag hubs, /community/team and the contributor pages have no server renderer (the
  // prerender catch-all would 404 them), so crawlers get the SPA shell like people do.
  if (segments[0] === 'community' && !COMMUNITY_SPA_ONLY.has(segments[1])) {
    const ua = request.headers.get('user-agent') || '';
    if (BOT_UA_RE.test(ua) || SEARCH_BOT_RE.test(ua) || AI_BOT_RE.test(ua)) {
      const prerenderResponse = await fetchPrerender(url.pathname, { passStatus: true });
      if (prerenderResponse) return prerenderResponse;
    }
  }

  // ── Weekly lists and badge pages (/lists/<slug>, /badges/<slug>): crawlers get server
  // HTML, Googlebot included ──
  // Same reasoning as community: lists are rebuilt and badges earned after deploy, so
  // build-time prerender can't cover them; the server HTML is the same content a person
  // sees. Prerender failure falls through to the SPA.
  if ((segments[0] === 'lists' || segments[0] === 'badges') && segments.length <= 2) {
    const ua = request.headers.get('user-agent') || '';
    if (BOT_UA_RE.test(ua) || SEARCH_BOT_RE.test(ua) || AI_BOT_RE.test(ua)) {
      const prerenderResponse = await fetchPrerender(url.pathname, { passStatus: true });
      if (prerenderResponse) return prerenderResponse;
    }
  }

  const first = (segments[0] || '').toLowerCase();
  const hostPath = segments.length >= 1 && !SKIP.has(first);
  const ua = request.headers.get('user-agent') || '';
  const ai = AI_BOT_RE.test(ua);
  const bot = !ai && BOT_UA_RE.test(ua); // social scrapers: meta-shell (Applebot-Extended is AI)
  const crawler = bot || ai || SEARCH_BOT_RE.test(ua);

  // ── Social link scrapers on static & category routes (zero-prerender OG) ───
  // WhatsApp, LinkedIn, X/Twitter, Facebook, Slack, Discord and Telegram do not
  // run JS. Serve an instant <head> shell from ogManifest.js so every shared
  // link renders its bespoke 1200x630 /og/<card>.jpg even without Puppeteer
  // prerendering. /blog/:slug returns null so blog posts keep their Supabase
  // editorial card; human, Googlebot and AI-crawler traffic is untouched.
  if (bot && !hostPath) {
    const meta = resolveStaticOgMeta(url.pathname, url.origin);
    if (meta) {
      return new Response(buildStaticOgHtml(meta), {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=300, s-maxage=3600',
          'X-Og-Shell': 'static',
        },
      });
    }
  }

  // ── Old catalog URLs → the canonical slug URL in ONE hop ──────────────────
  // /:username/product|course/:key (key = slug, old id or legacy slug; username
  // may be a renamed one): the prerender endpoint resolves all of it and answers
  // a 301 straight to /:current/products|courses/<slug>. The query is kept
  // (emailed ?dl= links). If the API is unreachable, fall back to the plain path
  // rewrite (the page then finishes the job); a 404 is passed to crawlers only.
  if (hostPath && segments.length === 3 && (segments[1] === 'product' || segments[1] === 'course')) {
    const resolved = await fetchPrerender(url.pathname, { passStatus: true });
    if (resolved && resolved.status === 301) return withSearch(resolved, url.search);
    if (resolved && resolved.status === 404 && crawler) return resolved;
    url.pathname = `/${segments[0]}/${segments[1]}s/${segments[2]}`;
    return Response.redirect(url.toString(), 301);
  }

  // ── Under a profile: a host that is not there, and renamed hosts ──────────
  // Two segments (/:username/<service>, /products, /courses, /membership) and item pages
  // (/:username/products/<slug>) are baked at build time, so everyone asks the resolver:
  // an explicit 404 means the page must not be served from the bake. The shell it gets
  // instead still opens an item for its buyer. A renamed host: crawlers get ONE 301 for
  // everything under the profile (/old/<service>, /old/products/<slug> … → /new/…); people
  // are redirected by the SPA (RenamedHostRedirect / HostProfile). Errors and timeouts
  // serve the page.
  const item = segments.length === 3 && ['products', 'courses', 'membership'].includes(segments[1]);
  if (hostPath && segments.length >= 2 && (crawler || segments.length === 2 || item) && !VANITY_SLUGS.has(first)) {
    const r = await resolveUsername(first, url.origin, crawler ? 2000 : 1000);
    if (r && r.notFound && (segments.length === 2 || item)) {
      const gone = await profile404(url.origin, first);
      if (gone) return gone;
    }
    if (crawler && r && r.found && r.current && r.current.toLowerCase() !== first) {
      url.pathname = `/${[r.current, ...segments.slice(1)].join('/')}`;
      return Response.redirect(url.toString(), 301);
    }
  }

  // ── Catalog items: /:username/products|courses/:slug ──────────────────────
  // On the new URLs crawlers get the prerender's real status: social/AI bots the
  // shell (or its 301/404); Googlebot/bingbot ONLY a 301/404 — a 200 falls
  // through to the baked page.
  if (hostPath && segments.length === 3 && (segments[1] === 'products' || segments[1] === 'courses')) {
    if (crawler) {
      const prerenderResponse = await fetchPrerender(url.pathname, { passStatus: true });
      if (prerenderResponse && prerenderResponse.status !== 200) return prerenderResponse;
      if (prerenderResponse && (bot || (ai && !(await isBaked(url))))) return prerenderResponse;
    }
    return;
  }

  // ── Bot prerender for dynamic profile/service routes ──────────────────────
  // /:username (1 segment, not a reserved route)
  // /:username/:serviceSlug (2 segments, not a reserved route)
  if (hostPath && segments.length <= 2 && (bot || (ai && !(await isBaked(url))))) {
    const prerenderResponse = await fetchPrerender(url.pathname);
    if (prerenderResponse) return prerenderResponse;
    // Fall through to SPA on prerender failure
  }

  // ── Username redirect (human + bot traffic) ───────────────────────────────
  if (segments.length !== 1 || !hostPath) return;

  const slug = first;
  const r = await resolveUsername(slug, url.origin);
  if (!r) return; // fail open
  if (r.notFound) {
    // Resolver is explicit: this username never existed. Real 404, noindex —
    // humans get the branded error page (via the SPA), crawlers drop the URL
    // instead of indexing the 200 homepage shell.
    return profile404(url.origin, slug); // null (shell unreachable) fails open
  }
  if (r.found && r.current && r.current !== slug) {
    url.pathname = `/${r.current}`;
    return Response.redirect(url.toString(), 301);
  }
}

// GET /api/username/resolve/:slug → { found, current } | { notFound: true } | null
// (null = network error / timeout / 5xx: callers fail open).
// Fetched via the site's own origin (the /api rewrite to Render; the matcher excludes api/ so
// no recursion) so Vercel's CDN can serve it; the server marks FOUND results CDN-cacheable.
async function resolveUsername(slug, origin, ms = 2000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(`${origin}/api/username/resolve/${encodeURIComponent(slug)}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status === 404) return { notFound: true };
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// A 301 from the prerender keeps the request's query string (?dl=…).
function withSearch(res, search) {
  const location = res.headers.get('location');
  if (!search || !location || location.includes('?')) return res;
  const headers = new Headers(res.headers);
  headers.set('Location', `${location}${search}`);
  return new Response(null, { status: 301, headers });
}
