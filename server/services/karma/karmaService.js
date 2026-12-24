/**
 * karmaService.js — karma reads (host dashboard, profiles, admin), admin writes,
 * and the public leaderboard.
 *
 * Writes from here are MANUAL rows only (H42/G16 admin adjust). Everything
 * rule-based comes from karmaReconcile.js.
 */
const { supabaseAdmin } = require('../../config/supabase');
const { closedHosts } = require('../hostPage');
const {
  RULES, levelFor, guestStanding, LEADERBOARD_MIN_BOOKINGS, LEADERBOARD_MIN_INDEXABLE,
} = require('../../config/karmaRules');

const PERIODS = ['90d', 'month', 'all'];
const RARITY_ORDER = { legendary: 5, very_rare: 4, rare: 3, uncommon: 2, common: 1 };
// House accounts never compete with hosts (founder, 2026-12-11): Tithi (the
// support agent) and the Team account. Every other host, founders included, is listed.
const HIDDEN_USERNAMES = new Set(['tithi', 'team']);

const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');

const rows = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data || [];
};

// ── Totals ───────────────────────────────────────────────────────
async function totalsFor(profileIds, subject) {
  if (!profileIds.length) return new Map();
  const data = await rows(supabaseAdmin.from('karma_totals')
    .select('profile_id, lifetime, season_90d, month').eq('subject', subject).in('profile_id', profileIds));
  return new Map(data.map((r) => [r.profile_id, r]));
}

async function history(profileIds, subject, limit = 50) {
  return rows(supabaseAdmin.from('karma_events')
    .select('id, rule, points, capped, reason, occurred_at, created_at, created_by, reverses')
    .eq('subject', subject).in('profile_id', profileIds)
    .order('occurred_at', { ascending: false }).limit(limit));
}

// ── Host (own dashboard) ─────────────────────────────────────────
async function getHostKarma(hostId) {
  const t = (await totalsFor([hostId], 'host')).get(hostId) || { lifetime: 0, season_90d: 0, month: 0 };
  const events = await history([hostId], 'host');
  let rank = null;
  let me = null;
  try {
    me = (await supabaseAdmin.from('profiles')
      .select('primary_category, leaderboard_opt_out').eq('id', hostId).maybeSingle()).data;
    const board = await getLeaderboard({ period: '90d', profession: me?.primary_category || null }, { includeIds: true });
    const i = board.hosts.findIndex((h) => h.id === hostId);
    if (i >= 0) rank = { position: i + 1, of: board.total, profession: board.profession, toNext: i > 0 ? board.hosts[i - 1].karma - board.hosts[i].karma + 1 : 0 };
  } catch (_) { /* rank is a nice-to-have */ }
  return {
    lifetime: Math.max(0, t.lifetime), season: t.season_90d, month: t.month,
    level: levelFor(t.lifetime),
    rank,
    listed: !me?.leaderboard_opt_out,
    events: events.map(present),
    rules: Object.entries(RULES)
      .filter(([, r]) => r.subject === 'host' && !r.manual && r.points !== 0)
      .map(([id, r]) => ({ id, label: r.label, points: r.points, cap: r.cap ? r.cap.n : null })),
  };
}

const present = (e) => ({
  id: e.id, points: e.points, capped: e.capped,
  reason: e.reason || RULES[e.rule]?.label || e.rule,
  rule: e.rule, at: e.occurred_at, manual: !!e.created_by,
});

// Public karma for a host's profile (lifetime + level only).
async function publicHostKarma(hostId) {
  const t = (await totalsFor([hostId], 'host')).get(hostId);
  const lifetime = Math.max(0, t?.lifetime || 0);
  const lv = levelFor(lifetime);
  return { karma: lifetime, level: { level: lv.level, name: lv.name } };
}

// ── Admin ────────────────────────────────────────────────────────
async function getAdminKarma(profileIds, subject) {
  const ids = [...new Set(profileIds.filter(Boolean))];
  if (!ids.length) return null;
  const totals = await totalsFor(ids, subject);
  const sum = [...totals.values()].reduce((s, t) => s + t.lifetime, 0);
  const events = (await history(ids, subject, 100)).map(present);
  return subject === 'guest'
    ? { subject, ...guestStanding(sum), events }
    : { subject, lifetime: Math.max(0, sum), level: levelFor(sum), events };
}

async function adjust({ profileId, subject, points, reason, adminId }) {
  const p = Math.trunc(Number(points));
  if (!['host', 'guest'].includes(subject)) throw Object.assign(new Error('subject must be host or guest'), { status: 400 });
  if (!p || Math.abs(p) > 1000) throw Object.assign(new Error('points must be a non-zero whole number up to ±1000'), { status: 400 });
  if (!String(reason || '').trim()) throw Object.assign(new Error('A reason is required'), { status: 400 });
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin.from('karma_events').insert({
    profile_id: profileId, subject, rule: subject === 'host' ? 'H42' : 'G16', points: p,
    ref: `admin:${Date.now()}`, reason: String(reason).trim().slice(0, 200),
    created_by: adminId, occurred_at: now,
  }).select('id').single();
  if (error) throw new Error(error.message);
  invalidate();
  return data;
}

// ── Leaderboard ──────────────────────────────────────────────────
// "From ₹…" per host: the cheapest ACTIVE service, exactly the services the public
// profile lists (hostController: is_active = true). "Price on request" services have
// no real price and are skipped; a free service makes it 0; no priced service → null.
// Same rupee unit as services.price everywhere else in the API.
function fromPriceBy(services = []) {
  const out = new Map();
  for (const s of services) {
    if (!s || !s.host_id || s.price_on_request === true) continue;
    const p = Number(s.price);
    if (!Number.isFinite(p) || p < 0) continue;
    const cur = out.get(s.host_id);
    if (cur === undefined || p < cur) out.set(s.host_id, p);
  }
  return out;
}

// One query for the whole ranked set (never one per host). Falls back without
// price_on_request on a stale schema cache, like hostController's service read.
async function activeServicePrices(ids) {
  const q = (cols) => supabaseAdmin.from('services').select(cols).eq('is_active', true).in('host_id', ids);
  try {
    return await rows(q('host_id, price, price_on_request'));
  } catch (e) {
    if (!/price_on_request|does not exist|Could not find/i.test(e.message)) throw e;
    return rows(q('host_id, price'));
  }
}

// ponytail: whole eligible set per period cached 5 min in memory, filtered per
// request. Fine to a few thousand hosts; move to a materialized view refreshed by
// karma-reconcile when it isn't.
const CACHE_MS = 5 * 60 * 1000;
let cache = new Map();
const invalidate = () => { cache = new Map(); };

function windowStart(period) {
  if (period === 'all') return null;
  if (period === 'month') {
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 330 * 60 * 1000).toISOString();
  }
  return new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
}

async function buildPeriod(period) {
  const since = windowStart(period);
  const closed = await closedHosts();
  const hosts = (await rows(supabaseAdmin.from('profiles')
    .select('id, name, username, profile_image, is_verified, primary_category, location, is_banned, is_indexable, onboarding_completed, leaderboard_opt_out')
    .eq('role', 'host')))
    .filter((h) => !h.is_banned && h.is_indexable !== false && h.onboarding_completed && !h.leaderboard_opt_out
      && h.username && !HIDDEN_USERNAMES.has(h.username) && !closed.ids.has(h.id));
  const ids = hosts.map((h) => h.id);
  if (!ids.length) return [];

  const [awards, completed, reviews, totals, cats, prices] = await Promise.all([
    rows(supabaseAdmin.from('vendor_badges').select('vendor_id, badges!inner(name, slug, image_url, rarity, is_negative, status)')
      .is('revoked_at', null).in('vendor_id', ids)),
    rows((() => { let q = supabaseAdmin.from('bookings').select('host_id, completed_at').eq('status', 'completed').in('host_id', ids); if (since) q = q.gte('completed_at', since); return q; })()),
    rows(supabaseAdmin.from('reviews').select('host_id, rating').eq('direction', 'guest_to_host').eq('status', 'visible')
      .in('host_id', ids).gte('created_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())),
    totalsFor(ids, 'host'),
    rows(supabaseAdmin.from('categories').select('slug, label')).catch(() => []),
    // Best-effort: a services read error just leaves from_price null.
    activeServicePrices(ids).catch(() => []),
  ]);
  const fromPrice = fromPriceBy(prices);
  const catLabel = new Map(cats.map((c) => [c.slug, c.label]));
  const flagged = new Set();
  const badgesBy = new Map();
  for (const a of awards) {
    const b = a.badges;
    if (b.slug === 'needs-improvement' || b.is_negative) { flagged.add(a.vendor_id); continue; }
    if (b.status === 'archived') continue;
    if (!badgesBy.has(a.vendor_id)) badgesBy.set(a.vendor_id, []);
    badgesBy.get(a.vendor_id).push({ name: b.name, slug: b.slug, image_url: b.image_url, rarity: b.rarity || 'common' });
  }
  const bookingsBy = new Map();
  for (const b of completed) bookingsBy.set(b.host_id, (bookingsBy.get(b.host_id) || 0) + 1);
  const ratingBy = new Map();
  for (const r of reviews) {
    const cur = ratingBy.get(r.host_id) || { s: 0, n: 0 };
    ratingBy.set(r.host_id, { s: cur.s + Number(r.rating), n: cur.n + 1 });
  }
  const scoreKey = { '90d': 'season_90d', month: 'month', all: 'lifetime' }[period];
  const min = LEADERBOARD_MIN_BOOKINGS[period];

  return hosts
    .filter((h) => !flagged.has(h.id) && (bookingsBy.get(h.id) || 0) >= min)
    .map((h) => {
      const t = totals.get(h.id) || { lifetime: 0, season_90d: 0, month: 0 };
      const rt = ratingBy.get(h.id);
      const lv = levelFor(t.lifetime);
      return {
        id: h.id,
        name: h.name,
        username: h.username,
        profile_image: h.profile_image || null,
        // Same rule as the public profile's tick (HostProfile: host.is_verified, set in Admin → Users).
        verified: h.is_verified === true,
        from_price: fromPrice.has(h.id) ? fromPrice.get(h.id) : null,
        profession: h.primary_category ? { slug: h.primary_category, label: catLabel.get(h.primary_category) || h.primary_category.replace(/-/g, ' ') } : null,
        city: String(h.location || '').trim() ? { slug: slugify(h.location), name: String(h.location).trim() } : null,
        karma: t[scoreKey],
        lifetime: Math.max(0, t.lifetime),
        level: { level: lv.level, name: lv.name },
        rating: rt ? Math.round((rt.s / rt.n) * 10) / 10 : null,
        bookings: bookingsBy.get(h.id) || 0,
        badges: (badgesBy.get(h.id) || []).sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]).slice(0, 3),
      };
    })
    // Ties: higher rating, then more completed bookings, then name (stable).
    .sort((a, b) => b.karma - a.karma || (b.rating || 0) - (a.rating || 0) || b.bookings - a.bookings || a.name.localeCompare(b.name));
}

async function getLeaderboard({ period = '90d', profession = null, city = null } = {}, { includeIds = false } = {}) {
  const p = PERIODS.includes(period) ? period : '90d';
  let entry = cache.get(p);
  if (!entry || Date.now() - entry.at > CACHE_MS) {
    entry = { at: Date.now(), all: await buildPeriod(p) };
    cache.set(p, entry);
  }
  const counts = (key) => {
    const m = new Map();
    for (const h of entry.all) {
      if (!h[key]) continue;
      const cur = m.get(h[key].slug) || { ...h[key], count: 0 };
      cur.count += 1;
      m.set(h[key].slug, cur);
    }
    return [...m.values()].sort((a, b) => b.count - a.count || String(a.label || a.name).localeCompare(String(b.label || b.name)));
  };
  const list = entry.all.filter((h) => (!profession || h.profession?.slug === profession) && (!city || h.city?.slug === city));
  const strip = ({ id, ...rest }) => (includeIds ? { id, ...rest } : rest);
  const professionMeta = profession ? (counts('profession').find((x) => x.slug === profession) || { slug: profession, label: profession.replace(/-/g, ' ') }) : null;
  const cityMeta = city ? (counts('city').find((x) => x.slug === city) || { slug: city, name: city.replace(/-/g, ' ') }) : null;
  return {
    period: p,
    profession: professionMeta && { slug: professionMeta.slug, label: professionMeta.label },
    city: cityMeta && { slug: cityMeta.slug, name: cityMeta.name },
    total: list.length,
    indexable: list.length >= LEADERBOARD_MIN_INDEXABLE,
    hosts: list.slice(0, 100).map((h, i) => strip({ rank: i + 1, ...h })),
    filters: { professions: counts('profession'), cities: counts('city') },
    updated_at: new Date(entry.at).toISOString(),
  };
}

// Host privacy switch: hide from / show on public leaderboards.
async function setListed(hostId, listed) {
  const { error } = await supabaseAdmin.from('profiles').update({ leaderboard_opt_out: !listed }).eq('id', hostId);
  if (error) throw new Error(error.message);
  invalidate();
}

module.exports = {
  setListed,
  getHostKarma, publicHostKarma, getAdminKarma, adjust, getLeaderboard, invalidate, slugify, PERIODS, fromPriceBy, HIDDEN_USERNAMES,
};
