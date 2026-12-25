/**
 * listSnapshots.js — the weekly "Best <profession> in <city>" lists.
 *
 * build() runs inside the Saturday-night weekly maintenance (services/weeklyMaintenance.js),
 * after karma is up to date. It freezes every board (all India, each profession, each
 * city, each profession × city) into list_snapshots, so /lists/<slug> serves the SAME
 * ranking all week and changes once on Sunday. Static content, stable for crawlers,
 * one DB read per page view.
 *
 * A list is indexable only with LEADERBOARD_MIN_INDEXABLE (5) ranked hosts — thinner
 * lists still render (noindex) so links never 404, but stay out of the sitemap.
 * Lists that stop existing are kept with indexable=false + host_count 0, never deleted.
 */
const { supabaseAdmin } = require('../../config/supabase');
const { LEADERBOARD_MIN_INDEXABLE } = require('../../config/karmaRules');
const karma = require('../karma/karmaService');
const { listSlug, listSeo } = require('./listNaming');
const { closedHosts } = require('../hostPage');
const { reviewsOffHosts, isOff, withoutRating } = require('../hostReviews');

const MAX_HOSTS = 16; // ranks 1–10 as full rows, 11–16 as two rows of three cards (founder, 2026-12-11)

// The Sunday this week's list belongs to: the day after the most recent Saturday 23:50 IST
// window (a run at Sat 23:55 is already "week of" the coming Sunday).
function weekOf(now = new Date()) {
  const { lastWindowStart } = require('../weeklyMaintenance');
  const sundayIst = new Date(lastWindowStart(now).getTime() + 10 * 60000 + 330 * 60000);
  return sundayIst.toISOString().slice(0, 10);
}

// "8 months" / "2 years" / "12 days" on Meeticulous, from the profile's created_at.
function tenure(createdAt, now = new Date()) {
  const days = Math.max(0, Math.floor((now - new Date(createdAt)) / 86400000));
  if (days < 60) return `${days} day${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30.44);
  if (months < 24) return `${months} months`;
  return `${Math.floor(months / 12)} years`;
}

const guestKey = (b) => b.guest_id || String(b.guest_phone || '').replace(/\D/g, '').slice(-10) || String(b.guest_email || '').trim().toLowerCase() || null;

// Per host: review count, cheapest active priced service (the "from ₹"), listed
// services, all-time completed bookings, distinct customers, time on Meeticulous.
async function hostExtras(ids) {
  if (!ids.length) return new Map();
  const [{ data: reviews }, { data: services }, { data: done }, { data: profiles }] = await Promise.all([
    supabaseAdmin.from('reviews').select('host_id, rating, comment, created_at').eq('direction', 'guest_to_host').eq('status', 'visible').in('host_id', ids).order('created_at', { ascending: false }),
    supabaseAdmin.from('services').select('host_id, title, slug, price, duration').eq('is_active', true).in('host_id', ids),
    supabaseAdmin.from('bookings').select('host_id, guest_id, guest_email, guest_phone').eq('status', 'completed').in('host_id', ids),
    supabaseAdmin.from('profiles').select('id, created_at, bio, tagline').in('id', ids),
  ]);
  const m = new Map(ids.map((id) => [id, { review_count: 0, service: null, quote: null, services_count: 0, completed_total: 0, customers: new Set(), tenure: null }]));
  for (const b of done || []) {
    const cur = m.get(b.host_id);
    cur.completed_total += 1;
    const k = guestKey(b);
    if (k) cur.customers.add(k);
  }
  for (const p of profiles || []) {
    if (!m.has(p.id)) continue;
    const cur = m.get(p.id);
    if (p.created_at) cur.tenure = tenure(p.created_at);
    // The host's own words for the card: bio, else tagline; one paragraph, trimmed.
    const text = String(p.bio || p.tagline || '').replace(/\s+/g, ' ').trim();
    cur.bio = text ? (text.length > 260 ? `${text.slice(0, 257).trim()}…` : text) : null;
  }
  for (const r of reviews || []) {
    const cur = m.get(r.host_id);
    cur.review_count += 1;
    // Newest 5★ with real words: a verified guest's own sentence, shown as a quote.
    const text = String(r.comment || '').trim();
    if (!cur.quote && Number(r.rating) === 5 && text.length >= 40) cur.quote = text.length > 220 ? `${text.slice(0, 217).trim()}…` : text;
  }
  for (const s of services || []) {
    const cur = m.get(s.host_id);
    cur.services_count += 1;
    const price = Number(s.price) || 0;
    if (!cur.service || (price > 0 && (cur.service.price === 0 || price < cur.service.price))) {
      cur.service = { title: s.title, slug: s.slug, price, duration: s.duration || null };
    }
  }
  return m;
}

function boardsToBuild(all) {
  const boards = [{ profession: null, city: null }];
  for (const p of all.filters.professions) boards.push({ profession: p.slug, city: null });
  for (const c of all.filters.cities) boards.push({ profession: null, city: c.slug });
  const pairs = new Set();
  for (const h of all.hosts) if (h.profession && h.city) pairs.add(`${h.profession.slug}|${h.city.slug}`);
  for (const k of pairs) { const [profession, city] = k.split('|'); boards.push({ profession, city }); }
  return boards;
}

// Real aggregates for the "this week in numbers" block (evidence, not adjectives).
function statsOf(hosts, total) {
  const rated = hosts.filter((h) => h.rating);
  const prices = hosts.map((h) => h.from_price).filter((p) => p > 0);
  return {
    hosts: total,
    bookings: hosts.reduce((s, h) => s + (h.bookings || 0), 0),
    reviews: hosts.reduce((s, h) => s + (h.review_count || 0), 0),
    avg_rating: rated.length ? Math.round((rated.reduce((s, h) => s + h.rating, 0) / rated.length) * 10) / 10 : null,
    min_price: prices.length ? Math.min(...prices) : null,
  };
}

// The list is frozen for the week, but a host who closed their page leaves it now: ranks close
// up, and the title, first answer and numbers are written again without them.
function withoutClosed(list, closed) {
  const all = list?.data?.hosts || [];
  const open = all.filter((h) => !closed.usernames.has(String(h.username || '').toLowerCase()));
  if (open.length === all.length) return list;
  const hosts = open.map((h, i) => ({ ...h, rank: i + 1 }));
  const total = Math.max(0, list.host_count - (all.length - open.length));
  const { profession, city } = list.data;
  const seo = listSeo({ professionLabel: profession?.label || '', cityName: city?.name || '', citySlug: city?.slug, hosts, total, weekOf: list.week_of });
  return {
    ...list, host_count: total, indexable: list.indexable && total >= LEADERBOARD_MIN_INDEXABLE,
    title: seo.title, description: seo.description,
    data: { ...list.data, hosts, faqs: seo.faqs, h2: { ...list.data.h2, top: seo.h2Top }, stats: statsOf(hosts, total) },
  };
}

// A host who turned reviews off keeps their rank, but the list no longer shows or counts their
// rating, quote or Five Star badge. Words that name the top host are written again.
function withoutOffRatings(list, off) {
  const all = list?.data?.hosts || [];
  if (!all.some((h) => isOff(off, h))) return list;
  const hosts = all.map((h) => (isOff(off, h) ? withoutRating(h) : h));
  const { profession, city } = list.data;
  const seo = listSeo({ professionLabel: profession?.label || '', cityName: city?.name || '', citySlug: city?.slug, hosts, total: list.host_count, weekOf: list.week_of });
  return {
    ...list, title: seo.title, description: seo.description,
    data: { ...list.data, hosts, faqs: seo.faqs, h2: { ...list.data.h2, top: seo.h2Top }, stats: statsOf(hosts, list.host_count) },
  };
}

async function build({ now = new Date() } = {}) {
  karma.invalidate(); // read karma as it stands after this week's reconcile
  const all = await karma.getLeaderboard({ period: '90d' }, { includeIds: true });
  const week = weekOf(now);
  const rows = [];
  for (const f of boardsToBuild(all)) {
    const board = await karma.getLeaderboard({ period: '90d', ...f }, { includeIds: true });
    const top = board.hosts.slice(0, MAX_HOSTS);
    const extras = await hostExtras(top.map((h) => h.id));
    const hosts = top.map(({ id, ...h }) => {
      const x = extras.get(id) || {};
      return {
        ...h, review_count: x.review_count || 0, service: x.service || null, from_price: x.service?.price || null, quote: x.quote || null,
        completed_total: x.completed_total || 0, customers: x.customers ? x.customers.size : 0,
        services_count: x.services_count || 0, tenure: x.tenure || null, bio: x.bio || null,
      };
    });
    const seo = listSeo({
      professionLabel: board.profession?.label || '', cityName: board.city?.name || '', citySlug: board.city?.slug,
      hosts, total: board.total, weekOf: week,
    });
    rows.push({
      slug: listSlug(board.profession?.label, board.city?.slug),
      profession_slug: board.profession?.slug || null,
      city_slug: board.city?.slug || null,
      host_count: board.total,
      indexable: board.total >= LEADERBOARD_MIN_INDEXABLE,
      week_of: week,
      title: seo.title,
      h1: seo.h1,
      description: seo.description,
      data: {
        profession: board.profession, city: board.city, hosts, faqs: seo.faqs, visit: seo.visit, phrase: seo.phrase,
        h2: { top: seo.h2Top, all: seo.h2All, how: seo.h2How, faq: seo.h2Faq },
        stats: statsOf(hosts, board.total),
        // Links to the related lists (same profession elsewhere / same city, other professions).
        related: [],
      },
      updated_at: now.toISOString(),
    });
  }
  // Related lists: only ones that are indexable, so internal links never point at thin pages.
  const indexable = rows.filter((r) => r.indexable);
  for (const r of rows) {
    r.data.related = indexable
      .filter((o) => o.slug !== r.slug && (
        (r.profession_slug && o.profession_slug === r.profession_slug)
        || (r.city_slug && o.city_slug === r.city_slug)
        || (!o.profession_slug && !o.city_slug)))
      .slice(0, 8)
      .map((o) => ({ slug: o.slug, h1: o.h1 }));
  }

  const { error } = await supabaseAdmin.from('list_snapshots').upsert(rows, { onConflict: 'slug' });
  if (error) throw new Error(`list_snapshots upsert failed: ${error.message}`);
  // Lists that no longer exist this week: keep the URL alive, drop it from Google.
  const built = rows.map((r) => r.slug);
  const { error: e2 } = await supabaseAdmin.from('list_snapshots')
    .update({ indexable: false, host_count: 0, updated_at: now.toISOString() })
    .not('slug', 'in', `(${built.map((s) => `"${s}"`).join(',')})`);
  if (e2) console.error('list_snapshots retire failed:', e2.message);
  return { lists: rows.length, indexable: indexable.length, week };
}

async function getList(slug) {
  const { data, error } = await supabaseAdmin.from('list_snapshots')
    .select('slug, profession_slug, city_slug, host_count, indexable, week_of, title, h1, description, data, updated_at')
    .eq('slug', slug).maybeSingle();
  if (error) throw new Error(error.message);
  const [closed, off] = await Promise.all([closedHosts(), reviewsOffHosts()]);
  return withoutOffRatings(withoutClosed(data, closed), off);
}

async function indexableLists() {
  const closed = await closedHosts();
  // The hosts are only read (and the lists only re-counted) while somebody is closed.
  const { data, error } = await supabaseAdmin.from('list_snapshots')
    .select(`slug, h1, host_count, updated_at${closed.ids.size ? ', indexable, week_of, data' : ''}`).eq('indexable', true).order('host_count', { ascending: false });
  if (error) throw new Error(error.message);
  if (!closed.ids.size) return data || [];
  return (data || []).map((l) => withoutClosed(l, closed)).filter((l) => l.indexable)
    .map(({ slug, h1, host_count, updated_at }) => ({ slug, h1, host_count, updated_at }));
}

module.exports = { build, getList, indexableLists, weekOf, boardsToBuild, tenure };
