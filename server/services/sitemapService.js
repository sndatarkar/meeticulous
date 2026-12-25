/**
 * sitemapService.js — data layer for the dynamic sitemap.
 *
 * Pure mappers (DB rows -> sitemap entries) are exported for unit testing;
 * the DB fetchers query Supabase for the CURRENT set of indexable hosts and
 * services. Visibility rules (single source of truth):
 *   - Host listed when: role='host' AND is_verified AND is_indexable AND NOT
 *     is_banned AND has a username. (Admin verification flips it on; is_indexable
 *     defaults TRUE so verifying is enough — matches product decision.)
 *   - Service listed when: is_active AND is_indexable AND its host is listable.
 * A noindexed host therefore drops its service pages too (the canonical lives
 * under the host path), which is the correct cascade.
 *
 * Pre-migration safety: if the seo columns don't exist yet, the is_indexable
 * filters are dropped and everything active/verified is treated as indexable.
 */
const { supabaseAdmin } = require('../config/supabase');
const { isFeatureEnabled } = require('./featureFlags');
const communityStore = require('./community/store');
const { spaceIndexable } = require('./community/indexable');
const { MIN_REAL_HOSTS_TO_INDEX_PROFESSION, realHostCountsByProfession } = require('../lib/professionIndexing');
const { logger } = require('../utils/logger');
const { fetchAll } = require('../lib/fetchAll');
const { closedHosts } = require('./hostPage');

// ── Pure helpers ─────────────────────────────────────────────────────────────

const trimSlash = (s) => String(s || '').replace(/\/+$/, '');

const hostUrl = (siteUrl, username) => `${trimSlash(siteUrl)}/${username}`;
const serviceUrl = (siteUrl, username, slug) => `${trimSlash(siteUrl)}/${username}/${slug}`;

// ISO timestamp -> W3C date (YYYY-MM-DD). Undefined for missing/invalid input.
const toLastmod = (ts) => {
  if (!ts) return undefined;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
};

// Feature marketing pages (/features/:slug). KEEP IN SYNC with
// client/src/pages/features/featureData.js — that file is ESM and this server is
// CJS on a separately-rooted deploy, so the slugs are mirrored here by hand.
// Drift symptom: a live /features page missing from sitemap-pages.xml.
const FEATURE_SLUGS = [
  'online-scheduling', 'payments', 'google-calendar', 'notifications',
  'booking-pages', 'digital-products', 'reviews', 'availability',
  'analytics', 'client-management', 'courses', 'memberships',
];

// Help-center articles (/help/docs/:slug). KEEP IN SYNC with
// client/src/content/helpDocsList.js (same ESM/CJS constraint as above).
const HELP_DOC_SLUGS = [
  'booking-a-service', 'online-appointments-and-the-meeting-link', 'signing-in-with-your-phone', 'otp-problems',
  'is-my-booking-confirmed', 'reschedule-or-cancel', 'refunds-and-failed-payments',
  'leaving-a-review', 'buying-digital-products', 'buying-video-courses', 'joining-and-cancelling-a-membership', 'your-profile-and-email-preferences',
  'becoming-a-host', 'creating-and-managing-services', 'availability-and-google-calendar',
  'getting-paid', 'plans-and-upgrading', 'why-am-i-not-getting-bookings',
  'your-username-and-booking-link', 'custom-domain', 'branding-and-theme-colours', 'selling-digital-products', 'selling-video-courses', 'running-paid-memberships',
  'reminders-notifications-and-badges', 'kyc-and-verification',
  'what-is-meeticulous', 'feature-overview', 'pricing-and-commission', 'gst-invoices',
  'is-my-payment-and-data-safe', 'whats-not-supported-yet',
  'troubleshooting-and-errors', 'contact-support', 'deleting-your-account',
];

// Glossary terms (/glossary/:slug). KEEP IN SYNC with
// client/src/data/glossaryData.js (GLOSSARY_SLUGS) — same ESM/CJS constraint as above.
const GLOSSARY_SLUGS = [
  'booking-page', 'booking-link', 'no-show', 'advance-payment', 'availability',
  'double-booking', 'buffer-time', 'lead-time', 'cancellation-policy', 'reschedule',
  'reminder', 'whatsapp-reminder', 'upi', 'gst-invoice', 'payment-gateway',
  'payout', 'commission', 'platform-fee', 'google-calendar-sync', 'round-robin',
  'intake-form', 'digital-product', 'meeting-link',
  'placeholder-meeting', 'recurring-meeting', 'soft-booking', 'direct-booking', 'preferred-time',
  'availability-24-7', 'time-slot',
];

// Open roles (/careers/:jobSlug). KEEP IN SYNC with
// client/src/components/careers/careersContent.js, open roles only (same ESM/CJS constraint).
const JOB_SLUGS = [];

// Moment archive pages (/moments/:slug). KEEP IN SYNC with the MOMENTS array in
// client/src/data/moments.js (ESM data file, mirrored here by hand like above).
// Drift symptom: a live /moments/:slug missing from sitemap-pages.xml.
const MOMENT_SLUGS = ['diwali-2026'];

// Release pages (/changelog/:version) -> release date (their sitemap <lastmod>).
// KEEP IN SYNC with RELEASES[].version/date in client/src/data/changelog.js (ESM
// data file, mirrored here by hand like above).
const CHANGELOG_DATES = {
  '1.4.1': '2026-12-25',
  '1.4.0': '2026-12-24',
  '1.3.5': '2026-12-23',
  '1.3.4': '2026-12-20',
  '1.3.3': '2026-12-19',
  '1.3.2': '2026-12-18',
  '1.3.1': '2026-12-17',
  '1.3.0': '2026-12-16',
  '1.2.3': '2026-12-12',
  '1.2.2': '2026-12-10',
  '1.2.1': '2026-12-09',
  '1.2.0': '2026-12-08',
  '1.1.6': '2026-11-28',
  '1.1.5': '2026-11-27',
  '1.1.4': '2026-11-26',
  '1.1.3': '2026-11-25',
  '1.1.2': '2026-11-21',
  '1.1.1': '2026-11-19',
  '1.1.0': '2026-11-18',
  '1.0.3': '2026-11-15',
  '1.0.2': '2026-11-12',
  '1.0.1': '2026-11-04',
  '1.0.0': '2026-11-01',
};
const CHANGELOG_VERSIONS = Object.keys(CHANGELOG_DATES);

// Public, crawlable static routes. Host/service URLs come from the DB below.
const STATIC_ROUTES = [
  { path: '/',                         changefreq: 'daily',   priority: '1.0' },
  { path: '/explore',                  changefreq: 'daily',   priority: '0.9' },
  { path: '/explore/services',         changefreq: 'daily',   priority: '0.9' },
  { path: '/explore/hosts',            changefreq: 'daily',   priority: '0.8' },
  { path: '/explore/courses',          changefreq: 'daily',   priority: '0.8' },
  { path: '/explore/products',         changefreq: 'daily',   priority: '0.8' },
  { path: '/become-a-host',               changefreq: 'weekly',  priority: '0.8' },
  { path: '/pricing',                  changefreq: 'monthly', priority: '0.7' },
  { path: '/appointment-booking-software', changefreq: 'monthly', priority: '0.8' },
  { path: '/about',                    changefreq: 'monthly', priority: '0.5' },
  { path: '/how-it-works',             changefreq: 'monthly', priority: '0.6' },
  { path: '/agents',                   changefreq: 'monthly', priority: '0.4' },
  // SEO discovery hubs — internally link every /for/* and /compare/* landing page.
  { path: '/solutions',                changefreq: 'monthly', priority: '0.7' },
  { path: '/compare',                  changefreq: 'monthly', priority: '0.7' },
  { path: '/careers',                  changefreq: 'weekly',  priority: '0.5' },
  ...JOB_SLUGS.map((s) => ({ path: `/careers/${s}`, changefreq: 'weekly', priority: '0.5' })),
  { path: '/blog',                     changefreq: 'daily',   priority: '0.6' },
  { path: '/changelog',                changefreq: 'weekly',  priority: '0.4' },
  ...CHANGELOG_VERSIONS.map((v) => ({ path: `/changelog/${v}`, changefreq: 'yearly', priority: '0.3' })),
  { path: '/contact',                  changefreq: 'monthly', priority: '0.4' },
  { path: '/help',                     changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy',                  changefreq: 'yearly',  priority: '0.3' },
  { path: '/terms',                    changefreq: 'yearly',  priority: '0.3' },
  { path: '/refund',                   changefreq: 'yearly',  priority: '0.3' },
  { path: '/guest-terms',              changefreq: 'yearly',  priority: '0.3' },
  { path: '/host-agreement',           changefreq: 'yearly',  priority: '0.3' },
  { path: '/host-fees',                changefreq: 'yearly',  priority: '0.3' },
  { path: '/earnings-calculator',      changefreq: 'monthly', priority: '0.6' },
  { path: '/tools',                    changefreq: 'monthly', priority: '0.5' },
  { path: '/templates',                changefreq: 'weekly',  priority: '0.6' },
  { path: '/tools/no-show-cost-calculator', changefreq: 'monthly', priority: '0.6' },
  { path: '/tools/gst-calculator',     changefreq: 'monthly', priority: '0.6' },
  { path: '/glossary',                 changefreq: 'monthly', priority: '0.5' },
  ...GLOSSARY_SLUGS.map((s) => ({ path: `/glossary/${s}`, changefreq: 'monthly', priority: '0.4' })),
  { path: '/press',                    changefreq: 'monthly', priority: '0.4' },
  { path: '/security',                 changefreq: 'monthly', priority: '0.5' },
  { path: '/stats',                    changefreq: 'monthly', priority: '0.4' },
  { path: '/newsletter',               changefreq: 'monthly', priority: '0.4' },
  { path: '/links',                    changefreq: 'monthly', priority: '0.3' },
  { path: '/wall-of-love',             changefreq: 'weekly',  priority: '0.5' },
  { path: '/moments',                  changefreq: 'weekly',  priority: '0.5' },
  ...MOMENT_SLUGS.map((s) => ({ path: `/moments/${s}`, changefreq: 'monthly', priority: '0.5' })),
  { path: '/help/docs',                changefreq: 'monthly', priority: '0.4' },
  ...HELP_DOC_SLUGS.map((s) => ({ path: `/help/docs/${s}`, changefreq: 'monthly', priority: '0.4' })),
  { path: '/features',                 changefreq: 'monthly', priority: '0.7' },
  { path: '/features/cancellations-and-refunds', changefreq: 'monthly', priority: '0.6' },
  ...FEATURE_SLUGS.map((s) => ({ path: `/features/${s}`, changefreq: 'monthly', priority: '0.7' })),
  { path: '/compare/topmate-alternative', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/bookasloth-vs-meeticulous', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/calendly-alternative',  changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/setmore-alternative',   changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/acuity-alternative',    changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/simplybook-alternative', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/zoho-bookings-alternative', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/cal-com-alternative', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/tidycal-alternative', changefreq: 'monthly', priority: '0.7' },
  // These 5 are live, prerendered /for pages (client/scripts/prerender.mjs)
  // that were missing from the sitemap — crawlable only via internal links.
  { path: '/for/astrologers',          changefreq: 'monthly', priority: '0.8' },
  { path: '/for/architects',           changefreq: 'monthly', priority: '0.8' },
  { path: '/for/dentists',             changefreq: 'monthly', priority: '0.8' },
  { path: '/for/sports-turf',          changefreq: 'monthly', priority: '0.8' },
  { path: '/for/chartered-accountants', changefreq: 'monthly', priority: '0.8' },
  { path: '/for/lawyers',              changefreq: 'monthly', priority: '0.8' },
  { path: '/for/doctors',              changefreq: 'monthly', priority: '0.8' },
  { path: '/for/therapists',           changefreq: 'monthly', priority: '0.8' },
  { path: '/for/yoga-instructors',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/business-consultant',  changefreq: 'monthly', priority: '0.8' },
  { path: '/for/pediatricians',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/gynecologists',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/dermatologists',       changefreq: 'monthly', priority: '0.8' },
  { path: '/for/physiotherapists',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/ent-specialists',      changefreq: 'monthly', priority: '0.8' },
  { path: '/for/ophthalmologists',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/nutritionists',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/life-coaches',         changefreq: 'monthly', priority: '0.8' },
  { path: '/for/spa',                  changefreq: 'monthly', priority: '0.8' },
  { path: '/for/veterinarians',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/salon',                changefreq: 'monthly', priority: '0.8' },
  { path: '/for/freelancers',          changefreq: 'monthly', priority: '0.8' },
  { path: '/for/fitness',              changefreq: 'monthly', priority: '0.8' },
  { path: '/for/tutors',               changefreq: 'monthly', priority: '0.8' },
  { path: '/for/photographers',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/events',               changefreq: 'monthly', priority: '0.8' },
  { path: '/for/agencies',             changefreq: 'monthly', priority: '0.8' },
  // 9 more live, prerendered /for pages (bespoke skins in client/src/pages/for/*Skin.jsx)
  // added after the first sitemap backfill — same drift, still undeclared. Keep this list
  // mirrored to the /for block in client/scripts/prerender.mjs.
  { path: '/for/coworking-spaces',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/driving-schools',      changefreq: 'monthly', priority: '0.8' },
  { path: '/for/conference-halls',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/photo-studios',        changefreq: 'monthly', priority: '0.8' },
  { path: '/for/coaches',              changefreq: 'monthly', priority: '0.8' },
  { path: '/for/content-creators',     changefreq: 'monthly', priority: '0.8' },
  { path: '/for/educators',            changefreq: 'monthly', priority: '0.8' },
  { path: '/for/musicians',            changefreq: 'monthly', priority: '0.8' },
  { path: '/for/language-teachers',    changefreq: 'monthly', priority: '0.8' },
];

// ── Honest <lastmod> for the static page set (audit S-10, readiness 2026-12-10) ─
// Never a clock or a deploy date: those told Google 121 pages "changed today" on
// every release. Per-page dates only — changelog release dates, help-doc
// `last_verified`, else the last git commit that changed the page's source
// (config/pageDates.json, generated by client/scripts/pageDates.mjs and committed,
// since Render ships no .git). Unknown -> no <lastmod> at all.
const W3C_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_DATES = require('../config/pageDates.json');
const PAGE_DATE_PATTERNS = Object.keys(PAGE_DATES).filter((k) => k.includes(':'))
  .map((k) => [new RegExp(`^${k.replace(/:[^/]+/g, '[^/]+')}$`), PAGE_DATES[k]]);
const pageDate = (path) => {
  const d = PAGE_DATES[path] || (PAGE_DATE_PATTERNS.find(([re]) => re.test(path)) || [])[1];
  return W3C_DATE.test(d || '') ? d : undefined;
};

// Help articles carry `last_verified: YYYY-MM-DD` front-matter in docs/help/*.md
// (the same date the page shows as "Updated"). Read once; missing file -> null.
const helpDocDates = {};
const helpDocDate = (slug) => {
  if (slug in helpDocDates) return helpDocDates[slug];
  let d = null;
  try {
    const raw = require('fs').readFileSync(require('path').join(__dirname, '../../docs/help', `${slug}.md`), 'utf8');
    d = (raw.match(/^last_verified:\s*(\d{4}-\d{2}-\d{2})\s*$/m) || [])[1] || null;
  } catch { /* docs/ not shipped with the server — fall back to the page's source date */ }
  return (helpDocDates[slug] = d);
};

const NEWEST_RELEASE = Object.values(CHANGELOG_DATES).sort().pop();

const staticLastmod = (path) => {
  if (path === '/changelog') return NEWEST_RELEASE;
  if (path.startsWith('/changelog/')) return CHANGELOG_DATES[path.slice('/changelog/'.length)];
  if (path.startsWith('/help/docs/')) return helpDocDate(path.slice('/help/docs/'.length)) || pageDate(path);
  return pageDate(path);
};

const staticEntries = (siteUrl) =>
  STATIC_ROUTES.map((r) => {
    const lastmod = staticLastmod(r.path);
    return { loc: `${trimSlash(siteUrl)}${r.path}`, ...(lastmod ? { lastmod } : {}), changefreq: r.changefreq, priority: r.priority };
  });

const hostEntries = (rows, siteUrl) =>
  (rows || [])
    .filter((r) => r && r.username)
    .map((r) => ({ loc: hostUrl(siteUrl, r.username), lastmod: toLastmod(r.updated_at), changefreq: 'weekly', priority: '0.7' }));

const serviceEntries = (rows, siteUrl) =>
  (rows || [])
    .filter((r) => r && r.slug && r.profiles && r.profiles.username)
    .map((r) => ({ loc: serviceUrl(siteUrl, r.profiles.username, r.slug), lastmod: toLastmod(r.updated_at), changefreq: 'weekly', priority: '0.8' }));

// Professions that own >=1 active bookable-service category -> /services/:slug pages.
const professionEntries = (rows, siteUrl) => {
  const site = trimSlash(siteUrl);
  return [
    { loc: `${site}/services`, changefreq: 'weekly', priority: '0.6' },
    ...(rows || []).map((r) => ({
      loc: `${site}/services/${r.slug}`,
      lastmod: toLastmod(r.updated_at),
      changefreq: 'weekly',
      priority: '0.6',
    })),
  ];
};

// Published blog posts -> /blog/:slug. `lastmod` prefers updated_at so an edited
// post re-surfaces to crawlers, falling back to its publish date.
const blogEntries = (rows, siteUrl) => {
  const site = trimSlash(siteUrl);
  return (rows || [])
    .filter((r) => r && r.slug)
    .map((r) => ({
      loc: `${site}/blog/${r.slug}`,
      lastmod: toLastmod(r.updated_at || r.published_at),
      changefreq: 'monthly',
      priority: '0.6',
    }));
};

// Community (spec §15): /community, /community/guidelines, active spaces, indexable items.
// Items carry {kind, slug, last_activity_at}; spaces carry {key}. No rows -> no URLs at all
// (flag off / table missing), so the hub pages never reach the sitemap before launch.
const communityEntries = (rows, siteUrl) => {
  const list = (rows || []).filter(Boolean);
  if (!list.length) return [];
  const site = trimSlash(siteUrl);
  return [
    { loc: `${site}/community`, changefreq: 'daily', priority: '0.6' },
    { loc: `${site}/community/guidelines`, changefreq: 'monthly', priority: '0.3' },
    ...list.map((r) => {
      if (r.key) return { loc: `${site}/community/s/${r.key}`, changefreq: 'daily', priority: '0.5' };
      return r.slug && {
        loc: `${site}/community/${r.kind === 'thread' ? 't' : 'p'}/${r.slug}`,
        lastmod: toLastmod(r.last_activity_at),
        changefreq: 'weekly',
        priority: '0.5',
      };
    }).filter(Boolean),
  ];
};

// ── DB fetchers ──────────────────────────────────────────────────────────────

const schemaMissing = (err) => err && /Could not find the|column.*does not exist/i.test(err.message || '');

// All listable host rows (username + updated_at), newest first.
const fetchHosts = async () => {
  let r = await supabaseAdmin
    .from('profiles')
    .select('id, username, updated_at')
    .eq('role', 'host')
    .eq('is_verified', true)
    .eq('is_banned', false)
    .eq('is_indexable', true)
    .not('username', 'is', null)
    .order('updated_at', { ascending: false });

  if (schemaMissing(r.error)) {
    // Pre-migration: no is_indexable column — every verified host is indexable.
    r = await supabaseAdmin
      .from('profiles')
      .select('id, username, updated_at')
      .eq('role', 'host')
      .eq('is_verified', true)
      .eq('is_banned', false)
      .not('username', 'is', null)
      .order('updated_at', { ascending: false });
  }
  if (r.error) throw r.error;
  const closed = await closedHosts();
  return (r.data || []).filter((h) => !closed.ids.has(h.id)); // their tabs, products and courses go with them
};

// Profile tab pages (/:username/products|courses|membership) — one row per host
// per tab that has >=1 published item, mirroring when the tab shows on the page.
// Membership only while `community_memberships` is on (the space 404s otherwise).
// Never throws: a tab read failure must not 500 the host/service sitemaps.
const PROFILE_TABS = ['products', 'courses', 'membership'];
const fetchHostTabs = async () => {
  const ids = async (q) => {
    const { data, error } = await q;
    return error ? [] : [...new Set((data || []).map((r) => r.host_id))];
  };
  try {
    const membershipOn = await isFeatureEnabled('community_memberships').catch(() => false);
    const [products, courses, membership] = await Promise.all([
      ids(supabaseAdmin.from('products').select('host_id').eq('is_active', true)),
      ids(supabaseAdmin.from('courses').select('host_id').eq('is_active', true)),
      membershipOn
        ? ids(supabaseAdmin.from('community_membership_programs')
          .select('host_id, tiers:community_membership_tiers!inner(id)')
          .eq('status', 'live').eq('tiers.status', 'live'))
        : [],
    ]);
    return [
      ...products.map((host_id) => ({ host_id, tab: 'products' })),
      ...courses.map((host_id) => ({ host_id, tab: 'courses' })),
      ...membership.map((host_id) => ({ host_id, tab: 'membership' })),
    ];
  } catch (e) {
    logger.error({ event: 'sitemap.host_tabs_error', message: e.message });
    return [];
  }
};

// Tab rows -> entries under each LISTED host (rows: hosts already filtered).
const hostTabEntries = (hosts, tabs, siteUrl) => {
  const byId = new Map((hosts || []).map((h) => [h.id, h]));
  return (tabs || [])
    .filter((t) => byId.has(t.host_id) && PROFILE_TABS.includes(t.tab))
    .map((t) => {
      const h = byId.get(t.host_id);
      return { loc: `${hostUrl(siteUrl, h.username)}/${t.tab}`, lastmod: toLastmod(h.updated_at), changefreq: 'weekly', priority: '0.6' };
    });
};

// Product + course detail pages (/:username/products|courses/:slug). Same
// "listed host" rule as the tabs (filtered in catalogItemEntries); slug-only URLs,
// never an id. Never throws — a read failure just drops these entries.
const fetchCatalogItems = async () => {
  const rows = async (table, kind) => {
    const { data, error } = await supabaseAdmin.from(table)
      .select('host_id, slug, updated_at').eq('is_active', true).not('slug', 'is', null);
    return error ? [] : (data || []).map((r) => ({ ...r, kind }));
  };
  try {
    const [products, courses] = await Promise.all([rows('products', 'products'), rows('courses', 'courses')]);
    return [...products, ...courses];
  } catch (e) {
    logger.error({ event: 'sitemap.catalog_items_error', message: e.message });
    return [];
  }
};

// Item rows -> entries under each LISTED host (hosts already filtered).
const catalogItemEntries = (hosts, items, siteUrl) => {
  const byId = new Map((hosts || []).map((h) => [h.id, h]));
  return (items || [])
    .filter((i) => i && i.slug && byId.has(i.host_id) && PROFILE_TABS.includes(i.kind) && i.kind !== 'membership')
    .map((i) => ({
      loc: `${hostUrl(siteUrl, byId.get(i.host_id).username)}/${i.kind}/${i.slug}`,
      lastmod: toLastmod(i.updated_at),
      changefreq: 'weekly',
      priority: '0.6',
    }));
};

// All listable service rows joined to their host (for the username path segment),
// then filtered in JS so a noindexed/unverified host removes its services too.
const fetchServices = async () => {
  const select = 'slug, updated_at, profiles!services_host_id_fkey(username, role, is_verified, is_banned, is_indexable)';
  let r = await supabaseAdmin
    .from('services')
    .select(select)
    .eq('is_active', true)
    .eq('is_indexable', true)
    .order('updated_at', { ascending: false });

  if (schemaMissing(r.error)) {
    r = await supabaseAdmin
      .from('services')
      .select('slug, updated_at, profiles!services_host_id_fkey(username, role, is_verified, is_banned)')
      .eq('is_active', true)
      .order('updated_at', { ascending: false });
  }
  if (r.error) throw r.error;

  const closed = await closedHosts();
  return (r.data || []).filter((s) => {
    const p = s.profiles;
    if (!p) return false;
    if (p.role !== 'host' || !p.is_verified || p.is_banned) return false;
    if (closed.usernames.has(String(p.username || '').toLowerCase())) return false;
    if (p.is_indexable === false) return false; // host noindex cascades; missing col => true
    return true;
  });
};

// Professions that own >=1 active bookable-service category (newest updated_at wins).
// Intersected with ACTIVE professions (categories.status): the directory endpoint
// 404s inactive/unknown professions, so emitting them here would sitemap 404 URLs.
// And only with enough real hosts (lib/professionIndexing, founder decision SEO-002):
// below the threshold the page is noindex, so listing it would sitemap a noindex URL.
const fetchProfessions = async () => {
  const [sc, prof, realHosts] = await Promise.all([
    fetchAll(() => supabaseAdmin // over 1,000 rows: a plain select silently loses professions
      .from('service_categories')
      .select('primary_category, updated_at')
      .eq('is_active', true)
      .order('id')),
    supabaseAdmin
      .from('categories')
      .select('slug')
      .eq('status', 'active'),
    realHostCountsByProfession(),
  ]);
  if (sc.error) throw sc.error;
  if (prof.error) throw prof.error;
  const activeProfessions = new Set((prof.data || []).map((r) => r.slug));
  const newest = new Map();
  for (const r of sc.data || []) {
    if (!activeProfessions.has(r.primary_category)) continue;
    if ((realHosts.get(r.primary_category) || 0) < MIN_REAL_HOSTS_TO_INDEX_PROFESSION) continue;
    const prev = newest.get(r.primary_category);
    if (!prev || (r.updated_at && r.updated_at > prev)) newest.set(r.primary_category, r.updated_at);
  }
  return [...newest.entries()].map(([slug, updated_at]) => ({ slug, updated_at }));
};

// Published blog posts. Mirrors the public read in blogController exactly
// (status + future-date gate) — so the sitemap never lists a scheduled post the
// API still 404s, nor omits one it serves.
const fetchBlogs = async () => {
  const r = await supabaseAdmin
    .from('blogs')
    .select('slug, published_at, updated_at')
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .not('slug', 'is', null)
    .order('published_at', { ascending: false });
  if (r.error) throw r.error;
  return r.data || [];
};

// Active spaces + indexable visible items, minus banned authors (a ban doesn't recompute
// is_indexable, so it is filtered here at query time). [] while the `community` flag is off
// (a flag read failure counts as off) or before the community tables exist.
// Weekly lists (/lists/<slug>): only indexable ones (>= 5 ranked hosts), only while the
// `leaderboard` flag is on. Rebuilt every Sunday by services/weeklyMaintenance.js.
const fetchLists = async () => {
  if (!(await isFeatureEnabled('leaderboard').catch(() => false))) return [];
  try { return await require('./lists/listSnapshots').indexableLists(); } catch (_) { return []; }
};
const listEntries = (rows, siteUrl) => {
  const site = trimSlash(siteUrl);
  if (!(rows || []).length) return [];
  return [
    { loc: `${site}/lists`, changefreq: 'weekly', priority: '0.5' },
    ...rows.map((r) => ({ loc: `${site}/lists/${r.slug}`, lastmod: toLastmod(r.updated_at), changefreq: 'weekly', priority: '0.6' })),
  ];
};

// Public badge pages (/badges/<slug>): only the ones with enough holders to index.
// Never rethrows: a badge read must not 500 the host/service/blog sitemaps.
const fetchBadgePaths = async () => {
  try { return await require('./badgeDirectory').indexableBadgePaths(); } catch (e) {
    logger.error({ event: 'sitemap.badges_error', message: e.message });
    return [];
  }
};
const badgeEntries = (paths, siteUrl) => paths.map((p) => ({ loc: `${trimSlash(siteUrl)}${p}`, changefreq: 'weekly', priority: '0.5' }));

const fetchCommunity = async () => {
  if (!(await isFeatureEnabled('community').catch(() => false))) return [];
  try {
    // No /community/tag/* hubs: the prerender has no tag renderer, so crawlers were sent
    // 404s for every sitemapped tag (audit SEO-001). Re-add once prerenderCommunity renders them.
    const [spaces, items, banned] = await Promise.all([
      communityStore.listSpaces(), communityStore.listIndexableRows(), communityStore.bannedAuthorIds(),
    ]);
    const listed = items.filter((i) => !(i.author_id && banned.has(i.author_id)));
    // Thin spaces (< 3 indexable threads) are noindex, so keep them out of the sitemap too.
    // Count THREADS only, exactly as the space page does (prerenderCommunity + client
    // spaceRobots see the space's thread list): counting posts too listed
    // /community/s/general while its page said noindex,follow (readiness 2026-12-10).
    const perSpace = new Map();
    for (const i of listed) if (i.space_id && i.kind === 'thread') perSpace.set(i.space_id, (perSpace.get(i.space_id) || 0) + 1);
    return [
      ...spaces.filter((s) => spaceIndexable(perSpace.get(s.id) || 0)).map((s) => ({ key: s.key })),
      ...listed,
    ];
  } catch (e) {
    // Never rethrow: a community failure must not 500 the host/service/blog sitemaps.
    if (e.code !== 'COMMUNITY_UNAVAILABLE') logger.error({ event: 'sitemap.community_error', message: e.message });
    return [];
  }
};

module.exports = {
  // pure
  trimSlash, hostUrl, serviceUrl, toLastmod, STATIC_ROUTES, staticEntries, hostEntries, hostTabEntries, catalogItemEntries, serviceEntries, professionEntries, blogEntries, communityEntries, listEntries, badgeEntries,
  // db
  fetchHosts, fetchHostTabs, fetchCatalogItems, fetchServices, fetchProfessions, fetchBlogs, fetchCommunity, fetchLists, fetchBadgePaths,
};
