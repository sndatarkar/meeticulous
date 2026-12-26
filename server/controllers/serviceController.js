/**
 * serviceController.js
 * Vendor Service Module v2 — full CRUD with slug, rich fields, inclusions, FAQs etc.
 * Does NOT touch existing bookingController / authController / paymentController.
 */
const { publicAvailability } = require('../utils/timeOff');
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { setPublicCache } = require('../utils/httpCache');
const { getConfig: getPlatformConfig } = require('../services/platformConfig');
const { splitInclusiveFee, calculatePlatformFee } = require('../lib/pricingEngine');
const { bustSitemapCache } = require('../utils/sitemapCache');
const { bustPublicReadCaches } = require('../services/publicCacheBust');
const { closedCode, sendPageClosed } = require('../services/hostPage');
const { reviewsOff } = require('../services/hostReviews');
const { sortHostOrder, makeReorderHandler } = require('../services/catalogOrder');
const { withGuestPrices } = require('../services/guestPrice');
const responseCache = require('../services/responseCache');
const { resolveAndValidateCategory } = require('../lib/serviceCategory');
const { summarizePrices, BENCHMARK_MIN_SAMPLE } = require('../lib/priceBenchmark');

// Server-side read-through cache TTL for the assembled public service page.
const SERVICE_DETAIL_CACHE_MS = Number(process.env.SERVICE_DETAIL_CACHE_MS) || 120_000;
const { canActivateMore, canAddFreeService } = require('../middleware/planMiddleware');
const planService = require('../services/planService');
const { policyFromPreset } = require('../lib/cancellationPolicy');

// P4: is this host on a Pro (non-free) plan? Gates who can set a custom
// cancellation preset. resolveVendorPlan handles gifted-Pro / expiry.
const hostIsPro = async (userId) => {
  const { data: prof } = await supabaseAdmin
    .from('profiles').select('plan, plan_expires_at, subscription_status, gift').eq('id', userId).maybeSingle();
  return !planService.isFreeSlug(planService.resolveVendorPlan(prof || {}));
};

// Map a client-sent cancellation preset to the stored policy (server owns the tiers).
// Only touches the field when the client actually sent a preset.
const applyCancellationPreset = async (payload, body, userId) => {
  if (body.cancellation_preset === undefined) return;
  payload.cancellation_policy = policyFromPreset(body.cancellation_preset, { isPro: await hostIsPro(userId) });
};
const { getPublicAppearanceData } = require('./appearanceController');
const { trackServer } = require('../utils/trackServer');
const { runInBackground } = require('../utils/background');

// Clamp service money/time fields to safe bounds (audit P1-11). parseFloat/parseInt
// alone let a negative price through (parseFloat('-500') === -500), which breaks
// commission math and can yield a negative vendor payout. These match the
// validate.js bounds and are the controller-level backstop.
const clampPrice = (v) => Math.min(500000, Math.max(0, Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0));
const clampDuration = (v) => Math.min(480, Math.max(5, parseInt(v, 10) || 30));
const clampGrace = (v) => Math.min(1440, Math.max(0, parseInt(v, 10) || 0));

// ─── Slug helpers ────────────────────────────────────────────────────────────

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/--+/g, '-')
    .slice(0, 80);

// Words that are public profile routes (/:username/<word>), so a service slug can
// never take them — /:username/:slug is the service detail route and would be
// shadowed. products/courses/membership are the profile tabs; badges + booking
// were already routes. Keep in sync with the /:profileSlug/* block in App.jsx.
const RESERVED_SERVICE_SLUGS = new Set(['products', 'courses', 'membership', 'badges', 'booking']);

// GLOBALLY unique slug. The DB enforces it: services_slug_unique_idx is
// UNIQUE(slug) across ALL hosts, and GET /api/services/public/:slug resolves by
// slug alone. The old per-host check let a second host pick a title another host
// already used ("Growth strategy call" from the onboarding chips); the insert then
// failed on the unique index and the host could not publish at all.
//
// Order (founder ruling 2026-12-09): the plain title slug while free; on a clash
// "<title>-by-<host-name>" ("growth-strategy-call-by-durga-laxne"); if that is
// taken too (same host, same title again) a short random tail is added. A
// reserved profile-tab word is never handed out bare, so it starts at -by-.
const randomTail = () => Math.random().toString(36).slice(2, 6).padEnd(4, '0');

const hostNameSlug = async (hostId) => {
  const { data } = await supabaseAdmin.from('profiles').select('name, username').eq('id', hostId).maybeSingle();
  return slugify(data?.name || '') || slugify(data?.username || '') || 'host';
};

const uniqueSlug = async (baseSlug, hostId, excludeId = null) => {
  const taken = async (slug) => {
    let q = supabaseAdmin.from('services').select('id').eq('slug', slug);
    if (excludeId) q = q.neq('id', excludeId);
    const { data } = await q.maybeSingle();
    return !!data;
  };
  if (!RESERVED_SERVICE_SLUGS.has(baseSlug) && !(await taken(baseSlug))) return baseSlug;
  const byHost = `${baseSlug}-by-${await hostNameSlug(hostId)}`;
  if (!(await taken(byHost))) return byHost;
  // ponytail: 4 base36 chars per name is plenty; 5 tries then a timestamp, never an open loop.
  for (let i = 0; i < 5; i += 1) {
    const slug = `${byHost}-${randomTail()}`;
    if (!(await taken(slug))) return slug;
  }
  return `${byHost}-${Date.now().toString(36)}`;
};

// ─── Offline-venue guard ─────────────────────────────────────────────────────
// An offline (in-person) service must have somewhere for the guest to go, so the
// host's profile must carry a non-empty map_link before an offline listing can be
// saved. Server-side backstop for the ServiceForm inline field — blocks any
// direct-API create/update that sets meeting_mode='offline' with no venue on file.
// ponytail: only fires when the payload SETS meeting_mode; an API edit that omits
// meeting_mode on an already-offline service isn't retroactively trapped.
const offlineNeedsVenue = async (hostId, meetingMode) => {
  if (meetingMode !== 'offline') return null;
  const { data } = await supabaseAdmin
    .from('profiles').select('map_link').eq('id', hostId).single();
  if (String(data?.map_link || '').trim()) return null;
  return 'Add a venue map link to your profile before listing an in-person (offline) service, so guests know where to go.';
};

// ─── Field whitelist for v2 payload ─────────────────────────────────────────

const buildPayload = (body) => {
  const {
    title,
    short_description,
    long_description,
    service_type,      // 'online' | 'offline'
    price,
    duration,
    grace_period,      // minutes
    thumbnail_url,
    included_items,
    excluded_items,
    faqs,
    important_note,
    price_on_request,
    // legacy compat
    description,
    meeting_mode,
    type,
    grace_period_minutes,
  } = body;

  const p = {};
  if (title !== undefined)              p.title = title;
  if (short_description !== undefined)  p.short_description = short_description || '';
  if (description !== undefined)        p.description = description || '';          // legacy field
  if (long_description !== undefined)   p.long_description = long_description || '';
  // service_type maps to meeting_mode for backward compat
  if (service_type !== undefined)       p.meeting_mode = service_type;
  if (meeting_mode !== undefined)       p.meeting_mode = meeting_mode;
  if (type !== undefined)               p.type = type;
  if (price !== undefined)              p.price = clampPrice(price);
  if (duration !== undefined)           p.duration = clampDuration(duration);
  if (grace_period !== undefined)       p.grace_period_minutes = clampGrace(grace_period);
  if (grace_period_minutes !== undefined) p.grace_period_minutes = clampGrace(grace_period_minutes);
  if (thumbnail_url !== undefined)      p.thumbnail_url = thumbnail_url || '';
  if (included_items !== undefined)     p.included_items = Array.isArray(included_items) ? included_items : [];
  if (excluded_items !== undefined)     p.excluded_items = Array.isArray(excluded_items) ? excluded_items : [];
  if (faqs !== undefined)               p.faqs = Array.isArray(faqs) ? faqs : [];
  if (important_note !== undefined)     p.important_note = important_note || '';
  if (price_on_request !== undefined)   p.price_on_request = !!price_on_request;
  return p;
};

// ─── Safe DB helpers (handle stale schema cache) ─────────────────────────────

const V2_SELECT_COLS =
  'id,host_id,title,slug,short_description,long_description,description,' +
  'meeting_mode,type,price,duration,currency,grace_period_minutes,thumbnail_url,' +
  'included_items,excluded_items,faqs,important_note,rating,total_reviews,total_bookings,' +
  'category,primary_category,is_active,created_at,updated_at,cancellation_policy';

const LEGACY_SELECT_COLS =
  'id,host_id,title,slug,description,type,meeting_mode,price,duration,currency,' +
  'grace_period_minutes,thumbnail_url,is_active,created_at,updated_at';

// Admin-managed SEO columns (v3.19). Surfaced on PUBLIC reads so the page can
// render admin overrides + robots/canonical; vendors can't set them (not in
// buildPayload). is_indexable also drives the noindex meta on the service page.
// og_image (v3.154) is the generated per-service share card — surfaced here so
// the resolver can prefer it over seo_image/thumbnail. schemaMissing() degrades
// to V2 cols if the migration isn't applied yet.
// price_on_request (v3.169) rides with the SEO group so a pre-migration DB
// degrades to V2 cols (price shown, current behaviour) instead of 500ing.
const SEO_COLS = 'seo_title,seo_description,og_title,og_description,seo_image,og_image,is_indexable,price_on_request';

// Fetch a public service trying richest columns first, degrading gracefully if
// the SEO migration (or v2 columns) aren't applied yet: V2+SEO -> V2 -> LEGACY.
const schemaMissing = (err) =>
  err && /Could not find the|column.*does not exist/i.test(err.message || '');

const fetchPublicServiceSeo = async ({ hostId, slug }) => {
  const make = (cols) =>
    supabaseAdmin.from('services').select(cols)
      .eq('host_id', hostId).eq('slug', slug).eq('is_active', true).single();
  let r = await make(`${V2_SELECT_COLS},${SEO_COLS}`);
  if (schemaMissing(r.error)) r = await make(V2_SELECT_COLS);
  if (schemaMissing(r.error)) r = await make(LEGACY_SELECT_COLS);
  return r;
};

// Vendor profile for the public service page. Adds SEO override cols with a
// fallback so a pre-migration DB still resolves the vendor (404 otherwise).
const VENDOR_PUBLIC_COLS =
  'id,name,username,profession,tagline,location,profile_image,cover_image,bio,is_verified,' +
  'google_calendar_connected,badges,social_links,theme_color,plan';
const fetchPublicVendor = async (username) => {
  const make = (cols) =>
    supabaseAdmin.from('profiles').select(cols).eq('username', username).eq('role', 'host').single();
  // background_key + SEO cols are migration-sensitive — keep them OUT of the
  // fallback set so a pre-migration DB still resolves the vendor (404 otherwise).
  let r = await make(`${VENDOR_PUBLIC_COLS},background_key,seo_image,is_indexable`);
  if (schemaMissing(r.error)) r = await make(VENDOR_PUBLIC_COLS);
  return r;
};

const selectSafe = async (query) => {
  let r = await query.select(V2_SELECT_COLS);
  if (r.error && /Could not find the/i.test(r.error.message)) {
    r = await query.select(LEGACY_SELECT_COLS);
  }
  return r;
};

const insertSafe = async (payload) => {
  // Try full v2 insert; fall back to legacy columns if schema cache is stale
  let r = await supabaseAdmin.from('services').insert(payload).select(V2_SELECT_COLS).single();
  if (r.error && /Could not find the/i.test(r.error.message)) {
    const safe = {
      host_id:             payload.host_id,
      title:               payload.title,
      description:         payload.short_description || payload.description || '',
      type:                payload.type || 'one_on_one',
      meeting_mode:        payload.meeting_mode || 'online',
      duration:            payload.duration,
      price:               payload.price,
      currency:            payload.currency || 'INR',
      grace_period_minutes:payload.grace_period_minutes || 0,
      thumbnail_url:       payload.thumbnail_url || '',
      slug:                payload.slug,
      is_active:           payload.is_active !== false,
    };
    r = await supabaseAdmin.from('services').insert(safe).select(LEGACY_SELECT_COLS).single();
  }
  return r;
};

const updateSafe = async (id, hostId, updates) => {
  let r = await supabaseAdmin
    .from('services')
    .update(updates)
    .eq('id', id)
    .eq('host_id', hostId)
    .select(V2_SELECT_COLS)
    .single();
  if (r.error && /Could not find the/i.test(r.error.message)) {
    const safe = {};
    // `category` and `primary_category` are deliberately excluded from the legacy
    // fallback so a stale / pre-migration schema (without the columns) still
    // writes the core fields.
    const legacyCols = ['title','description','type','meeting_mode','duration','price','currency','grace_period_minutes','thumbnail_url','slug','is_active','updated_at'];
    legacyCols.forEach(k => { if (updates[k] !== undefined) safe[k] = updates[k]; });
    if (updates.short_description) safe.description = updates.short_description;
    if (updates.meeting_mode)      safe.meeting_mode = updates.meeting_mode;
    r = await supabaseAdmin
      .from('services')
      .update(safe)
      .eq('id', id)
      .eq('host_id', hostId)
      .select(LEGACY_SELECT_COLS)
      .single();
  }
  return r;
};

// ponytail: a host who deletes their only service and adds a new one counts as first again
// (deletes are hard, nothing remembers them). Store a first-published date if that matters.
const isOnlyService = async (hostId) => {
  const { count } = await supabaseAdmin
    .from('services').select('id', { count: 'exact', head: true }).eq('host_id', hostId);
  return count === 1;
};

// ─── POST /api/services  (vendor creates service) ────────────────────────────

const createService = async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ message: 'Title is required' });

    // Service must sit inside one of the host's categories.
    const chk = await resolveAndValidateCategory(supabaseAdmin, req.user.id, req.body.category, { required: true });
    if (!chk.ok) return res.status(chk.status).json({ message: chk.message });

    const baseSlug = slugify(title);
    const slug = await uniqueSlug(baseSlug, req.user.id);

    const p = buildPayload(req.body);
    await applyCancellationPreset(p, req.body, req.user.id); // P4 (server-gated on Pro)
    const venueErr = await offlineNeedsVenue(req.user.id, p.meeting_mode);
    if (venueErr) return res.status(400).json({ message: venueErr, map_link_required: true });
    // Interim fee-only mode (no Razorpay Route yet): hosts cannot list a paid
    // service — force the price to ₹0. A paid-enabled host (pilot allow-list) is
    // exempt. Flip fee_only_mode off on full Route go-live.
    const { feeOnlyForHost } = require('../services/paidMode');
    if (await feeOnlyForHost(req.user.id)) p.price = 0;
    p.category = chk.value;
    p.primary_category = chk.primary;
    p.host_id  = req.user.id;
    p.slug     = slug;
    p.currency = p.currency || 'INR';
    p.type     = p.type || 'one_on_one';
    p.is_active = true;

    // Free-service sub-cap: a new active price-0 service must fit the plan's
    // free_services limit (Starter 2; paid tiers unlimited).
    if (Number(p.price ?? 0) === 0) {
      const gate = await canAddFreeService(req.user.id);
      if (!gate.ok) return res.status(gate.status).json({ message: gate.message, upgrade_required: true });
    }

    const { data, error } = await insertSafe(p);
    if (error) return safeError(res, error);
    bustSitemapCache(); // new service may now be indexable
    bustPublicReadCaches();
    // Activation: a host published a live service. Services are created active
    // (is_active=true), so this IS a publish. PostHog's first-occurrence-per-user
    // gives the activation funnel; not an ad conversion. GA4 hears only of the host's first
    // one, as first_service_published (the browser already sends it service_published).
    // Every live service is made here, onboarding v1 and v2 included; a duplicate is never a first.
    res.status(201).json(data);
    runInBackground('createService:track', async () => {
      const first = await isOnlyService(req.user.id).catch(() => false);
      trackServer(req.user.id, "service_published", { service_id: data?.id, price: Number(p.price ?? 0), category: p.category },
        first ? { req, eventId: data?.id, ga4: { name: 'first_service_published' } } : {});
    });
  } catch (err) {
    safeError(res, err);
  }
};

// ─── GET /api/services  (vendor's own services) ──────────────────────────────

const getMyServices = async (req, res) => {
  try {
    // Kept Catalog also reads price_on_request (what a guest pays) and sort_order
    // (v3.227). Each is tried first and dropped on "column not found", so a DB
    // without them answers exactly as before.
    const read = (cols) => supabaseAdmin.from('services').select(cols).eq('host_id', req.user.id).order('created_at', { ascending: false });
    let data; let error;
    for (const cols of [`${V2_SELECT_COLS},price_on_request,sort_order`, `${V2_SELECT_COLS},price_on_request`, V2_SELECT_COLS, LEGACY_SELECT_COLS]) {
      ({ data, error } = await read(cols));
      if (!(error && /Could not find the|column .* does not exist/i.test(error.message))) break;
    }
    if (error) return safeError(res, error);
    const rows = await withGuestPrices(sortHostOrder(data || []), 'service', req.user.id);
    res.json(rows);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── PUT /api/services/reorder  (Kept Catalog, v3.227) ───────────────────────
// The order guests see on the booking page. Busts the public profile cache on
// success so the new order shows on the next read, not ~2 min later.
const reorderServices = makeReorderHandler('services', { onSaved: bustPublicReadCaches });

// ─── GET /api/services/:id  (vendor fetches one service) ────────────────────

const getServiceById = async (req, res) => {
  try {
    let r = await supabaseAdmin.from('services').select(V2_SELECT_COLS).eq('id', req.params.id).eq('host_id', req.user.id).single();
    if (r.error && /Could not find the/i.test(r.error.message)) {
      r = await supabaseAdmin.from('services').select(LEGACY_SELECT_COLS).eq('id', req.params.id).eq('host_id', req.user.id).single();
    }
    if (r.error || !r.data) return res.status(404).json({ message: 'Service not found' });
    res.json(r.data);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── PUT /api/services/:id ───────────────────────────────────────────────────

const updateService = async (req, res) => {
  try {
    const updates = buildPayload(req.body);
    await applyCancellationPreset(updates, req.body, req.user.id); // P4 (server-gated on Pro)
    const venueErr = await offlineNeedsVenue(req.user.id, updates.meeting_mode);
    if (venueErr) return res.status(400).json({ message: venueErr, map_link_required: true });
    // Interim fee-only mode: no paid listings — force ₹0 on every update
    // (a paid-enabled host on the pilot allow-list is exempt).
    const { feeOnlyForHost } = require('../services/paidMode');
    if (await feeOnlyForHost(req.user.id)) updates.price = 0;
    if (req.body.category !== undefined) {
      const chk = await resolveAndValidateCategory(supabaseAdmin, req.user.id, req.body.category, { required: false });
      if (!chk.ok) return res.status(chk.status).json({ message: chk.message });
      updates.category = chk.value;
      updates.primary_category = chk.primary;
    }
    updates.updated_at = new Date().toISOString();

    // Re-slug if title changed
    if (req.body.title) {
      const base = slugify(req.body.title);
      updates.slug = await uniqueSlug(base, req.user.id, req.params.id);
    }

    // No OG-card dirty-marking: the service share card is now a stateless Cloudinary
    // URL (services/seo/hostOgCard → cloudinaryServiceCard), composited on crawl from
    // live service fields, so a title/price edit needs no regen. (The old v3.154
    // og_status state machine + generateServiceOgImages sweep are gone.)

    // Free-service sub-cap: only a LIVE service flipping paid→₹0 enters the free
    // set and must fit the cap. Editing an already-free service (or an inactive
    // one) doesn't add a new free listing, so it isn't gated — keeps benign edits
    // and grandfathered rows working.
    if (updates.price === 0) {
      const { data: cur } = await supabaseAdmin
        .from('services').select('is_active, price').eq('id', req.params.id).eq('host_id', req.user.id).single();
      if (cur?.is_active && Number(cur.price ?? 0) !== 0) {
        const gate = await canAddFreeService(req.user.id, { excludeId: req.params.id });
        if (!gate.ok) return res.status(gate.status).json({ message: gate.message, upgrade_required: true });
      }
    }

    const { data, error } = await updateSafe(req.params.id, req.user.id, updates);
    if (error) return safeError(res, error);
    bustSitemapCache(); // title/slug change moves the canonical URL
    bustPublicReadCaches();
    res.json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── DELETE /api/services/:id ────────────────────────────────────────────────

const deleteService = async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('services')
      .delete()
      .eq('id', req.params.id)
      .eq('host_id', req.user.id);
    if (error) {
      // P2-16: services→bookings is ON DELETE RESTRICT, so a service with bookings
      // can't be hard-deleted (that would erase paid/completed booking history).
      // Deactivate it instead — it drops off the public profile, records survive.
      if (error.code === '23503' || /foreign key/i.test(error.message || '')) {
        const { error: deErr } = await supabaseAdmin
          .from('services')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('id', req.params.id).eq('host_id', req.user.id);
        if (deErr) return safeError(res, deErr);
        bustSitemapCache();
        bustPublicReadCaches();
        return res.json({ deactivated: true, message: 'This service has existing bookings, so it was hidden instead of deleted (booking history is preserved).' });
      }
      return safeError(res, error);
    }
    bustSitemapCache(); // removed service drops from the sitemap
    bustPublicReadCaches();
    res.json({ message: 'Service deleted' });
  } catch (err) {
    safeError(res, err);
  }
};

// ─── POST /api/services/:id/duplicate ───────────────────────────────────────

const duplicateService = async (req, res) => {
  try {
    let r = await supabaseAdmin.from('services').select(V2_SELECT_COLS).eq('id', req.params.id).eq('host_id', req.user.id).single();
    if (r.error && /Could not find the/i.test(r.error.message)) {
      r = await supabaseAdmin.from('services').select(LEGACY_SELECT_COLS).eq('id', req.params.id).eq('host_id', req.user.id).single();
    }
    if (r.error || !r.data) return res.status(404).json({ message: 'Service not found' });

    const orig = r.data;
    const { id, created_at, updated_at, slug: origSlug, total_bookings, total_reviews, rating, ...rest } = orig;

    const newTitle = `${rest.title} (Copy)`;
    const baseSlug = slugify(newTitle);
    const newSlug  = await uniqueSlug(baseSlug, req.user.id);

    const payload = { ...rest, title: newTitle, slug: newSlug, is_active: false, host_id: req.user.id };
    const { data, error } = await insertSafe(payload);
    if (error) return safeError(res, error);
    res.status(201).json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── PUT /api/services/:id/toggle ────────────────────────────────────────────

const toggleService = async (req, res) => {
  try {
    const { data: svc } = await supabaseAdmin.from('services').select('is_active, price').eq('id', req.params.id).eq('host_id', req.user.id).single();
    if (!svc) return res.status(404).json({ message: 'Service not found' });

    // P1-1: activating (inactive→active) must respect the plan's active-service cap…
    if (!svc.is_active) {
      const gate = await canActivateMore(req.user.id, 'services');
      if (!gate.ok) return res.status(gate.status).json({ message: gate.message, upgrade_required: true });
      // …and, if it's a free service, the free-service sub-cap too.
      if (Number(svc.price ?? 0) === 0) {
        const freeGate = await canAddFreeService(req.user.id, { excludeId: req.params.id });
        if (!freeGate.ok) return res.status(freeGate.status).json({ message: freeGate.message, upgrade_required: true });
      }
    }

    const { error } = await supabaseAdmin
      .from('services')
      .update({ is_active: !svc.is_active, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('host_id', req.user.id);
    if (error) return safeError(res, error);
    bustSitemapCache(); // activating/deactivating adds/removes from the sitemap
    bustPublicReadCaches();
    res.json({ is_active: !svc.is_active });
  } catch (err) {
    safeError(res, err);
  }
};

// ─── GET /api/services/public/:slug  (public, no auth) ───────────────────────

// Assemble the public service page (6+ queries). Returns { notFound: true } |
// { payload }, so responseCache.getOrSet can wrap the whole thing.
const buildPublicServiceBySlug = async (slug) => {
  let r = await supabaseAdmin
    .from('services')
    .select(V2_SELECT_COLS)
    .eq('slug', slug)
    .eq('is_active', true)
    .single();
  if (r.error && /Could not find the/i.test(r.error.message)) {
    r = await supabaseAdmin.from('services').select(LEGACY_SELECT_COLS).eq('slug', slug).eq('is_active', true).single();
  }
  if (r.error || !r.data) return { notFound: true };

  const svc = r.data;

  // Fetch vendor profile
  const { data: vendor } = await supabaseAdmin
    .from('profiles')
    .select('id,name,username,profession,tagline,profile_image,cover_image,bio,is_verified,google_calendar_connected,badges')
    .eq('id', svc.host_id)
    .single();

  // Fetch vendor's total active services count
  const { count: totalServices } = await supabaseAdmin
    .from('services')
    .select('id', { count: 'exact', head: true })
    .eq('host_id', svc.host_id)
    .eq('is_active', true);

  // Fetch availability
  const { data: availability } = await supabaseAdmin
    .from('availability')
    .select('*')
    .eq('host_id', svc.host_id)
    .single();

  // Fetch reviews for this service (via bookings)
  const { data: reviews } = await supabaseAdmin
    .from('reviews')
    .select('id,rating,comment,created_at,profiles!reviews_reviewer_id_fkey(name,profile_image)')
    .eq('service_id', svc.id)
    .eq('direction', 'guest_to_host')
    .neq('status', 'hidden')   // admin-hidden reviews are excluded from public reads
    .order('created_at', { ascending: false })
    .limit(20);

  // Aggregate review stats. Reviews off: no review or rating leaves the server for this page.
  const noReviews = await reviewsOff({ id: svc.host_id });
  if (noReviews) Object.assign(svc, { rating: null, total_reviews: 0 });
  const reviewList = noReviews ? [] : reviews || [];
  const avgRating = reviewList.length
    ? parseFloat((reviewList.reduce((s, r) => s + r.rating, 0) / reviewList.length).toFixed(2))
    : 0;

  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviewList.filter((r) => r.rating === star).length,
  }));

  return {
    payload: {
      service: svc,
      vendor: vendor || {},
      totalServices: totalServices || 0,
      availability: publicAvailability(availability) || null, // no private time-off reasons
      reviews: reviewList,
      ...(noReviews && { reviews_off: true }),
      avgRating,
      ratingBreakdown,
    },
  };
};

const getPublicServiceBySlug = async (req, res) => {
  try {
    const outcome = await responseCache.getOrSet(
      `service:slug:${req.params.slug}`,
      SERVICE_DETAIL_CACHE_MS,
      () => buildPublicServiceBySlug(req.params.slug),
    );
    if (outcome.notFound) return res.status(404).json({ message: 'Service not found' });
    const closed = await closedCode({ id: outcome.payload.service.host_id });
    if (closed) return sendPageClosed(res, closed);

    // Public, anonymous service page — cacheable with a short TTL.
    setPublicCache(res, 120);
    res.json(outcome.payload);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── GET /api/services/public/:profileSlug/:serviceSlug  (public, no auth) ───
// Validates service belongs to vendor identified by profileSlug (username).
// Returns the same payload shape as getPublicServiceBySlug.

// Assemble the vendor-scoped public service page. Returns
// { hostNotFound: true } | { notFound: true } | { payload }.
const buildPublicServiceByProfileAndSlug = async (profileSlug, serviceSlug) => {
  // 1. Resolve the vendor by username (profileSlug)
  const { data: vendor, error: vendorErr } = await fetchPublicVendor(profileSlug);

  if (vendorErr || !vendor) {
    return { hostNotFound: true };
  }

  // 2. Resolve the service by slug, scoped to this vendor (with SEO overrides)
  const r = await fetchPublicServiceSeo({ hostId: vendor.id, slug: serviceSlug });

  if (r.error || !r.data) {
    return { notFound: true };
  }

  const svc = r.data;

  // 3. Fetch supporting data
  const [
    { count: totalServices },
    { count: totalBookings },
    { data: availability },
    { data: reviews },
    { data: hostServices },
  ] = await Promise.all([
    supabaseAdmin.from('services').select('id', { count: 'exact', head: true }).eq('host_id', vendor.id).eq('is_active', true),
    // Host-level booking count (paid + free-confirmed both carry payment_status='paid').
    supabaseAdmin.from('bookings').select('id', { count: 'exact', head: true }).eq('host_id', vendor.id).eq('payment_status', 'paid'),
    supabaseAdmin.from('availability').select('*').eq('host_id', vendor.id).single(),
    supabaseAdmin.from('reviews').select('id,rating,comment,created_at,profiles!reviews_reviewer_id_fkey(name,profile_image)').eq('service_id', svc.id).eq('direction', 'guest_to_host').neq('status', 'hidden').order('created_at', { ascending: false }).limit(20),
    // "More from this host" (audit G-3). Its own query so a failure only empties the list.
    supabaseAdmin.from('services').select('id, title, slug, price, duration, meeting_mode, price_on_request').eq('host_id', vendor.id).eq('is_active', true).order('created_at', { ascending: true }).limit(5),
  ]);

  // Reviews off: no review or rating leaves the server for this page.
  const noReviews = await reviewsOff({ id: vendor.id });
  if (noReviews) Object.assign(svc, { rating: null, total_reviews: 0 });
  const reviewList = noReviews ? [] : reviews || [];
  const avgRating = reviewList.length
    ? parseFloat((reviewList.reduce((s, r) => s + r.rating, 0) / reviewList.length).toFixed(2))
    : 0;

  const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviewList.filter((r) => r.rating === star).length,
  }));

  // Resolve service-category slug → human label for the public service page.
  const service = svc;
  if (service && service.category) {
    let q = supabaseAdmin.from('service_categories').select('name').eq('slug', service.category);
    // Pair lookup once v3.60 stamps the profession; slug-only pre-migration.
    if (service.primary_category) q = q.eq('primary_category', service.primary_category);
    const { data: cat } = await q.limit(1).maybeSingle();
    service.category_label = cat?.name || null;
  }

  // Customer-facing booking charge = the flat, GST-INCLUSIVE platform fee
  // (pricing v2): bookingFee is the gross, the breakdown is its taxable value +
  // the GST backed out of it. Same split as computeBreakdown, so the price the
  // guest sees here matches what they pay. Falls back to 0 on error.
  let bookingFee = 0;
  let bookingFeeBreakdown = { platformFee: 0, tax: 0 };
  // Interim fee-only mode: true = every booking (even a ₹0 service) pays the fee.
  // Default true so the guest checkout fails safe toward charging the fee.
  let feeOnly = true;
  try {
    const { platformFee, gstRate } = await getPlatformConfig();
    const { data: planRow } = await supabaseAdmin
      .from('profiles').select('plan, plan_expires_at').eq('id', vendor.id).maybeSingle();
    const hostWaivesFee = typeof planService.waivesPlatformFee === 'function'
      && planService.waivesPlatformFee(planService.resolveVendorPlan(planRow || {}));
    if (hostWaivesFee) {
      feeOnly = false;
    } else {
      feeOnly = await require('../services/paidMode').feeOnlyForHost(vendor.id);
      // Same ₹300 floor as checkout; a ₹0 service keeps the figure for fee-only mode.
      const price = Number(service.price) || 0;
      const split = splitInclusiveFee(
        calculatePlatformFee(price, { platformFee: Number(platformFee) || 0, chargeFeeOnFree: price === 0 }), { gstRate });
      bookingFee = split.gross;
      bookingFeeBreakdown = { platformFee: split.taxable, tax: split.gst };
    }
  } catch (_) { bookingFee = 0; bookingFeeBreakdown = { platformFee: 0, tax: 0 }; }

  // Embed the host's appearance (enabled backgrounds + default) so the service
  // page can render the right background without a second request. Decorative —
  // non-fatal on error so the page still loads.
  let appearance = { backgrounds: [], default_background: null };
  try { appearance = await getPublicAppearanceData(); } catch (_) { /* non-fatal: decorative */ }

  return {
    payload: {
      service: service,
      vendor: vendor || {},
      appearance,
      totalServices: totalServices || 0,
      totalBookings: totalBookings || 0,
      availability: publicAvailability(availability) || null, // no private time-off reasons
      reviews: reviewList,
      ...(noReviews && { reviews_off: true }),
      avgRating,
      ratingBreakdown,
      // Up to 4 of this host's other active services — internal links, public fields only.
      moreServices: (hostServices || []).filter((s) => s && s.id !== svc.id && s.slug && s.title).slice(0, 4)
        .map(({ id: _id, ...s }) => s),
      bookingFee,
      bookingFeeBreakdown,
      feeOnly,
    },
  };
};

const getPublicServiceByProfileAndSlug = async (req, res) => {
  try {
    const { profileSlug, serviceSlug } = req.params;
    const outcome = await responseCache.getOrSet(
      `service:pair:${profileSlug}/${serviceSlug}`,
      SERVICE_DETAIL_CACHE_MS,
      () => buildPublicServiceByProfileAndSlug(profileSlug, serviceSlug),
    );
    if (outcome.hostNotFound) return res.status(404).json({ message: 'Host not found' });
    if (outcome.notFound) return res.status(404).json({ message: 'Service not found' });

    // Public, anonymous service page — cacheable with a short TTL.
    setPublicCache(res, 120);
    res.json(outcome.payload);
  } catch (err) {
    safeError(res, err);
  }
};

// ─── Price benchmark ─────────────────────────────────────────────────────────
// Advisory only: "similar hosts charge ₹X–₹Y". Data-grounded, never an LLM guess
// (an LLM emitting prices would fabricate numbers and fight the listing
// FABRICATION guard). Math lives in lib/priceBenchmark.js (pure, unit-tested).
// See docs/specs/ai-price-suggestion.md.

// GET /api/services/price-benchmark?category=<sub-slug>
// Scoped to the host's own profession (primary_category); narrows to the
// sub-category when that alone clears the min sample, else falls back to the
// whole profession. Excludes the host's own / inactive / free (<₹100) services.
const getPriceBenchmark = async (req, res) => {
  try {
    const hostId = req.user.id;
    const category = (req.query.category || '').trim() || null;

    // Host's profession scopes the benchmark.
    const { data: prof } = await supabaseAdmin
      .from('profiles').select('primary_category').eq('id', hostId).single();
    const profession = prof?.primary_category || null;
    if (!profession) return res.status(200).json({ sample_size: 0, low: null, median: null, high: null, basis: null });

    const { data: rows, error } = await supabaseAdmin
      .from('services')
      .select('price, category')
      .eq('is_active', true)
      .eq('primary_category', profession)
      .neq('host_id', hostId)
      .gte('price', 100);
    if (error) throw error;

    const list = rows || [];
    // Try the sub-category first; fall back to the whole profession when thin.
    let basis = 'profession';
    let summary = summarizePrices(list.map((r) => r.price));
    if (category) {
      const sub = summarizePrices(list.filter((r) => r.category === category).map((r) => r.price));
      if (sub.sample_size >= BENCHMARK_MIN_SAMPLE) { summary = sub; basis = 'category'; }
    }

    return res.status(200).json({ ...summary, basis: summary.median == null ? null : basis });
  } catch (err) {
    // Missing column / un-migrated DB etc: degrade to "no data", never 500 — the
    // chip just stays hidden. Unexpected errors still route through safeError.
    if (/Could not find the|does not exist/i.test(err?.message || '')) {
      return res.status(200).json({ sample_size: 0, low: null, median: null, high: null, basis: null });
    }
    return safeError(res, err);
  }
};

// ─── Exports ─────────────────────────────────────────────────────────────────

module.exports = {
  reorderServices,
  createService,
  getMyServices,
  getServiceById,
  updateService,
  deleteService,
  duplicateService,
  toggleService,
  getPublicServiceBySlug,
  getPublicServiceByProfileAndSlug,
  buildPublicServiceByProfileAndSlug, // used by prerenderController for bot-traffic meta shells
  getPriceBenchmark,
  uniqueSlug, // exported for the reserved-slug test
};
