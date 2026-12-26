/**
 * seo.js — pure SEO resolution for public pages.
 *
 * Single source of truth for how a service/profile turns into the page's
 * title, meta description, OG tags, canonical URL, robots directive, and
 * JSON-LD. Admin-managed overrides (seo_*, og_*, is_indexable) win; otherwise
 * we fall back to the vendor-controlled title/description/image.
 *
 * Canonical is ALWAYS derived from the current public URL (siteUrl + current
 * username [+ slug]) — never stored — so an alias/301 can't split link equity.
 */

// Production base for canonical/OG. Pages pass import.meta.env.VITE_PUBLIC_SITE_URL
// (Vercel) through; falls back to the apex so previews still emit sane tags.
export const SITE_URL = 'https://meeticulous.com';

import { FOUNDER, reviewedOn } from '../data/pageReviews.js';

const trimSlash = (s) => String(s || '').replace(/\/+$/, '');
const truncate = (s, n = 160) => {
  const str = String(s || '').trim();
  return str.length <= n ? str : str.slice(0, n - 1).trimEnd() + '…';
};

const robotsFor = (indexable) => (indexable === false ? 'noindex,nofollow' : 'index,follow');

// Google profile photos come back as `=s96-c` (96px). Bump to 512 so the entity
// image is usable. Only touches Google's `=s<N>-c` suffix; every other URL passes
// through untouched. MIRRORS upscaleAvatar in server/controllers/prerenderController.js
// — keep both in sync so Person.image is identical on both paths.
const upscaleAvatar = (url) => String(url || '').replace(/=s\d+-c$/, '=s512-c');

// A public service page is promotable (index + in sitemap) only when the host is
// verified AND nothing is flagged noindex. Mirrors the sitemap gate in
// server/services/sitemapService.js, so the robots meta never says "index me" for
// a page the sitemap deliberately excludes (unverified host).
// (sameAsFromSocials for provider/entity sameAs is defined further below.)
const serviceListable = (service = {}, vendor = {}) =>
  service.is_indexable !== false && vendor.is_verified === true && vendor.is_indexable !== false;

// City for a local-SEO <title>/meta from free-text profiles.location.
// Takes the first comma-segment, Title-cases it, and drops junk/non-city values
// so "Nagpur, Maharashtra" -> "Nagpur", "NAGPUR, MH, IN" -> "Nagpur",
// ""/"WFH"/"remote"/"India" -> null. Only used for OFFLINE (in-person) pages,
// where a city carries real local intent; online pages never get a city.
// Mirrored verbatim in server/controllers/prerenderController.js — keep in sync.
const JUNK_LOC = /^(wfh|remote|online|virtual|anywhere|india|worldwide|global|n\/?a|-|\.)$/i;
export const cityForSeo = (loc) => {
  const first = String(loc || '').split(',')[0].trim();
  if (!first || first.length > 24 || JUNK_LOC.test(first)) return null;
  return first.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

const brandCard = (siteUrl) => `${trimSlash(siteUrl)}/og-image.png`;
// Static per-service OG floor (Phase 1). The final fallback below a generated
// service card / admin seo_image / host thumbnail. A service-branded 1200x630
// card, distinct from brandCard. See v3.154.
const serviceDefaultCard = (siteUrl) => `${trimSlash(siteUrl)}/service-og-default.png`;

// ── Service ──────────────────────────────────────────────────────────────────

export const resolveServiceSeo = ({ service = {}, vendor = {}, siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  const username = vendor.username;
  const baseTitle = service.title || 'Service';

  // Admin seo_title is used verbatim (full control of the tag); otherwise compose
  // progressively so the tag isn't truncated in results (Google cuts ~60 chars):
  // full → drop the " | Meeticulous" brand suffix → drop " with {host}" → the bare
  // service title. The service title is host-authored (UGC) so we never truncate it
  // — if it alone exceeds 60, it stays as the host wrote it.
  // Local-SEO city only for an OFFLINE (in-person) service — an online service
  // has no local intent, so a city in its title would be misleading. City comes
  // from the host (vendor.location); a service has no location of its own.
  const city = service.meeting_mode === 'offline' ? cityForSeo(vendor.location) : null;
  const composeTitle = () => {
    const base = city ? `${baseTitle} in ${city}` : baseTitle;
    const withName = vendor.name ? `${base} with ${vendor.name}` : base;
    const full = `${withName} | Meeticulous`;
    if (full.length <= 60) return full;
    if (withName.length <= 60) return withName;
    if (base.length <= 60) return base; // keep "{title} in {city}" — the SEO phrase
    return baseTitle;
  };
  const title = service.seo_title || composeTitle();
  // Answer-first template (serviceDescription) unless the admin set one.
  const description = service.seo_description || serviceDescription({ service, vendor });

  const canonical = username && service.slug
    ? `${site}/${username}/${service.slug}`
    : site;

  return {
    title,
    description,
    // Share title carries the host name ("{Service} with {Name}").
    ogTitle: service.og_title || service.seo_title || (vendor.name ? `${baseTitle} with ${vendor.name}` : baseTitle),
    ogDescription: service.og_description || description,
    // Ordered fallback: generated service card -> admin override -> host
    // thumbnail -> the static /service-og-default.png floor (Phase 1). See v3.154.
    image: service.og_image || service.seo_image || service.thumbnail_url || serviceDefaultCard(site),
    canonical,
    indexable: serviceListable(service, vendor),
    // Honest signal: explicit noindex wins (nofollow); otherwise noindex,follow when
    // the host isn't verified (the sitemap excludes these), so the page never invites
    // indexing it won't be submitted for; a verified, indexable page indexes.
    robots: service.is_indexable === false ? 'noindex,nofollow'
      : serviceListable(service, vendor) ? 'index,follow' : 'noindex,follow',
  };
};

// serviceJsonLd / profileJsonLd were standalone, unlinked objects. They are now
// serviceGraphJsonLd / profileGraphJsonLd (single @graph, @id-linked) further below
// — see docs/seo/profile-schema-guide.md. The server prerender path mirrors them.

/// ── Catalog meta templates (profile, service, tabs, product, course) ────────
//
// Answer-first <title> / meta description built ONLY from real data, with graceful
// fallbacks. Titles stay <= 60 chars (host-authored names are never cut — the
// shortest candidate wins); descriptions land in 140–160 chars: the factual head
// always, host-authored text (bio / summary) clipped to fit, then true filler
// sentences until the floor. MIRRORED verbatim in
// server/controllers/prerenderController.js (bot shell); the committed parity
// fixture (__fixtures__/seoGraphParity.json) proves both paths agree.

const TITLE_MAX = 60;
const DESC_MAX = 160;
const DESC_MIN = 140;
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
// a/an for the word that follows ("an online", "an 8-min", "a PDF", "an SEO …").
// An all-caps acronym is read letter by letter, so F/H/L/M/N/R/S/X take "an".
const article = (w) => {
  const s = String(w || '');
  if (/^[A-Z]{2,}\b/.test(s)) return /^[AEFHILMNORSX]/.test(s) ? 'an' : 'a';
  return /^([aeiou]|8|11\b|18\b)/i.test(s) ? 'an' : 'a';
};
const firstFit = (cands, max = TITLE_MAX) => {
  const list = cands.filter(Boolean);
  return list.find((c) => c.length <= max) || list[list.length - 1];
};
const joinS = (...parts) => parts.filter(Boolean).join(' ');
// Cut at a word boundary with an ellipsis; '' when there is no useful room.
const clip = (s, n) => {
  const str = String(s || '');
  if (str.length <= n) return str;
  if (n < 24) return '';
  const cut = str.slice(0, n - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > 12 ? cut.slice(0, sp) : cut).replace(/[\s,;:.—-]+$/, '')}…`;
};
// First sentence of free text, always ending in terminal punctuation ('' if none).
export const firstSentence = (text) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const m = t.match(/^.+?[.!?](?=\s|$)/);
  const s = (m ? m[0] : t).trim();
  return /[.!?…]$/.test(s) ? s : `${s}.`;
};
// Whole sentences of free text that fit in n chars; if not even the first fits,
// that sentence cut at a word boundary.
const clipSentences = (text, n) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t || n <= 0) return '';
  const sentences = t.match(/.+?[.!?]+(?=\s|$)|.+$/g) || [t];
  let out = '';
  for (const raw of sentences) {
    const next = joinS(out, /[.!?…]$/.test(raw.trim()) ? raw.trim() : `${raw.trim()}.`);
    if (next.length > n) break;
    out = next;
  }
  return out || clip(firstSentence(t), n);
};
// Meta description from free text: whole sentences that fit in 155 chars, else the
// first sentence cut at a word boundary with a trailing "…". Never cuts mid-word.
export const clipTitle = (text, n = 65) => clip(text, n);
export const trimMeta = (text, n = 155) => {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : clipSentences(t, n);
};
// head (always) + flex (whole sentences, clipped to fit) + fillers (only to reach
// DESC_MIN) + tail. A filler may be [long, short] alternatives: the first that
// still fits is used, so one data-true sentence lands the 140–160 window. `flex`
// may be alternatives too (e.g. 3 item names, then 2, then 1): the first that
// fits whole wins, else the last one is clipped.
export const fitDescription = ({ head = [], flex = '', tail = '', fillers = [] } = {}) => {
  const base = joinS(...head);
  const build = (mid) => joinS(base, mid, tail);
  const room = DESC_MAX - build('').length - 1;
  const alts = (Array.isArray(flex) ? flex : [flex]).filter(Boolean);
  let mid = alts.slice(0, -1).find((a) => a.length <= room) || clipSentences(alts[alts.length - 1], room);
  for (const f of fillers) {
    if (build(mid).length >= DESC_MIN) break;
    const pick = (Array.isArray(f) ? f : [f]).filter(Boolean).find((alt) => build(joinS(mid, alt)).length <= DESC_MAX);
    if (pick) mid = joinS(mid, pick);
  }
  return clip(build(mid), DESC_MAX);
};
// "from ₹199" (cheapest paid) · "free" (all free) · '' (no prices).
const priceFrom = (prices = []) => {
  const p = prices.map(Number).filter((x) => Number.isFinite(x));
  const paid = p.filter((x) => x > 0);
  if (paid.length) return `from ${inr(Math.min(...paid))}`;
  return p.length ? 'free' : '';
};
const capFirst = (s) => String(s || '').replace(/^\w/, (c) => c.toUpperCase());

// Digital product types → human labels (lower-case for running text).
const PRODUCT_TYPE = { pdf: 'PDF', template: 'template', ebook: 'eBook', prompt_pack: 'prompt pack', resource: 'resource', other: 'digital product' };
const productType = (t) => PRODUCT_TYPE[t] || PRODUCT_TYPE.other;

// Profile: "{Name} — {Profession} in {City} | Meeticulous", parts dropped to fit.
export const profileMeta = ({ host = {}, services = [], rating = null } = {}) => {
  const name = host.name || 'Host';
  const prof = roleFor(host);
  const city = cityForSeo(host.location);
  const withProf = prof ? `${name} — ${prof}` : name;
  const withCity = city ? `${withProf} in ${city}` : withProf;
  const title = firstFit([`${withCity} | Meeticulous`, withCity, `${withProf} | Meeticulous`, withProf, `${name} | Meeticulous`, name]);
  const who = prof ? `${name} is ${article(prof)} ${prof}${city ? ` in ${city}` : ''}.`
    : city ? `${name} is based in ${city}.` : `${name} takes bookings on Meeticulous.`;
  const list = (services || []).filter((s) => s && s.title);
  const from = priceFrom(list.filter((s) => !s.price_on_request).map((s) => s.price));
  const offer = !list.length ? ''
    : from === 'free' ? `${list.length} free ${list.length === 1 ? 'service' : 'services'}`
    : `${plural(list.length, 'service')}${from ? ` ${from}` : ''}`;
  // Rating clause ONLY for real reviews of this host (never a platform default).
  const stars = rating && rating.count > 0 && rating.avg > 0
    ? `${Number(rating.avg).toFixed(1)}★ (${plural(rating.count, 'review')})` : '';
  const facts = [offer, stars].filter(Boolean).join(' · ');
  return {
    title,
    description: fitDescription({
      head: [who, facts && `${facts}.`],
      flex: firstSentence(host.bio),
      tail: 'Book online.',
      fillers: [['Pick a time that suits you and pay securely online.', 'Pay securely online.'], ['Instant confirmation and reminders.', 'Instant confirmation.']],
    }),
  };
};

// A service's summary line — short_description, else description — but never one
// that only repeats the title ("Code review. Code review." — audit G-3). '' if none.
// MIRRORED in client/src/utils/seo.js and server/services/seo/catalogSeo.js.
const sameText = (a, b) => String(a || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === String(b || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const serviceSummary = (service = {}) =>
  [service.short_description, service.description].find((t) => String(t || '').trim() && !sameText(t, service.title)) || '';

// Service: "Book a 30-min online {Service} with {Name} for ₹{price}. {summary}"
export const serviceDescription = ({ service = {}, vendor = {} } = {}) => {
  const t = service.title || 'Service';
  const dur = Number(service.duration) > 0 ? `${Number(service.duration)}-min ` : '';
  const lead = `${dur}${service.meeting_mode === 'offline' ? 'in-person' : 'online'}`;
  const price = service.price_on_request ? ''
    : Number(service.price) > 0 ? ` for ${inr(service.price)}`
    : service.price != null && Number(service.price) === 0 ? ' for free' : '';
  return fitDescription({
    head: [`Book ${article(lead)} ${lead} ${t}${vendor.name ? ` with ${vendor.name}` : ''}${price}.`],
    flex: firstSentence(serviceSummary(service)),
    fillers: [
      ['Pick a time that suits you and pay securely online.', 'Pay securely online.'],
      ['Instant confirmation and reminders.', 'Instant confirmation.'],
      service.price_on_request ? 'Price on request.' : '',
    ],
  });
};

// Profile tabs (/:username/products|courses|membership).
const TAB_TITLE = { products: 'Digital products', courses: 'Online courses' };
export const profileTabMeta = ({ tab, host = {}, items = [], program = null } = {}) => {
  const name = host.name || 'Host';
  const list = (items || []).filter((i) => i && (i.title || i.name));
  const n = list.length;
  // Top item names, 3 → 2 → 1, whichever fits whole.
  const namesFit = (prefix) => [3, 2, 1].filter((k) => k <= n)
    .map((k) => `${prefix} ${list.slice(0, k).map((i) => i.title || i.name).join(', ')}.`);
  if (tab === 'membership') {
    const prog = (program && program.name) || '';
    const title = prog
      ? firstFit([`${prog} — membership by ${name}`, `${prog} — membership`, prog])
      : firstFit([`Membership by ${name}`, 'Membership']);
    const paid = list.filter((t) => t.type !== 'free').map((t) => t.price_inr);
    const from = priceFrom(paid.length ? paid : list.map(() => 0));
    const fromTxt = from === 'free' ? 'free to join' : from ? `${from}/month` : '';
    return {
      title,
      description: fitDescription({
        head: [`Join ${prog ? `${prog}, ${name}'s membership` : `${name}'s membership`}${n ? ` — ${plural(n, 'tier')}${fromTxt ? ` ${fromTxt}` : ''}` : ''}.`],
        flex: namesFit('Tiers:'),
        tail: 'Cancel anytime.',
        fillers: [
          firstSentence(program && program.blurb),
          ['Members-only posts unlock as soon as you join.', 'Member posts unlock on joining.'],
          paid.length ? 'Billed monthly.' : '',
        ],
      }),
    };
  }
  const label = TAB_TITLE[tab];
  if (!label) return { title: '', description: '' };
  const noun = tab === 'products' ? 'digital product' : 'online course';
  const from = priceFrom(list.map((i) => i.price));
  const fromTxt = from === 'free' ? (n > 1 ? 'all free' : 'free') : from;
  return {
    title: firstFit([`${label} by ${name} (${n})`, `${label} by ${name}`, label]),
    description: fitDescription({
      head: [`${plural(n, noun)} by ${name}${fromTxt ? `, ${fromTxt}` : ''}.`],
      flex: namesFit('Includes'),
      tail: tab === 'products' ? 'Instant download after secure payment.' : 'Buy once, lifetime access.',
      fillers: tab === 'products'
        ? [['Pay with UPI, card or wallet.', 'UPI, card or wallet.'], `More on ${name}'s profile.`]
        : [['Watch every lesson anytime, on any device.', 'Watch anytime.'], 'Pay securely online.'],
    }),
  };
};

// Product: "{Product} — {Type} by {Name}" (type dropped first when it won't fit).
export const productMeta = ({ product = {}, host = {} } = {}) => {
  const t = product.title || 'Digital product';
  const name = host.name || 'Host';
  const type = productType(product.type);
  const free = Number(product.price) === 0;
  return {
    title: firstFit([`${t} — ${capFirst(type)} by ${name}`, `${t} — ${name}`, t]),
    description: fitDescription({
      head: [`${capFirst(type)} by ${name}.`],
      flex: product.short_description || product.description,
      tail: free ? 'Free, instant download.' : `${inr(product.price)}, instant download.`,
      fillers: [
        free ? 'Verify with a one-time code to get it.' : ['Pay securely with UPI, card or wallet.', 'UPI, card or wallet.'],
        [`Sold by ${name} on Meeticulous.`, `Sold by ${name}.`],
        [`More digital products on ${name}'s profile.`, `More on ${name}'s profile.`],
      ],
    }),
  };
};

// Course: "{Course} — course by {Name}". Lessons carry no duration today, so
// hours are omitted rather than guessed.
export const courseMeta = ({ course = {}, host = {} } = {}) => {
  const t = course.title || 'Course';
  const name = host.name || 'Host';
  const lessons = Number(course.lesson_count ?? (course.course_lessons || []).length) || 0;
  const free = Number(course.price) === 0;
  return {
    title: firstFit([`${t} — course by ${name}`, `${t} — ${name}`, t]),
    description: fitDescription({
      head: [lessons ? `${plural(lessons, 'video lesson')} by ${name}.` : `Online course by ${name}.`],
      flex: course.description,
      tail: free ? 'Free, lifetime access.' : `${inr(course.price)}, lifetime access.`,
      fillers: [['Buy once, watch every lesson anytime, on any device.', 'Buy once, watch anytime.'], 'Pay securely online.'],
    }),
  };
};

// Readable, unique anchors for membership tiers (#<tier-slug>, -2 on a clash).
export const tierAnchors = (tiers = []) => {
  const used = new Set();
  return (tiers || []).map((t) => {
    const base = String((t && t.name) || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'tier';
    let slug = base;
    for (let n = 2; used.has(slug); n += 1) slug = `${base}-${n}`;
    used.add(slug);
    return slug;
  });
};

// ── Profile (host) ───────────────────────────────────────────────────────────

export const resolveProfileSeo = ({ host = {}, services = [], rating = null, siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  const name = host.name || 'Host';
  const meta = profileMeta({ host, services, rating });
  const title = host.seo_title || meta.title;
  const description = host.seo_description || meta.description;

  return {
    title,
    description,
    // The template line (real data) is also the visible answer-first summary.
    summary: meta.description,
    ogTitle: host.og_title || host.seo_title || name,
    ogDescription: host.og_description || description,
    image: host.seo_image || host.profile_image || brandCard(site),
    canonical: host.username ? `${site}/${host.username}` : site,
    // A profile with no bookable service is a thin page (name + empty shell), so
    // keep it out of the index but let crawlers follow its links. Mirrors
    // prerenderController + the sitemap host filter.
    indexable: host.is_indexable !== false && host.is_verified === true && (services || []).length > 0,
    robots: host.is_indexable === false ? robotsFor(false)
      : host.is_verified !== true ? 'noindex,follow'
      : (services || []).length ? robotsFor(true) : 'noindex,follow',
  };
};

// Profile tab pages (/:username/products|courses|membership): their own title,
// description and canonical on top of resolveProfileSeo (robots/image unchanged).
// MIRRORS server prerenderController resolveProfileTabMeta (profileTabMeta).
export const profileTabSeo = ({ tab, host = {}, items = [], program = null, siteUrl = SITE_URL } = {}) => {
  if (!['products', 'courses', 'membership'].includes(tab)) return {};
  const { title, description } = profileTabMeta({ tab, host, items, program });
  return {
    title, description, summary: description, ogTitle: title, ogDescription: description,
    canonical: `${trimSlash(siteUrl)}/${host.username}/${tab}`,
  };
};

// Robots for a catalog item page (product/course): follows the host's listability
// (the same gate as the profile + sitemap); noindex inside the ?preview=1 frame.
export const catalogRobots = (host = {}, preview = false) => (preview ? 'noindex'
  : host.is_indexable === false ? 'noindex,nofollow'
  : host.is_verified === true ? 'index,follow' : 'noindex,follow');

// Public catalog item URLs — slug only, never a UUID.
export const productPath = (username, slug) => `/${username}/products/${slug}`;
export const coursePath = (username, slug) => `/${username}/courses/${slug}`;

// Identity links backing schema.org sameAs — mirrors server sameAsFrom()
// (server/services/seo/pageContentModel.js). Reads host.social_links (JSONB),
// keeping only real http(s) identity URLs (drops email/whatsapp + blanks).
const SAMEAS_SOCIALS = ['instagram', 'youtube', 'linkedin', 'facebook', 'twitter', 'website', 'github'];
const sameAsFromSocials = (social = {}) => [...new Set(
  SAMEAS_SOCIALS
    .map((k) => (typeof social[k] === 'string' ? social[k].trim() : ''))
    .filter((v) => /^https?:\/\//i.test(v)),
)];

// Category slugs → human topic labels for Person.knowsAbout / occupationalCategory
// (e.g. 'startup-advisor' → 'Startup Advisor'). MIRRORS the same helper in the
// server prerender path (prerenderController.js) — keep both in sync. Topics are an
// AEO/entity-clarity signal: they tell answer engines what this person is known for.
const humanizeSlug = (s) => String(s || '').replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());

// Role for machine-facing copy (meta title/description, FAQ, about line, Person.jobTitle).
// The "Host title" field (profiles.profession) is free text, so hosts put taglines there
// ("I Started This") and the "{name} is a {role}" templates read as broken English. The
// curated category wins; the typed title is used only when it reads like a job noun;
// otherwise no role (callers fall back to "takes bookings on Meeticulous"). The visible
// page still shows the typed title. Internal categories (team accounts) are skipped.
// MIRRORS roleFor in server/services/seo/catalogSeo.js — keep both in sync.
const FIRST_PERSON = /\b(i|i'm|im|me|my|we|our|us)\b/i;
const looksLikeRole = (s) => !!s && s.split(/\s+/).length <= 4 && !/[.!?]/.test(s) && !FIRST_PERSON.test(s) && !/meeticulous/i.test(s);
export const roleFor = (host = {}) => {
  const cat = humanizeSlug(host.primary_category);
  if (looksLikeRole(cat)) return cat;
  const typed = String(host.profession || '').trim();
  return looksLikeRole(typed) ? typed : '';
};
const knowsAboutFrom = (host = {}) => [...new Set(
  [host.primary_category, ...(Array.isArray(host.categories) ? host.categories : [])]
    .filter(Boolean).map(humanizeSlug),
)];

// ── Host entity graph (profiles, services, products) ──────────────────────────
//
// One linked @graph per public host page (docs/seo/profile-schema-guide.md). The
// host is ONE `Person` entity (@id `${site}/${username}#person`) shared by @id
// across the profile page and every service page, so Google and answer engines
// treat the host as a single entity instead of a new one per URL. Mirrored
// VERBATIM in server/controllers/prerenderController.js (buildProfileGraph /
// buildServiceGraph) — the parity test proves client and server emit the same
// JSON-LD for the same input. Keep both paths in sync.
//
// Honesty rules (unchanged, non-negotiable): no price on price-on-request offers;
// aggregateRating only behind real, entity-specific reviews; city-only location
// and only for in-person hosts; never a phone/email/street address here.

const absUrl = (site, p) => (/^https?:/i.test(p) ? p : `${site}${String(p || '').startsWith('/') ? '' : '/'}${p || ''}`);

// WebSite node so `isPartOf`/`publisher` @id refs resolve on a page crawled alone
// (matches articleGraphJsonLd). Pairs with orgNode (defined below, reused here).
const websiteNode = (site) => ({
  '@type': 'WebSite', '@id': `${site}/#website`, url: `${site}/`,
  name: 'Meeticulous', publisher: { '@id': `${site}/#organization` }, inLanguage: 'en-IN',
});

// 1–5 rating. bestRating/worstRating make the scale explicit for every engine.
const aggregateRatingNode = (avg, count) =>
  ({ '@type': 'AggregateRating', ratingValue: avg, reviewCount: count, bestRating: 5, worstRating: 1 });

const breadcrumbNode = (items, site, id) => ({
  '@type': 'BreadcrumbList', '@id': id,
  itemListElement: (items || [])
    .filter((it) => it && it.name && it.path)
    .map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absUrl(site, it.path) })),
});

const faqGraphNode = (faqs, id) => ({
  '@type': 'FAQPage', '@id': id,
  mainEntity: (faqs || [])
    .filter((f) => f && f.q && f.a)
    .map((f) => ({ '@type': 'Question', name: String(f.q), acceptedAnswer: { '@type': 'Answer', text: String(f.a) } })),
});

// Full Person node (the host's identity) — lives on the profile page graph.
const profilePersonNode = ({ host = {}, services = [], rating = null, site } = {}) => {
  const url = host.username ? `${site}/${host.username}` : site;
  const sameAs = sameAsFromSocials(host.social_links);
  const knowsAbout = knowsAboutFrom(host);
  // City (+ IN) only when the host has at least one in-person service — same gate
  // as the city in the <title>. Online-only host carries no locality.
  const hasOffline = (services || []).some((s) => s && s.meeting_mode === 'offline');
  const city = hasOffline ? cityForSeo(host.location) : null;
  const offers = (Array.isArray(services) ? services : [])
    .filter((s) => s && s.title)
    .map((s) => ({
      '@type': 'Offer',
      // Omit price AND currency on price-on-request, matching the service Offer.
      ...(s.price_on_request ? {} : { price: String(s.price ?? 0), priceCurrency: s.currency || 'INR' }),
      url: s.slug ? `${url}/${s.slug}` : url,
      itemOffered: { '@id': s.slug ? `${url}/${s.slug}#service` : `${url}#service` },
    }));
  return {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: host.name || 'Host',
    url,
    jobTitle: roleFor(host) || undefined,
    description: host.seo_description || host.bio || undefined,
    image: upscaleAvatar(host.seo_image || host.profile_image) || undefined,
    ...(sameAs.length ? { sameAs } : {}),
    ...(roleFor(host) ? {
      hasOccupation: {
        '@type': 'Occupation',
        name: roleFor(host),
        ...(host.primary_category ? { occupationalCategory: humanizeSlug(host.primary_category) } : {}),
      },
    } : {}),
    ...(knowsAbout.length ? { knowsAbout } : {}),
    ...(city ? { workLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: 'IN' } } } : {}),
    ...(offers.length ? { makesOffer: offers } : {}),
    // Host's OWN rating only (never a platform default — those aren't reviews of
    // this person; the platform rating lives on the homepage node).
    ...(rating && rating.count > 0 && rating.avg > 0 ? { aggregateRating: aggregateRatingNode(rating.avg, rating.count) } : {}),
  };
};

// Minimal Person stub for a service/product/course/tab page, so the `provider` /
// `seller` @id resolves without the full profile page (the full Person lives on
// the profile). Carries sameAs when the payload has social_links, so the SAME
// Person @id is identified the same way on every page of the host.
const personStubNode = ({ host = {}, site } = {}) => {
  const url = host.username ? `${site}/${host.username}` : site;
  const sameAs = sameAsFromSocials(host.social_links || {});
  return { '@type': 'Person', '@id': `${url}#person`, name: host.name || 'Host', url, ...(sameAs.length ? { sameAs } : {}) };
};

/**
 * profileGraphJsonLd — the ONE structured-data object a host profile emits.
 * Graph: WebSite, Organization, ProfilePage, Person (full), BreadcrumbList, and a
 * FAQPage ONLY when the caller passes host-specific FAQs (see §5.3 of the guide —
 * generic template FAQs are not emitted). Breadcrumb is Home → Host (no profession
 * level, per owner decision 2026-11-04).
 */
export const profileGraphJsonLd = ({ host = {}, siteUrl = SITE_URL, services = [], rating = null, faqs = [], name } = {}) => {
  const site = trimSlash(siteUrl);
  const url = host.username ? `${site}/${host.username}` : site;
  const person = profilePersonNode({ host, services, rating, site });
  const graph = [
    websiteNode(site),
    orgNode(site),
    {
      '@type': 'ProfilePage',
      '@id': url,
      url,
      ...(name ? { name } : {}),
      inLanguage: 'en-IN',
      ...(host.updated_at ? { dateModified: host.updated_at } : {}),
      isPartOf: { '@id': `${site}/#website` },
      // Meeticulous publishes the page (NOT the host's employer — never Person.worksFor).
      publisher: { '@id': `${site}/#organization` },
      mainEntity: { '@id': person['@id'] },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    person,
    breadcrumbNode([
      { name: 'Home', path: '/' },
      { name: host.name || 'Host', path: `/${host.username}` },
    ], site, `${url}#breadcrumb`),
  ];
  if (faqs && faqs.length) graph.push(faqGraphNode(faqs, `${url}#faq`));
  return { '@context': 'https://schema.org', '@graph': graph };
};

/**
 * serviceGraphJsonLd — the ONE structured-data object a service page emits.
 * Graph: WebSite, Organization, Service (+ Offer), the host Person stub,
 * BreadcrumbList (Home → Host → Service), and a FAQPage when FAQs are shown.
 */
export const serviceGraphJsonLd = ({ service = {}, vendor = {}, siteUrl = SITE_URL, avgRating, reviewCount, faqs = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const hostUrl = vendor.username ? `${site}/${vendor.username}` : site;
  const url = vendor.username && service.slug ? `${site}/${vendor.username}/${service.slug}` : site;
  const offline = service.meeting_mode === 'offline';
  const city = offline ? cityForSeo(vendor.location) : null;
  const duration = Number(service.duration);
  const serviceNode = {
    '@type': 'Service',
    '@id': `${url}#service`,
    name: service.title || 'Service',
    url,
    description: service.seo_description || serviceSummary(service) || undefined,
    ...(service.category_label ? { serviceType: service.category_label } : {}),
    ...(vendor.profession ? { category: vendor.profession } : {}),
    ...(service.seo_image || service.thumbnail_url ? { image: service.seo_image || service.thumbnail_url } : {}),
    ...(service.updated_at ? { dateModified: service.updated_at } : {}),
    provider: { '@id': `${hostUrl}#person` },
    // In-person service with a real city → City; otherwise the service is online
    // nationwide → Country India. Never guess a city we don't have.
    areaServed: city ? { '@type': 'City', name: city } : { '@type': 'Country', name: 'India' },
    availableChannel: {
      '@type': 'ServiceChannel',
      serviceUrl: vendor.username && service.slug ? `${site}/${vendor.username}/booking/${service.slug}` : url,
      availableLanguage: { '@type': 'Language', name: 'English' },
    },
    offers: {
      '@type': 'Offer',
      // Price-on-request hides the fee → omit the numeric price from the Offer too.
      ...(service.price_on_request ? {} : { price: String(service.price ?? 0), priceCurrency: service.currency || 'INR' }),
      availability: 'https://schema.org/InStock',
      url,
      ...(duration > 0 ? { eligibleDuration: { '@type': 'QuantitativeValue', value: duration, unitCode: 'MIN' } } : {}),
    },
    ...(reviewCount > 0 && avgRating > 0 ? { aggregateRating: aggregateRatingNode(avgRating, reviewCount) } : {}),
  };
  const graph = [
    websiteNode(site),
    orgNode(site),
    serviceNode,
    personStubNode({ host: vendor, site }),
    breadcrumbNode([
      { name: 'Home', path: '/' },
      { name: vendor.name || vendor.username, path: `/${vendor.username}` },
      { name: service.title, path: `/${vendor.username}/${service.slug}` },
    ], site, `${url}#breadcrumb`),
  ];
  if (faqs && faqs.length) graph.push(faqGraphNode(faqs, `${url}#faq`));
  return { '@context': 'https://schema.org', '@graph': graph };
};

/**
 * Catalog graphs — product, course, profile tabs, membership. Each is ONE @graph:
 * WebSite, Organization, the page's entity, the host Person stub (same @id as the
 * profile), BreadcrumbList (Home › {Name} › {Tab} › {Item}) and a FAQPage only
 * when the caller passes the FAQ the page visibly renders. URLs are slug-only
 * (never a UUID). No aggregateRating: these items have no reviews of their own.
 * MIRRORED in server/controllers/prerenderController.js (parity fixture).
 */
const TAB_CRUMB = { products: 'Products', courses: 'Courses', membership: 'Membership' };
const IN_STOCK = 'https://schema.org/InStock';
// datePublished / dateModified from a row's created_at / updated_at (freshness).
const rowDates = (row = {}) => ({
  ...(row.created_at ? { datePublished: row.created_at } : {}),
  ...(row.updated_at ? { dateModified: row.updated_at } : {}),
});
const newest = (rows = []) => (rows || []).map((r) => r && r.updated_at).filter(Boolean).sort().pop();

const catalogCrumbs = (host, tab, item) => [
  { name: 'Home', path: '/' },
  { name: host.name || host.username, path: `/${host.username}` },
  { name: TAB_CRUMB[tab], path: `/${host.username}/${tab}` },
  ...(item ? [{ name: item.name, path: item.path }] : []),
];

const withFaq = (graph, faqs, url) => {
  if (faqs && faqs.length) graph.push(faqGraphNode(faqs, `${url}#faq`));
  return { '@context': 'https://schema.org', '@graph': graph };
};

const formatProductBytes = (bytes) => {
  const b = Number(bytes);
  if (!(b > 0)) return '';
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
};

// Product page (/:username/products/:slug). `product` is the public payload with
// the host nested as `profiles`; `username` comes from the route.
export const productGraphJsonLd = ({ product = {}, username, siteUrl = SITE_URL, faqs = [], avgRating, reviewCount } = {}) => {
  const site = trimSlash(siteUrl);
  const host = { ...(product.profiles || {}), username: username || (product.profiles || {}).username };
  const hostUrl = `${site}/${host.username}`;
  const url = product.slug ? `${site}${productPath(host.username, product.slug)}` : `${hostUrl}/products`;
  const sizeLabel = formatProductBytes(product.file_size_bytes);
  const inc = (Array.isArray(product.included_items) ? product.included_items : [])
    .map((x) => String(x || '').trim()).filter(Boolean);
  const productNode = {
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.title || 'Digital product',
    url,
    description: product.short_description || product.description || undefined,
    category: capFirst(productType(product.type)),
    ...(product.thumbnail_url ? { image: product.thumbnail_url } : {}),
    // Spec facts the page shows (audit G-5). MIRRORED client seo.js ↔ server prerender.
    additionalProperty: [
      { '@type': 'PropertyValue', name: 'Format', value: capFirst(productType(product.type)) },
      { '@type': 'PropertyValue', name: 'Delivery', value: 'Instant download' },
      ...(sizeLabel ? [{ '@type': 'PropertyValue', name: 'File size', value: sizeLabel }] : []),
      ...(inc.length ? [{ '@type': 'PropertyValue', name: 'Includes', value: inc.join(', ') }] : []),
    ],
    offers: {
      '@type': 'Offer',
      price: String(product.price ?? 0),
      priceCurrency: product.currency || 'INR',
      availability: IN_STOCK,
      url,
      seller: { '@id': `${hostUrl}#person` },
    },
    ...(Number(reviewCount) > 0 && Number(avgRating) > 0
      ? { aggregateRating: aggregateRatingNode(Number(avgRating), Number(reviewCount)) }
      : {}),
  };
  const pageNode = {
    '@type': 'ItemPage', '@id': `${url}#webpage`, url, name: productNode.name, inLanguage: 'en-IN',
    isPartOf: { '@id': `${site}/#website` }, breadcrumb: { '@id': `${url}#breadcrumb` },
    mainEntity: { '@id': productNode['@id'] }, ...rowDates(product),
  };
  return withFaq([
    websiteNode(site), orgNode(site), pageNode, productNode, personStubNode({ host, site }),
    breadcrumbNode(catalogCrumbs(host, 'products', product.slug && { name: productNode.name, path: productPath(host.username, product.slug) }), site, `${url}#breadcrumb`),
  ], faqs, url);
};

// Course page (/:username/courses/:slug).
export const courseGraphJsonLd = ({ course = {}, username, siteUrl = SITE_URL, faqs = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const host = { ...(course.profiles || {}), username: username || (course.profiles || {}).username };
  const hostUrl = `${site}/${host.username}`;
  const url = course.slug ? `${site}${coursePath(host.username, course.slug)}` : `${hostUrl}/courses`;
  const name = course.title || 'Course';
  const price = Number(course.price ?? 0);
  const courseNode = {
    '@type': 'Course',
    '@id': `${url}#course`,
    name,
    url,
    // Course rich results REQUIRE a description; fall back to a factual line.
    description: course.description || `${name} — an online course by ${host.name || 'the host'}.`,
    ...(course.thumbnail_url ? { image: course.thumbnail_url } : {}),
    provider: { '@id': `${hostUrl}#person` },
    inLanguage: 'en',
    // Lessons carry no duration, so no courseWorkload is claimed.
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online' },
    // The lesson list the page shows, as the syllabus (audit G-5). MIRRORED both paths.
    ...((course.course_lessons || []).some((l) => l && l.title)
      ? { syllabusSections: course.course_lessons.filter((l) => l && l.title).map((l) => ({ '@type': 'Syllabus', name: l.title })) }
      : {}),
    ...rowDates(course),
    offers: {
      '@type': 'Offer',
      category: price > 0 ? 'Paid' : 'Free',
      price: String(price),
      priceCurrency: course.currency || 'INR',
      availability: IN_STOCK,
      url,
    },
  };
  return withFaq([
    websiteNode(site), orgNode(site), courseNode, personStubNode({ host, site }),
    breadcrumbNode(catalogCrumbs(host, 'courses', course.slug && { name, path: coursePath(host.username, course.slug) }), site, `${url}#breadcrumb`),
  ], faqs, url);
};

// Products / courses tab: CollectionPage + ItemList of the items (url + name).
export const profileTabGraphJsonLd = ({ tab, host = {}, items = [], siteUrl = SITE_URL, name, description, faqs = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const hostUrl = `${site}/${host.username}`;
  const url = `${hostUrl}/${tab}`;
  const toPath = tab === 'courses' ? coursePath : productPath;
  const listed = (items || []).filter((i) => i && i.slug && i.title);
  return withFaq([
    websiteNode(site), orgNode(site),
    {
      '@type': 'CollectionPage', '@id': url, url,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
      inLanguage: 'en-IN',
      ...(newest(listed) ? { dateModified: newest(listed) } : {}),
      isPartOf: { '@id': `${site}/#website` },
      about: { '@id': `${hostUrl}#person` },
      mainEntity: { '@id': `${url}#list` },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    {
      '@type': 'ItemList', '@id': `${url}#list`, numberOfItems: listed.length,
      itemListElement: listed.map((i, n) => ({ '@type': 'ListItem', position: n + 1, url: `${site}${toPath(host.username, i.slug)}`, name: i.title })),
    },
    personStubNode({ host, site }),
    breadcrumbNode(catalogCrumbs(host, tab), site, `${url}#breadcrumb`),
  ], faqs, url);
};

// Membership tab: CollectionPage + ItemList whose items ARE the tiers — one
// Product per tier (all on this page, addressed by #<tier-slug>) with a monthly
// UnitPriceSpecification (P1M / MON). Free tiers carry a ₹0 Offer, no billing spec.
export const membershipGraphJsonLd = ({ host = {}, program = {}, tiers = [], siteUrl = SITE_URL, name, description, faqs = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const hostUrl = `${site}/${host.username}`;
  const url = `${hostUrl}/membership`;
  const live = (tiers || []).filter((t) => t && t.name);
  const anchors = tierAnchors(live);
  const prog = (program && program.name) || 'Membership';
  return withFaq([
    websiteNode(site), orgNode(site),
    {
      '@type': 'CollectionPage', '@id': url, url,
      ...(name ? { name } : {}),
      ...(description ? { description } : {}),
      inLanguage: 'en-IN',
      ...rowDates(program || {}),
      isPartOf: { '@id': `${site}/#website` },
      about: { '@id': `${hostUrl}#person` },
      mainEntity: { '@id': `${url}#list` },
      breadcrumb: { '@id': `${url}#breadcrumb` },
    },
    {
      '@type': 'ItemList', '@id': `${url}#list`, numberOfItems: live.length,
      itemListElement: live.map((t, i) => {
        const tierUrl = `${url}#${anchors[i]}`;
        const price = t.type === 'free' ? 0 : Number(t.price_inr) || 0;
        const yearly = price > 0 ? Number(t.price_inr_yearly) || 0 : 0;
        // A tier that cannot be bought yet is not "in stock".
        const offer = (amount, billingDuration, unitCode) => ({
          '@type': 'Offer', price: String(amount), priceCurrency: 'INR', availability: t.opening_soon ? 'https://schema.org/PreOrder' : IN_STOCK, url: tierUrl,
          seller: { '@id': `${hostUrl}#person` },
          ...(amount > 0 ? {
            priceSpecification: {
              '@type': 'UnitPriceSpecification', price: String(amount), priceCurrency: 'INR',
              billingDuration, unitCode,
            },
          } : {}),
        });
        const perks = (Array.isArray(t.perks) ? t.perks : []).filter(Boolean);
        return {
          '@type': 'ListItem', position: i + 1,
          item: {
            '@type': 'Product', '@id': tierUrl, name: `${prog} — ${t.name}`, url: tierUrl,
            ...(t.description || perks.length ? { description: t.description || perks.join('; ') } : {}),
            ...(t.cover_url ? { image: t.cover_url } : {}),
            offers: yearly > 0 ? [offer(price, 'P1M', 'MON'), offer(yearly, 'P1Y', 'ANN')] : offer(price, 'P1M', 'MON'),
          },
        };
      }),
    },
    personStubNode({ host, site }),
    breadcrumbNode(catalogCrumbs(host, 'membership'), site, `${url}#breadcrumb`),
  ], faqs, url);
};

// ── Blog post ────────────────────────────────────────────────────────────────

const BLOG_SUFFIX = ' | Meeticulous Blog';

// Blog was the one public page type without a resolver, so BlogPost built its meta
// inline: it appended BLOG_SUFFIX unconditionally (overflowing 60 chars on long
// headlines → truncated in results) and used the raw excerpt as the description
// (frequently > 160 → truncated). Both now go through here.
//   • title: admin seo_title verbatim; else the headline + brand suffix ONLY when
//     the whole thing still fits Google's ~60-char window (a long headline alone is
//     more useful than a headline whose brand tag gets cut off).
//   • description: admin seo_description; else the excerpt truncated to 160.
export const resolveBlogSeo = ({ post = {}, siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  const headline = post.title || 'Meeticulous Blog';
  const title = post.seo_title
    || (headline.length + BLOG_SUFFIX.length <= 60 ? `${headline}${BLOG_SUFFIX}` : headline);
  const description = post.seo_description
    || truncate(post.excerpt || `Read ${headline} on the Meeticulous blog.`, 160);
  return {
    title,
    description,
    canonical: post.slug ? `${site}/blog/${post.slug}` : `${site}/blog`,
    indexable: post.is_indexable !== false,
    robots: robotsFor(post.is_indexable),
  };
};

// ── Shared brand / page builders ─────────────────────────────────────────────

// Official brand profiles — used for Organization.sameAs (entity disambiguation
// for SEO/GEO). Feeds orgNode(), so every page that inlines the canonical
// Organization (home, /for/*, /compare, product, blog) gets the same identity
// links. Founder-supplied, verified live accounts. Keep in sync with the Footer
// social links.
export const ORG_SAME_AS = [
  'https://www.linkedin.com/company/meeticulous',
  'https://www.instagram.com/meeticulousapp',
  'https://www.facebook.com/meeticulousapp',
  'https://x.com/meeticulous',
];

// Legal entity + a support contact point. Source of truth is the company's own
// published legal pages (/privacy, /terms) — Rajmudra Media LLP since 2026-10-31
// (was Timewheel Internet Private Limited). Added to the Organization node for
// NAP consistency and entity disambiguation (Google knowledge panel + GEO). Keep
// in sync with the legal pages.
// ORG_ADDRESS is the Eureka CoWorking office in Nagpur (owner request
// 2026-10-31; same address as the legal pages). It is still left OUT of the
// The one sentence that says what Meeticulous is. Reuse it word for word.
// Copies that cannot import it: server prerenderController orgNode, client/public/llms.txt
// and the three AI catalog JSON files.
export const DEFINITION = 'Meeticulous is appointment booking infrastructure for coaches, clinics, consultants and independent professionals in India.';
export const ORG_DESCRIPTION = `${DEFINITION} Take appointments and sell products, courses and memberships from one page.`;
// Organization JSON-LD — only the /contact map reads it.
export const ORG_LEGAL_NAME = 'Rajmudra Media LLP';
export const ORG_ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: 'Eureka CoWorking, 2nd & 4th floor, 11, Friends Colony, Mate Square, Pratap Nagar Rd, P & T Colony, Kotwal Nagar, Pratap Nagar',
  addressLocality: 'Nagpur',
  addressRegion: 'Maharashtra',
  postalCode: '440022',
  addressCountry: 'IN',
};
export const ORG_CONTACT_POINT = {
  '@type': 'ContactPoint',
  contactType: 'customer support',
  email: 'team@meeticulous.com',
  availableLanguage: ['en', 'hi'],
};

// Canonical Organization node. Pages that need it inline it into their JSON-LD
// so the brand entity is consistent everywhere (never hand-roll a second one).
export const organizationJsonLd = ({ siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Meeticulous',
    legalName: ORG_LEGAL_NAME,
    url: `${site}/`,
    // On-domain 512x512 brand mark. Was /logo-512.png — a file that does not
    // exist in client/public (dead 404 on every page that inlines this node),
    // so Google silently dropped the Organization logo. web-app-manifest-512x512.png
    // is a real, shipped, genuinely-512px asset.
    logo: `${site}/web-app-manifest-512x512.png`,
    description: ORG_DESCRIPTION,
    contactPoint: ORG_CONTACT_POINT,
    ...(ORG_SAME_AS.length ? { sameAs: ORG_SAME_AS } : {}),
  };
};

// BreadcrumbList from an ordered [{ name, path }] trail. Paths are site-relative
// ('/x') or absolute; the crawler shows the trail and can render breadcrumb rich
// results. Home is the caller's responsibility (pass it first).
export const breadcrumbJsonLd = ({ items = [], siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  const abs = (p) => (/^https?:/i.test(p) ? p : `${site}${p.startsWith('/') ? '' : '/'}${p}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: (items || [])
      .filter((it) => it && it.name && it.path)
      .map((it, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: it.name,
        item: abs(it.path),
      })),
  };
};

// CollectionPage for a public list/index page. `items` (optional [{ url, name }])
// becomes an embedded ItemList so the crawler sees the page's members; omit it
// and no mainEntity is emitted.
export const collectionPageJsonLd = ({ name, description, url, siteUrl = SITE_URL, items = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const abs = (p) => (/^https?:/i.test(p) ? p : `${site}${String(p || '').startsWith('/') ? '' : '/'}${p || ''}`);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: url ? abs(url) : `${site}/`,
  };
  if (Array.isArray(items) && items.length) {
    ld.mainEntity = {
      '@type': 'ItemList',
      itemListElement: items
        .filter((it) => it && it.url && it.name)
        .map((it, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(it.url), name: it.name })),
    };
  }
  return ld;
};

// FAQPage from [{ q, a }]. `a` may contain plain text; strip to a safe string.
// `reviewedUrl` (opt-in): add the founder byline — only on pages that render <PageByline />.
export const faqJsonLd = ({ faqs = [], reviewedUrl } = {}) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  ...(reviewedUrl ? inlineByline(trimSlash(SITE_URL), reviewedUrl) : {}),
  mainEntity: (faqs || [])
    .filter((f) => f && f.q && f.a)
    .map((f) => ({
      '@type': 'Question',
      name: String(f.q),
      acceptedAnswer: { '@type': 'Answer', text: String(f.a) },
    })),
});

// Organization as a @graph node (with a stable @id and an ImageObject logo), for
// pages that build a single @graph and reference the org by @id. The standalone
// organizationJsonLd above stays as-is for pages that inline the org directly.
// On-domain, real 512x512 asset (see organizationJsonLd note) — /logo-512.png
// never existed, so the @graph logo ImageObject 404'd everywhere it was used.
const LOGO_URL = (site) => `${site}/web-app-manifest-512x512.png`;
const orgNode = (site) => ({
  '@type': 'Organization',
  '@id': `${site}/#organization`,
  name: 'Meeticulous',
  legalName: ORG_LEGAL_NAME,
  url: `${site}/`,
  logo: { '@type': 'ImageObject', '@id': `${site}/#logo`, url: LOGO_URL(site), contentUrl: LOGO_URL(site), width: 512, height: 512 },
  description: ORG_DESCRIPTION,
  contactPoint: ORG_CONTACT_POINT,
  ...(ORG_SAME_AS.length ? { sameAs: ORG_SAME_AS } : {}),
});

// Founder byline (audit M-1) for /features, /compare, /for, /glossary and /help.
// `page` spreads into the page's own WebPage-type node; `person` is the founder's
// Person node, with the same @id as his host profile (/sndatarkar) so both pages
// describe one entity. Pages that use this MUST render <PageByline /> so the
// schema matches what a reader sees. Date: data/pageReviews.js (never bulk-bumped).
export const reviewByline = (site, pageUrl, date = reviewedOn(pageUrl)) => {
  const personId = `${site}${FOUNDER.path}#person`;
  return {
    page: { author: { '@id': personId }, reviewedBy: { '@id': personId }, lastReviewed: date, dateModified: date },
    person: {
      '@type': 'Person',
      '@id': personId,
      name: FOUNDER.name,
      jobTitle: FOUNDER.jobTitle,
      url: `${site}${FOUNDER.path}`,
      worksFor: { '@id': `${site}/#organization` },
      sameAs: FOUNDER.sameAs,
    },
  };
};
// Same facts for a standalone (non-@graph) node: the Person is inlined.
const inlineByline = (site, pageUrl, date) => {
  const { page, person } = reviewByline(site, pageUrl, date);
  return { ...page, author: person };
};

// Static marketing pages (home, /pricing, /how-it-works, …): the canonical
// Organization (logo + ORG_SAME_AS) and, with `byline`, the founder byline as a
// WebPage (author/reviewedBy/dateModified) + Person node. Append it to the page's
// own JSON-LD; the page must then drop any hand-rolled Organization node and,
// with `byline`, render <PageByline /> so the schema matches what a reader sees.
// `path` is site-relative, e.g. '/pricing' ('/' for home). `date` overrides the
// pageReviews.js date for a page with its own record (changelog: latest release);
// pass the same date to <PageByline date>.
export const marketingEntityJsonLd = (path, { byline = true, date, siteUrl = SITE_URL } = {}) => {
  const site = trimSlash(siteUrl);
  const graph = [orgNode(site)];
  if (byline) {
    const url = `${site}${path}`;
    const { page, person } = reviewByline(site, path, date || undefined);
    graph.push({ '@type': 'WebPage', '@id': `${url}#webpage`, url, publisher: { '@id': `${site}/#organization` }, ...page }, person);
  }
  return { '@context': 'https://schema.org', '@graph': graph };
};

/**
 * articleGraphJsonLd — the ONE structured-data object an article page emits.
 *
 * Returns a single `@graph` whose nodes cross-reference by stable `@id`, so the
 * page renders exactly one <script type="application/ld+json">. Nodes: WebSite,
 * Organization (+ logo ImageObject), a primary-image ImageObject, the author
 * Person, a WebPage, the article (BlogPosting/Article) and a BreadcrumbList —
 * plus a FAQPage ONLY when the caller passes FAQs the page actually shows.
 *
 * The caller passes already-resolved headline/description/url/image/dates so the
 * meta tags and the schema come from one source (see resolveBlogSeo) and the meta
 * description equals the schema description. `mainEntityOfPage` points at the
 * article's own WebPage (never the homepage); the author is a real Person when a
 * byline exists, and only falls back to the Organization when there is none.
 *
 * Nothing is invented: width/height, dates and the author URL are emitted only
 * when the caller supplies them.
 */
export const articleGraphJsonLd = ({
  siteUrl = SITE_URL,
  url,
  type = 'BlogPosting',
  headline,
  description,
  image,
  imageWidth,
  imageHeight,
  datePublished,
  dateModified,
  author,            // { id?, name, url, jobTitle?, image?, sameAs? } (or an array of them for co-authors) — Person node per named author
  breadcrumb = [],   // ordered [{ name, path }]
  faqs = [],
  itemList = null,   // { name, items: [{ name, url }] } — only for a list the page shows (a comparison's apps)
  inLanguage = 'en-IN', // language of this article; the site node stays en-IN
} = {}) => {
  const site = trimSlash(siteUrl);
  const pageUrl = url || `${site}/`;
  const abs = (p) => (/^https?:/i.test(p) ? p : `${site}${String(p || '').startsWith('/') ? '' : '/'}${p || ''}`);

  const id = {
    website: `${site}/#website`,
    org: `${site}/#organization`,
    webpage: `${pageUrl}#webpage`,
    article: `${pageUrl}#article`,
    image: `${pageUrl}#primaryimage`,
    breadcrumb: `${pageUrl}#breadcrumb`,
    faq: `${pageUrl}#faq`,
  };
  const authors = (Array.isArray(author) ? author : [author]).filter((a) => a && a.name);
  const personIdOf = (a) => a.id || `${a.url || pageUrl}#author`;

  const graph = [
    { '@type': 'WebSite', '@id': id.website, url: `${site}/`, name: 'Meeticulous', publisher: { '@id': id.org }, inLanguage: 'en-IN' },
    orgNode(site),
  ];

  if (image) {
    const img = { '@type': 'ImageObject', '@id': id.image, url: image, contentUrl: image };
    if (imageWidth) img.width = imageWidth;
    if (imageHeight) img.height = imageHeight;
    graph.push(img);
  }

  for (const a of authors) {
    const person = { '@type': 'Person', '@id': personIdOf(a), name: a.name, url: a.url || undefined };
    if (a.jobTitle) person.jobTitle = a.jobTitle;
    if (a.image) person.image = a.image;
    if (Array.isArray(a.sameAs) && a.sameAs.length) person.sameAs = a.sameAs;
    graph.push(person);
  }

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': id.breadcrumb,
    itemListElement: (breadcrumb || [])
      .filter((it) => it && it.name && it.path)
      .map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.path) })),
  });

  const webpage = {
    '@type': 'WebPage',
    '@id': id.webpage,
    url: pageUrl,
    name: headline,
    description: description || undefined,
    isPartOf: { '@id': id.website },
    breadcrumb: { '@id': id.breadcrumb },
    datePublished: datePublished || undefined,
    dateModified: dateModified || datePublished || undefined,
    inLanguage,
  };
  if (image) webpage.primaryImageOfPage = { '@id': id.image };
  graph.push(webpage);

  const article = {
    '@type': type,
    '@id': id.article,
    headline,
    description: description || undefined,
    url: pageUrl,
    mainEntityOfPage: { '@id': id.webpage },
    isPartOf: { '@id': id.webpage },
    datePublished: datePublished || undefined,
    dateModified: dateModified || datePublished || undefined,
    // One author → a single ref (unchanged); co-authors → an array of Person refs.
    author: authors.length > 1
      ? authors.map((a) => ({ '@id': personIdOf(a) }))
      : authors.length ? { '@id': personIdOf(authors[0]) } : { '@id': id.org },
    publisher: { '@id': id.org },
    inLanguage,
  };
  if (image) article.image = { '@id': id.image };
  graph.push(article);

  if (Array.isArray(faqs) && faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': id.faq,
      mainEntity: faqs
        .filter((f) => f && f.q && f.a)
        .map((f) => ({ '@type': 'Question', name: String(f.q), acceptedAnswer: { '@type': 'Answer', text: String(f.a) } })),
    });
  }

  const listed = (itemList?.items || []).filter((it) => it && it.name && it.url);
  if (listed.length) {
    graph.push({
      '@type': 'ItemList',
      '@id': `${pageUrl}#itemlist`,
      name: itemList.name || undefined,
      numberOfItems: listed.length,
      itemListElement: listed.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: String(it.name), url: abs(it.url) })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
};

/** Plan offers for a SoftwareApplication node: [{ price, name, description? }], in INR. */
export const offersJsonLd = (offers) => (offers || [])
  .filter((o) => o && o.price != null)
  .map(({ price, name, description }) => ({ '@type': 'Offer', price: String(price), priceCurrency: 'INR', name, ...(description && { description }) }));

/**
 * professionGraphJsonLd — the ONE structured-data object a bespoke /for/<profession>
 * landing page emits. Mirrors articleGraphJsonLd: a single `@graph` whose nodes
 * cross-reference by stable `@id`, so the page renders exactly one JSON-LD script.
 *
 * Replaces the hand-rolled 4-orphan-block array (SoftwareApplication + Service +
 * FAQPage + BreadcrumbList with a bare `{name,url}` org stub) that every /for page
 * duplicated. Here the brand is the canonical Organization (ORG_SAME_AS + logo), a
 * WebPage ties the page to the WebSite, and a HowTo (from the page's own steps)
 * is added — none of the pages emitted HowTo before.
 *
 * Honesty rules unchanged: NO aggregateRating (a profession page has no reviews of
 * its own — that would be the self-serving markup search engines flag). Nothing is
 * invented; HowTo/FAQ nodes appear only when the page passes real steps/faqs.
 */
export const professionGraphJsonLd = ({
  siteUrl = SITE_URL,
  canonical,
  name,                 // the product-for-profession headline, e.g. 'Appointment Booking Software for Consultants'
  description,
  breadcrumbName,       // the page's breadcrumb label, e.g. 'For Business & Management Consultants'
  serviceType,          // the Service node's serviceType sentence
  image,
  steps = [],           // [{ title, desc }] → HowTo
  faqs = [],            // [{ q, a }] → FAQPage
  appOffers = [],       // [{ price, name, description? }] → SoftwareApplication.offers
} = {}) => {
  const site = trimSlash(siteUrl);
  const pageUrl = canonical || `${site}/`;
  const abs = (p) => (/^https?:/i.test(p) ? p : `${site}${String(p || '').startsWith('/') ? '' : '/'}${p || ''}`);

  const id = {
    website: `${site}/#website`,
    org: `${site}/#organization`,
    webpage: `${pageUrl}#webpage`,
    software: `${pageUrl}#software`,
    service: `${pageUrl}#service`,
    howto: `${pageUrl}#howto`,
    faq: `${pageUrl}#faq`,
    breadcrumb: `${pageUrl}#breadcrumb`,
  };

  const byline = reviewByline(site, pageUrl);
  const graph = [
    { '@type': 'WebSite', '@id': id.website, url: `${site}/`, name: 'Meeticulous', publisher: { '@id': id.org }, inLanguage: 'en-IN' },
    orgNode(site),
    byline.person,
    {
      '@type': 'WebPage',
      '@id': id.webpage,
      url: pageUrl,
      name,
      description: description || undefined,
      isPartOf: { '@id': id.website },
      breadcrumb: { '@id': id.breadcrumb },
      primaryImageOfPage: image ? { '@type': 'ImageObject', url: image } : undefined,
      inLanguage: 'en-IN',
      ...byline.page,
      // Answer-engine hint: the headline + FAQ are the spoken-answer candidates.
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '#faq'] },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': id.software,
      name: 'Meeticulous',
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Appointment Scheduling Software',
      operatingSystem: 'Web',
      url: pageUrl,
      description: description || undefined,
      publisher: { '@id': id.org },
      offers: offersJsonLd(appOffers),
      // No aggregateRating — platform rating lives only on the homepage node.
    },
    {
      '@type': 'Service',
      '@id': id.service,
      serviceType: serviceType || name,
      provider: { '@id': id.org },
      areaServed: 'IN',
      description: description || undefined,
      url: pageUrl,
    },
  ];

  if (Array.isArray(steps) && steps.length) {
    graph.push({
      '@type': 'HowTo',
      '@id': id.howto,
      name: `How to use Meeticulous${breadcrumbName ? ` ${breadcrumbName.replace(/^For\s+/i, 'for ')}` : ''}`,
      step: steps
        .filter((s) => s && s.title)
        .map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: s.desc || s.title })),
    });
  }

  if (Array.isArray(faqs) && faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': id.faq,
      mainEntity: faqs
        .filter((f) => f && f.q && f.a)
        .map((f) => ({ '@type': 'Question', name: String(f.q), acceptedAnswer: { '@type': 'Answer', text: String(f.a) } })),
    });
  }

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': id.breadcrumb,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name: breadcrumbName || name, item: pageUrl },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
};

/**
 * comparisonGraphJsonLd — the ONE structured-data object a /lp competitor page
 * emits ("<competitor> alternative" / "vs <competitor>"). A single `@graph`:
 * WebSite, Organization (canonical orgNode + logo + sameAs + address), WebPage
 * (+ speakable h1/#faq), SoftwareApplication (Meeticulous, free-tier Offer), an
 * optional FAQPage (only when the page actually shows the Q&A it's built from),
 * and a BreadcrumbList under the /compare hub.
 *
 * These pages hid the global nav and emitted NO JSON-LD at all despite being the
 * highest commercial-intent pages on the site. Honesty rules mirror
 * professionGraphJsonLd: NO aggregateRating (platform rating lives only on the
 * homepage node), and the FAQPage appears only when real faqs are passed.
 */
export const comparisonGraphJsonLd = ({
  siteUrl = SITE_URL,
  canonical,
  name,              // page headline / meta title
  description,
  breadcrumbName,    // e.g. 'Calendly Alternative'
  faqs = [],         // [{ q, a }] → FAQPage (only when the page shows them)
} = {}) => {
  const site = trimSlash(siteUrl);
  const pageUrl = canonical || `${site}/`;

  const id = {
    website: `${site}/#website`,
    org: `${site}/#organization`,
    webpage: `${pageUrl}#webpage`,
    software: `${pageUrl}#software`,
    faq: `${pageUrl}#faq`,
    breadcrumb: `${pageUrl}#breadcrumb`,
  };

  const byline = reviewByline(site, pageUrl);
  const graph = [
    { '@type': 'WebSite', '@id': id.website, url: `${site}/`, name: 'Meeticulous', publisher: { '@id': id.org }, inLanguage: 'en-IN' },
    orgNode(site),
    byline.person,
    {
      '@type': 'WebPage',
      '@id': id.webpage,
      url: pageUrl,
      name,
      description: description || undefined,
      isPartOf: { '@id': id.website },
      breadcrumb: { '@id': id.breadcrumb },
      inLanguage: 'en-IN',
      ...byline.page,
      // Answer-engine hint: the headline + FAQ are the spoken-answer candidates.
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '#faq'] },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': id.software,
      name: 'Meeticulous',
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Appointment Scheduling Software',
      operatingSystem: 'Web',
      url: pageUrl,
      description: description || undefined,
      publisher: { '@id': id.org },
      // Free Starter plan — mirrors the homepage SoftwareApplication Offer.
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      // No aggregateRating — platform rating lives only on the homepage node.
    },
  ];

  if (Array.isArray(faqs) && faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': id.faq,
      mainEntity: faqs
        .filter((f) => f && f.q && f.a)
        .map((f) => ({ '@type': 'Question', name: String(f.q), acceptedAnswer: { '@type': 'Answer', text: String(f.a) } })),
    });
  }

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': id.breadcrumb,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
      { '@type': 'ListItem', position: 2, name: 'Compare', item: `${site}/compare` },
      { '@type': 'ListItem', position: 3, name: breadcrumbName || name, item: pageUrl },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
};

/**
 * toolAppJsonLd — the ONE structured-data object a /tools/<calculator> page emits.
 * A single `@graph`: WebSite, canonical Organization (orgNode), WebPage (+speakable
 * h1/#faq), a WebApplication for the free calculator itself (isAccessibleForFree,
 * ₹0 Offer, publisher = org), an optional FAQPage (only when the page shows the Q&A),
 * and a BreadcrumbList under the /tools hub.
 *
 * WebApplication (not SoftwareApplication) is the right type for an in-page tool.
 * No aggregateRating — a utility page has no reviews of its own.
 */
export const toolAppJsonLd = ({
  siteUrl = SITE_URL,
  canonical,
  name,                 // the tool's name, e.g. 'No-Show Cost Calculator'
  description,
  category = 'FinanceApplication',
  breadcrumbName,       // breadcrumb label for the tool
  faqs = [],            // [{ q, a }] → FAQPage (only when the page shows them)
  hub = { name: 'Tools', path: '/tools' }, // breadcrumb parent; pass null for a top-level tool
} = {}) => {
  const site = trimSlash(siteUrl);
  const pageUrl = canonical || `${site}/`;

  const id = {
    website: `${site}/#website`,
    org: `${site}/#organization`,
    webpage: `${pageUrl}#webpage`,
    app: `${pageUrl}#app`,
    faq: `${pageUrl}#faq`,
    breadcrumb: `${pageUrl}#breadcrumb`,
  };

  const graph = [
    { '@type': 'WebSite', '@id': id.website, url: `${site}/`, name: 'Meeticulous', publisher: { '@id': id.org }, inLanguage: 'en-IN' },
    orgNode(site),
    {
      '@type': 'WebPage',
      '@id': id.webpage,
      url: pageUrl,
      name,
      description: description || undefined,
      isPartOf: { '@id': id.website },
      breadcrumb: { '@id': id.breadcrumb },
      inLanguage: 'en-IN',
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '#faq'] },
    },
    {
      '@type': 'WebApplication',
      '@id': id.app,
      name,
      applicationCategory: category,
      operatingSystem: 'Web',
      url: pageUrl,
      description: description || undefined,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      publisher: { '@id': id.org },
    },
  ];

  if (Array.isArray(faqs) && faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': id.faq,
      mainEntity: faqs
        .filter((f) => f && f.q && f.a)
        .map((f) => ({ '@type': 'Question', name: String(f.q), acceptedAnswer: { '@type': 'Answer', text: String(f.a) } })),
    });
  }

  graph.push({
    '@type': 'BreadcrumbList',
    '@id': id.breadcrumb,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
      ...(hub ? [{ '@type': 'ListItem', position: 2, name: hub.name, item: `${site}${hub.path}` }] : []),
      { '@type': 'ListItem', position: hub ? 3 : 2, name: breadcrumbName || name, item: pageUrl },
    ],
  });

  return { '@context': 'https://schema.org', '@graph': graph };
};

// Glossary index → DefinedTermSet with each entry as a DefinedTerm. `terms` is
// [{ slug, term, short }]; the set and every term carry a stable @id so the
// per-term pages (glossaryTermJsonLd) reference the same set.
export const definedTermSetJsonLd = ({ siteUrl = SITE_URL, url = '/glossary', name, description, terms = [] } = {}) => {
  const site = trimSlash(siteUrl);
  const setUrl = /^https?:/i.test(url) ? url : `${site}${url.startsWith('/') ? '' : '/'}${url}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${setUrl}#termset`,
    name,
    ...inlineByline(site, setUrl),
    description: description || undefined,
    url: setUrl,
    hasDefinedTerm: (terms || [])
      .filter((t) => t && t.slug && t.term)
      .map((t) => ({
        '@type': 'DefinedTerm',
        '@id': `${site}/glossary/${t.slug}#term`,
        name: t.term,
        description: t.short || undefined,
        url: `${site}/glossary/${t.slug}`,
        inDefinedTermSet: `${setUrl}#termset`,
      })),
  };
};

// Single glossary term page → one @graph: WebSite, Organization, WebPage
// (+speakable), the DefinedTerm itself (in the glossary DefinedTermSet), and a
// BreadcrumbList Home → Glossary → term.
export const glossaryTermJsonLd = ({ siteUrl = SITE_URL, slug, term, definition, breadcrumbName } = {}) => {
  const site = trimSlash(siteUrl);
  const pageUrl = `${site}/glossary/${slug}`;
  const id = {
    website: `${site}/#website`,
    org: `${site}/#organization`,
    webpage: `${pageUrl}#webpage`,
    term: `${pageUrl}#term`,
    breadcrumb: `${pageUrl}#breadcrumb`,
  };
  const byline = reviewByline(site, pageUrl);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': id.website, url: `${site}/`, name: 'Meeticulous', publisher: { '@id': id.org }, inLanguage: 'en-IN' },
      orgNode(site),
      byline.person,
      {
        '@type': 'WebPage',
        '@id': id.webpage,
        url: pageUrl,
        name: `${term} — booking glossary`,
        description: definition || undefined,
        isPartOf: { '@id': id.website },
        breadcrumb: { '@id': id.breadcrumb },
        inLanguage: 'en-IN',
        ...byline.page,
        speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '#definition'] },
        mainEntity: { '@id': id.term },
      },
      {
        '@type': 'DefinedTerm',
        '@id': id.term,
        name: term,
        description: definition,
        url: pageUrl,
        inDefinedTermSet: {
          '@type': 'DefinedTermSet',
          '@id': `${site}/glossary#termset`,
          name: 'Meeticulous booking & scheduling glossary',
          url: `${site}/glossary`,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': id.breadcrumb,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${site}/` },
          { '@type': 'ListItem', position: 2, name: 'Glossary', item: `${site}/glossary` },
          { '@type': 'ListItem', position: 3, name: breadcrumbName || term, item: pageUrl },
        ],
      },
    ],
  };
};

// ContactPage node with the support contact point.
export const contactPageJsonLd = ({ siteUrl = SITE_URL, email = 'team@meeticulous.com' } = {}) => {
  const site = trimSlash(siteUrl);
  return {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    url: `${site}/contact`,
    mainEntity: {
      '@type': 'Organization',
      name: 'Meeticulous',
      url: `${site}/`,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email,
        availableLanguage: ['en', 'hi'],
      },
    },
  };
};
