/**
 * exploreController.js
 * Public Explore page API — foundation stubs.
 * Each handler returns shaped mock data now; replace SELECT * with
 * real Supabase queries once the v2.9 migration is applied.
 */
const { supabaseAdmin } = require('../config/supabase');
const responseCache = require('../services/responseCache');
const { setPublicCache } = require('../utils/httpCache');
const { suggest, suggestGood, facetsOf, professionName, norm, cityOf } = require('../lib/exploreSearch');
const { OPEN_TYPES, PRODUCT_KINDS } = require('../lib/exploreTypes');
const { resolve, listOf } = require('../lib/exploreResolve');
const { loadCourses, loadProducts } = require('../services/exploreGoods');
const { loadTrustInputs } = require('../services/exploreTrustInputs');
const { trustOf } = require('../lib/exploreTrust');
const { everythingIn } = require('../lib/exploreRank');
const { isFeatureEnabled } = require('../services/featureFlags');
const { nextFor } = require('../services/nextAvailable');
const { realRows } = require('../lib/demoPayment');
const { controlRows, loadHidden, loadTeamHosts } = require('../services/searchControls');

// Read-through cache TTL for the public catalog (matches host/service pages).
const EXPLORE_CACHE_MS = 120 * 1000;
const DEFAULT_LIMIT = 12;
// Upper bound on the cached catalog. 59 visible services on prod (2026-10).
// ponytail: whole catalog cached + searched in memory; move search into Postgres
// (see lib/exploreSearch.js) well before this cap is reached.
const CATALOG_CAP = 2000;
// ONE cache line serves every search: the full visible catalog, searched in
// memory per request. Replaces the per-query `explore:v3:` keys, so pagination,
// filters and every query share a single DB read per 120s. Bump the version
// whenever toEntry's shape changes, so stored entries are never misread.
const CACHE_PREFIX = 'explore:v10:';

const MODES = ['online', 'offline'];
const PRICES = ['free', 'under-1000', '1000-plus'];

// ── helpers ───────────────────────────────────────────────────
const scoreOf = (row) =>
  (Array.isArray(row.service_scores) ? row.service_scores[0] : row.service_scores) || null;

// Denormalize a joined services row into the flat card the ServiceCard renders.
function toCard(row) {
  const host  = row.profiles || {};
  const score = scoreOf(row);
  const comp  = score?.score_components || {};
  const hostCreated = host.created_at ? Date.parse(host.created_at) : NaN;
  const isNew = Number.isFinite(hostCreated) && (Date.now() - hostCreated) < 30 * 864e5;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title || '',
    // Card blurb: hosts write a short one for cards, long one for the detail page.
    // 20 of 38 live services have neither — the card omits the block entirely.
    description: row.short_description || row.description || '',
    price: row.price == null ? null : Number(row.price),
    currency: row.currency || 'INR',
    coverImage: row.thumbnail_url || null,
    hostName: host.name || '',
    hostUsername: host.username || '',
    hostAvatar: host.profile_image || null,
    avgRating: (row.total_reviews || 0) > 0 ? Number(row.rating) || null : null,
    reviewCount: row.total_reviews || 0,
    category: row.category || host.primary_category || '',
    area: host.location || '',
    // Host's own pick at service-create time. Column is `meeting_mode`;
    // `service_type` is a client-side alias that does not exist in Postgres.
    meetingMode: row.meeting_mode === 'offline' ? 'offline' : 'online',
    url: host.username && row.slug ? `/${host.username}/${row.slug}` : null,
    badges: {
      instantBook: false,                                // no instant-book flag in schema (PROGRESS deferrals)
      isNew,
      availableThisWeek: (comp?.E?.active_days || 0) > 0,
    },
    score: score ? Number(score.effective_score) || 0 : 0,  // precomputed; debug/rank only
  };
}

// Fire-and-forget: log the explore load. NEVER awaited — analytics loss is
// acceptable, user latency is not. (Batching deferred: see PROGRESS.md.)
function logSearchEvent(req, { q, filters, page, results }) {
  try {
    const session_id = String(req.headers['x-session-id'] || req.query.sid || '').slice(0, 100) || null;
    const user_id = req.user?.id || null;
    supabaseAdmin.from('search_events')
      .insert({ session_id, user_id, query: q || null, filters: filters || {}, page, results: results || [] })
      .then(({ error }) => { if (error) console.warn('[explore.searchEvent]', error.message); });
  } catch { /* best-effort */ }
}

// All always-on visibility filters: active service, verified + unbanned host
// with a public username. Category/service/text filtering happens in memory.
function baseQuery() {
  return supabaseAdmin
    .from('services')
    .select(`id, host_id, slug, title, description, short_description, long_description, created_at, meeting_mode, price, currency, category, thumbnail_url, rating, total_reviews,
             profiles!inner(name, username, profile_image, is_verified, is_banned, location, primary_category, created_at, role, is_indexable,
                            cover_image, google_id, linkedin_verified_at, bio, social_links, business_email_verified_at),
             service_scores(effective_score, score_components)`)
    .eq('is_active', true)
    .eq('profiles.role', 'host')
    .eq('profiles.is_verified', true)
    .eq('profiles.is_banned', false)
    .not('profiles.username', 'is', null);
}

// One catalog entry = the card + pre-normalized searchable fields. Labels come
// from the profession (categories.label) and service category
// (service_categories.name) so guests can search "Chartered Accountant" or
// "1:1 Session" rather than slugs. Reads precomputed service_scores.effective_score
// (quality × penalties, baked at compute time); request time never scores.
function toEntry(row, profLabel, svcLabel, pins, bookings, facts) {
  const host = row.profiles || {};
  const prof = host.primary_category || '';
  const svc  = row.category || '';
  const card = { ...toCard(row), profession: professionName(prof, profLabel) };
  return {
    card,
    eff: Number(scoreOf(row)?.effective_score) || 0,
    prof,
    profLabel: profLabel.get(prof) || '',
    svc,
    hostId: row.host_id,
    // For host cards. Whether an account is linked, never which one.
    hostFacts: {
      cover: host.cover_image || null,
      google: Boolean(host.google_id),
      linkedin: Boolean(host.linkedin_verified_at),
      bookings: bookings.get(row.host_id) || 0,
    },
    // Host opted out of being found as a person; their services stay searchable.
    hostIndexable: host.is_indexable !== false,
    mode: card.meetingMode,
    title: norm(row.title),
    labels: norm([svcLabel.get(`${prof}|${svc}`) || svcLabel.get(svc), profLabel.get(prof), svc, prof].join(' ')),
    host: norm(`${host.name || ''} ${host.username || ''}`),
    desc: norm(`${row.short_description || ''} ${row.description || ''}`).slice(0, 2000),
    loc: norm(host.location),
    city: cityOf(host.location),
    pins: pins.get(row.id) || [], // checked against the clock on every search
    // Points only: the bio, links and verification dates behind them stay here.
    trust: trustOf({
      listing: {
        title: row.title, description: row.long_description || row.description || row.short_description,
        cover: row.thumbnail_url, category: svc, createdAt: row.created_at,
      },
      host: {
        photo: host.profile_image, bio: host.bio, social: host.social_links,
        verified: Boolean(host.linkedin_verified_at || host.business_email_verified_at),
      },
      facts: facts.get(`service:${row.id}`),
    }),
  };
}

// Every list: hiding a host takes their courses and products out too.
const bustCatalog = () => responseCache.bust(CACHE_PREFIX);

// One DB read (+ four tiny lookups) builds the whole searchable catalog.
async function buildCatalog() {
  const [svcRes, profRes, catRes, hidden, pinRes, facts] = await Promise.all([
    baseQuery().limit(CATALOG_CAP),
    supabaseAdmin.from('categories').select('slug, label'),
    supabaseAdmin.from('service_categories').select('primary_category, slug, name'),
    loadHidden(),
    supabaseAdmin.from('search_pins').select('query, service_id, position, starts_at, ends_at')
      .gt('ends_at', new Date().toISOString()),
    loadTrustInputs(),
  ]);
  if (svcRes.error) throw svcRes.error; // thrown → not cached; outer catch returns 500
  // No pin for our own listings, even one made before the host got the team badge. If we
  // cannot tell whose they are, no pin applies. Only asked when there is a pin.
  const pinRows = controlRows(pinRes);
  const team = pinRows.length ? await loadTeamHosts().catch((err) => { console.error('[explore.team]', err?.message || err); return null; }) : new Set();
  const pins = new Map();
  for (const r of team ? pinRows : []) {
    const pin = { query: r.query, position: r.position, starts: r.starts_at, ends: r.ends_at };
    pins.set(r.service_id, [...(pins.get(r.service_id) || []), pin]);
  }
  // Labels are search sugar only: a failed lookup degrades to slug words, never a 500.
  const profLabel = new Map((profRes.data || []).map((r) => [r.slug, r.label]));
  const svcLabel = new Map();
  for (const r of catRes.data || []) {
    svcLabel.set(`${r.primary_category}|${r.slug}`, r.name);
    if (!svcLabel.has(r.slug)) svcLabel.set(r.slug, r.name); // slug-only fallback
  }
  const rows = (svcRes.data || []).filter((row) => !hidden.has(`service:${row.id}`) && !hidden.has(`host:${row.host_id}`));
  const bookings = await completedBookings([...new Set(rows.map((row) => row.host_id).filter(Boolean))]).catch(() => new Map());
  return rows.map((row) => toEntry(row, profLabel, svcLabel, team?.has(row.host_id) ? new Map() : pins, bookings, facts));
}

// Completed bookings per host, for the host cards. Seeded demo rows never count. A failed
// read is no number, not a wrong one.
// ponytail: reads the rows and counts here; move to a SQL count past ~5,000 bookings.
async function completedBookings(hostIds) {
  const counts = new Map();
  if (!hostIds.length) return counts;
  const { data, error } = await supabaseAdmin.from('bookings')
    .select('host_id, razorpay_payment_id, guest_email')
    .in('host_id', hostIds).eq('status', 'completed').limit(5000);
  if (error) { console.error('[explore.bookings]', error.message); return counts; }
  for (const row of realRows(data)) counts.set(row.host_id, (counts.get(row.host_id) || 0) + 1);
  return counts;
}

// One cached list per type. Hosts are read from the services list.
const LISTS = { services: buildCatalog, courses: loadCourses, products: loadProducts };
const openLists = () => [...new Set(OPEN_TYPES.map(listOf))];

// { services: entry[], courses: entry[], … } for the open types. A list that fails to
// load is left out: its tab has no count, and the other pages still work.
async function loadLists() {
  const names = openLists();
  const done = await Promise.allSettled(names.map((name) => responseCache.getOrSet(CACHE_PREFIX + name, EXPLORE_CACHE_MS, LISTS[name])));
  const lists = {};
  const errors = {};
  done.forEach((r, i) => {
    if (r.status === 'fulfilled') { lists[names[i]] = r.value; return; }
    errors[names[i]] = r.reason;
    console.error(`[explore.list.${names[i]}]`, r.reason?.message || r.reason);
  });
  return { lists, errors };
}

// The lists already in the cache, without touching the database.
async function peekLists() {
  const lists = {};
  for (const name of openLists()) {
    const list = await responseCache.peek(CACHE_PREFIX + name);
    if (list) lists[name] = list;
  }
  return lists;
}

// Reads every control off the query string. `error` is set when a fixed-choice
// value is wrong; free text (q, city) is only capped.
const parseControls = (req) => {
  const category = String(req.query.category || '').trim();
  const service  = String(req.query.service  || '').trim();
  // Text never reaches SQL (searched in memory), so just cap the length and
  // ignore <2-char terms. Under 2 chars → no text filter.
  const rawQ = String(req.query.q || '').trim().slice(0, 80);
  const q = rawQ.length >= 2 ? rawQ : '';
  const page  = Math.max(1, Math.min(8, parseInt(req.query.page, 10) || 1));
  const limit = Math.min(DEFAULT_LIMIT, Math.max(1, parseInt(req.query.limit, 10) || DEFAULT_LIMIT));
  const city  = String(req.query.city  || '').trim().slice(0, 60);
  const mode  = String(req.query.mode  || '').trim();
  const price = String(req.query.price || '').trim();
  const kind  = String(req.query.kind  || '').trim();
  const type  = String(req.query.type  || '').trim() || 'services';
  const prefer = String(req.query.prefer || '').trim(); // with type=auto: the page the guest is on

  let error = null;
  // `service` REQUIRES `category`: service slugs are only unique per profession
  // (v3.60 pair model), so a slug-only filter could leak across professions.
  if (service && !category) error = 'service filter requires a category (profession)';
  else if (type !== 'auto' && !OPEN_TYPES.includes(type)) error = 'Unknown type';
  else if (prefer && !OPEN_TYPES.includes(prefer)) error = 'Unknown prefer';
  else if (kind && !Object.hasOwn(PRODUCT_KINDS, kind)) error = 'Unknown kind';
  else if (mode && !MODES.includes(mode)) error = 'mode must be online or offline';
  else if (price && !PRICES.includes(price)) error = `price must be one of: ${PRICES.join(', ')}`;

  return { error, type, prefer, category, service, q, city, mode, price, kind, page, limit };
};

const paginate = (ranked, page, limit) => {
  const total = ranked.length;                        // already ≤ 96
  const totalPages = Math.min(8, Math.ceil(total / limit)) || 0;
  const start = (page - 1) * limit;
  return { total, totalPages, start, items: ranked.slice(start, start + limit) };
};

// Which ranking guests get. The flag ships OFF and fails closed: any doubt keeps the old one.
const liveRanker = async () => ((await isFeatureEnabled('explore_ranker_v2')) ? 'v2' : '');

// One response shape for the live and the rate-limited path, so both always
// honour the same filters.
function buildResponse(lists, controls) {
  const { category, service, q, price, kind, page, limit } = controls;
  const answer = resolve(lists, controls, OPEN_TYPES);
  if (!answer) return null; // the one list this answer needs is missing
  const { type, found, counts, controls: used } = answer;
  const { cards, parsed, applied, match, corrected } = found[type];
  const { total, totalPages, start, items } = paginate(cards, page, limit);
  return {
    start,
    body: {
      type, // the page chosen, when asked with type=auto
      items,
      ...(type === 'services' ? { services: items } : {}), // the original name, for existing callers
      // `match` tells the client when results are a fallback (partial / relaxed).
      meta: { page, limit, total, totalPages, hasMore: page < totalPages, match, counts, corrected },
      // `parsed`: what was understood from the typed words. `applied`: the city and
      // mode actually asked for, typed or chosen, even when results had to relax them.
      // price, category, service and kind include what was read from the words.
      filters: {
        category, service, q, price, kind, parsed,
        applied: { ...applied, price: used.price, category: used.category, service: used.service, kind: used.kind },
      },
      facets: facetsOf(lists[listOf(type)].filter((e) => type !== 'hosts' || e.hostIndexable)),
    },
  };
}

// ── GET /api/explore ──────────────────────────────────────────
// Lists one type (default: services). Services rank by precomputed quality score ×
// search relevance; `type=auto` opens the page that fits the search best.
// `log=0` marks automatic requests (recommendation rows), which must not be
// counted as guest searches.
async function listServices(req, res) {
  try {
    const controls = parseControls(req);
    if (controls.error) return res.status(400).json({ message: controls.error });

    // Read-through cache (120s, Redis L1, fail-open) of the whole catalog. The
    // query is parsed deterministically ("Mock Interview offline Nagpur" →
    // topic/city/mode) and matched in memory — see lib/exploreSearch.js.
    const [{ lists, errors }, ranker] = await Promise.all([loadLists(), liveRanker()]);
    const answer = buildResponse(lists, { ...controls, ranker });
    if (!answer) throw errors[listOf(controls.type)] || errors.services || new Error('list missing');
    const { body, start } = answer;

    if (req.query.log !== '0') {
      const { parsed, applied: { city, mode, price, category, service, kind } } = body.filters;
      logSearchEvent(req, {
        q: controls.q,
        filters: {
          type: body.type, auto: controls.type === 'auto', category, service, price, kind, ...parsed, applied: { city, mode }, match: body.meta.match,
        },
        page: controls.page,
        // Only services are named service_id; explore_clicks and the admin console join on it.
        results: body.items.map((c, i) => (body.type === 'services'
          ? { service_id: c.id, rank: start + i + 1, score: c.score }
          : { item_id: c.id, rank: start + i + 1 })),
      });
    }

    // An answer with a list missing is not worth keeping for two minutes.
    if (!Object.keys(errors).length) setPublicCache(res, 120);
    return res.json(body);
  } catch (err) {
    console.error('[explore.listServices]', err);
    return res.status(500).json({ message: 'Failed to load services' });
  }
}

// Rate-limit fail-soft (searchLimiter handler): search the last-good cached
// catalog if present (pure CPU, no DB — works for every query, not just ones
// seen before), else a soft-empty 200 — never a hard 429 into a shared-IP user's face.
async function serveStaleOrEmpty(req, res) {
  try {
    const controls = parseControls(req);
    if (controls.error) return res.status(400).json({ message: controls.error });
    const [lists, ranker] = await Promise.all([peekLists(), liveRanker()]);
    const answer = buildResponse(lists, { ...controls, ranker });
    if (answer) {
      const { body } = answer;
      if (Object.keys(lists).length === openLists().length) setPublicCache(res, 120);
      return res.json({ ...body, meta: { ...body.meta, stale: true } });
    }
    const { category, service, q, price, page, limit } = controls;
    return res.status(200).json({
      type: controls.type === 'auto' ? 'services' : controls.type,
      items: [],
      services: [],
      meta: { page, limit, total: 0, totalPages: 0, hasMore: false, rateLimited: true },
      filters: { category, service, q, price },
      facets: facetsOf([]),
    });
  } catch {
    return res.status(200).json({ items: [], services: [], meta: { rateLimited: true }, filters: {} });
  }
}

// ── GET /api/explore/suggest?q= ───────────────────────────────
// Suggestions while typing, from the same cached catalog. Never logged as a search.
// Any failure is an empty list: the guest can still press Enter.
async function getSuggestions(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (q.length < 2) return res.json({ suggestions: [] });
  try {
    const [{ lists, errors }, ranker] = await Promise.all([loadLists(), liveRanker()]);
    const how = { ranker, everything: everythingIn(lists) };
    const suggestions = [
      ...suggest(lists.services, q, how),
      ...suggestGood(lists.courses, q, 'courses', how),
      ...suggestGood(lists.products, q, 'products', how),
    ];
    if (!Object.keys(errors).length) setPublicCache(res, 120);
    return res.json({ suggestions });
  } catch (err) {
    console.error('[explore.getSuggestions]', err);
    return res.json({ suggestions: [] });
  }
}

// ── GET /api/explore/next?hosts=asha,bala ─────────────────────
// The first day each host can be booked, for the host cards on screen (12 at most). Asked
// after the cards are up, because it may have to look at their calendars. Only hosts that
// Explore lists; anyone else, or any failure, is simply missing from the answer.
async function getNextAvailable(req, res) {
  const asked = [...new Set(String(req.query.hosts || '').split(',').map((u) => u.trim()).filter(Boolean))].slice(0, DEFAULT_LIMIT);
  if (!asked.length) return res.json({ next: {} });
  try {
    const { lists } = await loadLists();
    const ids = new Map((lists.services || []).filter((e) => e.hostIndexable).map((e) => [e.card.hostUsername, e.hostId]));
    const found = await Promise.all(asked.filter((u) => ids.get(u)).map(async (u) => [u, await nextFor(ids.get(u))]));
    setPublicCache(res, 120);
    return res.json({ next: Object.fromEntries(found.filter(([, day]) => day.date)) });
  } catch (err) {
    console.error('[explore.getNextAvailable]', err);
    return res.json({ next: {} });
  }
}

// ── POST /api/explore/click ───────────────────────────────────
// navigator.sendBeacon target when a card is clicked. Fire-and-forget insert.
async function logClick(req, res) {
  try {
    const b = req.body || {};
    const serviceId = b.serviceId || b.service_id;
    if (!serviceId) return res.status(204).end();
    supabaseAdmin.from('explore_clicks')
      .insert({
        service_id: serviceId,
        rank: b.rank == null ? null : parseInt(b.rank, 10) || null,
        search_event_id: b.searchEventId ?? b.search_event_id ?? null,
      })
      .then(({ error }) => { if (error) console.warn('[explore.click]', error.message); });
    return res.status(204).end();
  } catch { return res.status(204).end(); }
}

// ── GET /api/explore/featured ─────────────────────────────────
// Returns up to 5 active featured slot vendors.
async function getFeatured(req, res) {
  try {
    // TODO: query explore_featured_slots WHERE is_active = true AND ends_at > now()
    // JOIN profiles to get vendor details
    return res.json({ featured: [] });
  } catch (err) {
    console.error('[explore.getFeatured]', err);
    return res.status(500).json({ message: 'Failed to load featured hosts' });
  }
}

// ── GET /api/explore/categories ───────────────────────────────
// Returns active categories with vendor counts.
// supabaseAdmin (not the anon client): anon table grants were revoked in v3.27,
// so the anon client silently returns an empty rail on this public read.
async function getCategories(req, res) {
  try {
    const { data, error } = await supabaseAdmin
      .from('categories')
      // No icon_url: the column never existed on either DB, so selecting it
      // 500'd this endpoint and left the Explore category rail empty.
      .select('id, label, slug')
      .eq('status', 'active')
      .order('label', { ascending: true });

    if (error) throw error;
    return res.json({ categories: data || [] });
  } catch (err) {
    console.error('[explore.getCategories]', err);
    return res.status(500).json({ message: 'Failed to load categories' });
  }
}

// ── GET /api/explore/collections ──────────────────────────────
// Returns active collections with their vendors.
async function getCollections(req, res) {
  try {
    // TODO: query explore_collections + explore_collection_vendors
    // JOIN profiles for vendor details
    return res.json({ collections: [] });
  } catch (err) {
    console.error('[explore.getCollections]', err);
    return res.status(500).json({ message: 'Failed to load collections' });
  }
}

// ── GET /api/explore/sponsored ────────────────────────────────
// Returns vendors sponsored for a given keyword/category (for search results).
async function getSponsored(req, res) {
  try {
    const { keyword = '' } = req.query;
    // TODO: query explore_sponsored_keywords WHERE keyword = ? AND is_active = true
    // ORDER BY bid_amount DESC LIMIT 3
    return res.json({ sponsored: [], keyword });
  } catch (err) {
    console.error('[explore.getSponsored]', err);
    return res.status(500).json({ message: 'Failed to load sponsored hosts' });
  }
}

module.exports = {
  listServices, serveStaleOrEmpty, getSuggestions, getNextAvailable, logClick,
  getFeatured, getCategories, getCollections, getSponsored,
  // For the admin search console: the same catalogue guests search, read fresh.
  buildCatalog, loadLists, bustCatalog, liveRanker, controlRows, loadHidden,
};
