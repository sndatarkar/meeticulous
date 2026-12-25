'use strict';
/**
 * badgeDirectory.js: the public badge pages. /badges lists every badge a host can hold;
 * /badges/<slug> shows who holds it, in the order they earned it (podium = first three).
 *
 * Who appears (founder 2026-12-17): every holder with a public page, including hosts who
 * turned off the karma leaderboard (leaderboard_opt_out is deliberately NOT read here).
 * Our two house accounts stay out, as on the leaderboard. A holder without a public page
 * (guest, banned, setup unfinished, page closed) is left out because their link would 404.
 *
 * The same payload feeds the API and the crawler HTML, `seo` included, so titles and
 * JSON-LD can't drift between the two.
 */
const { supabaseAdmin } = require('../config/supabase');
const { fetchAll } = require('../lib/fetchAll');
const { HIDDEN_USERNAMES } = require('./karma/karmaService');
const { closedHosts } = require('./hostPage');
const { reviewsOffHosts, RATING_BADGE } = require('./hostReviews');
const { LEADERBOARD_MIN_INDEXABLE } = require('../config/karmaRules');
const { orgNode } = require('../controllers/prerenderController');
const { titleCase } = require('./lists/listNaming');
const { GROUPS, HIDDEN_BADGES, ORDER, copyFor, indexFaqs } = require('../config/badgeCopy');

const SITE = String(process.env.SITE_URL || 'https://meeticulous.com').replace(/\/+$/, '');
const RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary'];
// Rarity is the share of listed hosts who hold the badge (founder, 2026-12-25). Change the bands
// here and the FAQ in badgeCopy.js together.
// badges.rarity (Admin -> Badges) still sets the karma bonus, on purpose: if karma followed this,
// karmaReconcile would take points back from hosts whenever a badge became more common.
function rarityOf(b, holders, hosts) {
  const own = RARITIES.includes(b.rarity) ? b.rarity : 'common';
  if (b.badge_type !== 'automatic' || !holders || !hosts) return own; // given by hand, or nobody has it yet
  const share = (100 * holders) / hosts;
  if (share > 50) return 'common';
  if (share >= 20) return 'uncommon';
  if (share >= 5) return 'rare';
  return share >= 1 ? 'very_rare' : 'legendary';
}
const MAX_HOLDERS = 100;

const must = ({ data, error }) => { if (error) throw new Error(error.message); return data || []; };
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const place = (slug) => { const i = ORDER.indexOf(slug); return i < 0 ? ORDER.length : i; };

const publicBadges = async () => must(await supabaseAdmin.from('badges')
  .select('id, slug, name, description, image_url, badge_type, rarity')
  .eq('status', 'active').eq('is_negative', false))
  .filter((b) => !HIDDEN_BADGES.has(b.slug))
  .sort((a, b) => place(a.slug) - place(b.slug) || a.name.localeCompare(b.name));

const isListed = (p) => !!p && p.role === 'host' && !p.is_banned && !!p.onboarding_completed
  && !!p.username && !HIDDEN_USERNAMES.has(p.username);

/** How many hosts could hold a badge: the same hosts who can be listed as holders. */
async function listedHostCount() {
  const [hosts, closed] = await Promise.all([
    fetchAll(() => supabaseAdmin.from('profiles').select('id, username, role, is_banned, onboarding_completed').eq('role', 'host').order('id')),
    closedHosts(),
  ]);
  return must(hosts).filter((p) => isListed(p) && !closed.ids.has(p.id)).length;
}

/** Map badge_id → its holders, first to earn it first. Ties (same engine pass) go by username. */
async function holdersByBadge(badgeIds) {
  const out = new Map(badgeIds.map((id) => [id, []]));
  if (!badgeIds.length) return out;
  // vendor_badges points at profiles twice or more (holder, assigned_by, revoked_by), so
  // profiles are read separately instead of through an embed PostgREST can't resolve.
  const awards = must(await fetchAll(() => supabaseAdmin.from('vendor_badges')
    .select('id, badge_id, vendor_id, assigned_at').is('revoked_at', null).in('badge_id', badgeIds).order('id')));
  // Only the holders, in batches: one .in() with every id would overflow the request URL.
  const ids = [...new Set(awards.map((a) => a.vendor_id))];
  const batches = [];
  for (let i = 0; i < ids.length; i += 150) batches.push(ids.slice(i, i + 150));
  const profiles = (await Promise.all(batches.map(async (batch) => must(await supabaseAdmin.from('profiles')
    .select('id, name, username, profile_image, primary_category, location, role, is_banned, onboarding_completed')
    .in('id', batch))))).flat();
  const closed = await closedHosts();
  const byId = new Map(profiles.filter((p) => !closed.ids.has(p.id)).map((p) => [p.id, p]));
  for (const a of awards) {
    const p = byId.get(a.vendor_id);
    if (isListed(p)) out.get(a.badge_id)?.push({ ...p, assigned_at: a.assigned_at });
  }
  for (const list of out.values()) {
    list.sort((a, b) => new Date(a.assigned_at) - new Date(b.assigned_at) || a.username.localeCompare(b.username));
  }
  return out;
}

// Reviews off: the host is not listed under the badge earned from ratings.
async function publicHolders(badges) {
  const holders = await holdersByBadge(badges.map((b) => b.id));
  const rated = badges.find((b) => b.slug === RATING_BADGE);
  if (rated) {
    const off = await reviewsOffHosts();
    holders.set(rated.id, holders.get(rated.id).filter((h) => !off.ids.has(h.id)));
  }
  return holders;
}

const card = (b, holders, hosts) => {
  const c = copyFor(b);
  return {
    slug: b.slug,
    name: b.name,
    image_url: b.image_url || null,
    rarity: rarityOf(b, holders.length, hosts),
    manual: b.badge_type !== 'automatic',
    group: c.group,
    how: c.how,
    holders: holders.length,
    faces: holders.slice(0, 3).map((h) => ({ name: h.name, profile_image: h.profile_image || null })),
  };
};

const crumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});
const faqPage = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
// The latest award among these holders: when the page last changed for a reader.
const newest = (holders) => holders.map((h) => h.assigned_at).sort().pop() || null;
// The list plus its publisher (the canonical Organization node), as on /lists.
const collection = ({ name, description, url, items, updated }) => ({ '@context': 'https://schema.org', '@graph': [{
  '@type': 'CollectionPage',
  publisher: { '@id': `${SITE}/#organization` },
  author: { '@id': `${SITE}/#organization` },
  ...(updated ? { dateModified: updated } : {}),
  name,
  description,
  url,
  inLanguage: 'en-IN',
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: `${SITE}${it.path}` })),
  },
}, orgNode(SITE)] });

const INDEX_TITLE = 'Host Badges and Who Earned Them First | Meeticulous';
const INDEX_DESC = 'Every badge a host can earn on Meeticulous, what it takes to get it, and the people who already have it.';

async function getBadgeIndex() {
  const badges = await publicBadges();
  const [holders, hosts] = await Promise.all([publicHolders(badges), listedHostCount()]);
  const cards = badges.map((b) => card(b, holders.get(b.id), hosts));
  const faqs = indexFaqs(cards.length, cards.filter((c) => c.manual).length);
  const updated = newest([...holders.values()].flat());
  return {
    updated_on: updated && day(updated),
    faqs,
    badges: cards,
    groups: GROUPS.filter((g) => cards.some((c) => c.group === g)),
    seo: {
      title: INDEX_TITLE,
      description: INDEX_DESC,
      canonical: `${SITE}/badges`,
      robots: 'index,follow',
      collection: collection({ name: 'Host badges', description: INDEX_DESC, url: `${SITE}/badges`, items: cards.map((c) => ({ name: c.name, path: `/badges/${c.slug}` })), updated }),
      faq: faqPage(faqs),
      breadcrumb: crumbs([['Home', '/'], ['Badges', '/badges']]),
    },
  };
}

/** One badge's page, or null when there is no such public badge. */
async function getBadgePage(slug) {
  const badges = await publicBadges();
  const badge = badges.find((b) => b.slug === slug);
  if (!badge) return null;
  const c = copyFor(badge);
  const related = c.related.map((s) => badges.find((b) => b.slug === s)).filter((b) => b && b.slug !== slug).slice(0, 4);
  const [byBadge, hosts, cats] = await Promise.all([
    publicHolders([badge, ...related]),
    listedHostCount(),
    supabaseAdmin.from('categories').select('slug, label'),
  ]);
  const labels = new Map((cats.data || []).map((x) => [x.slug, x.label])); // a failed read only costs the labels
  const all = byBadge.get(badge.id);
  const holders = all.slice(0, MAX_HOLDERS).map((h, i) => ({
    place: i + 1,
    name: h.name || h.username,
    username: h.username,
    profile_image: h.profile_image || null,
    profession: h.primary_category ? labels.get(h.primary_category) || titleCase(h.primary_category.replace(/-/g, ' ')) : null,
    city: titleCase(h.location) || null,
    earned_on: day(h.assigned_at),
  }));
  const url = `${SITE}/badges/${badge.slug}`;
  const title = `${badge.name} Badge: How Hosts Earn It`;
  const description = `${c.lead} See who earned the ${badge.name} badge first, and how a host gets it.`;
  const updated = newest(all);
  return {
    updated_on: updated && day(updated),
    badge: { ...card(badge, all, hosts), lead: c.lead, cta: c.cta, steps: c.steps, why: c.why, faqs: c.faqs },
    holders,
    related: related.map((b) => card(b, byBadge.get(b.id), hosts)),
    seo: {
      title: title.length <= 46 ? `${title} | Meeticulous` : title,
      description,
      canonical: url,
      // Thin boards stay out of search until enough hosts hold the badge (same bar as the leaderboard).
      robots: all.length >= LEADERBOARD_MIN_INDEXABLE ? 'index,follow' : 'noindex,follow',
      collection: collection({ name: `${badge.name} badge`, description, url, items: holders.map((h) => ({ name: h.name, path: `/${h.username}` })), updated }),
      faq: faqPage(c.faqs),
      breadcrumb: crumbs([['Home', '/'], ['Badges', '/badges'], [badge.name, `/badges/${badge.slug}`]]),
    },
  };
}

/** Paths worth a sitemap entry: the index, plus every badge page that says "index me". */
async function indexableBadgePaths() {
  const { badges } = await getBadgeIndex();
  return ['/badges', ...badges.filter((b) => b.holders >= LEADERBOARD_MIN_INDEXABLE).map((b) => `/badges/${b.slug}`)];
}

module.exports = { getBadgeIndex, getBadgePage, indexableBadgePaths, rarityOf };
