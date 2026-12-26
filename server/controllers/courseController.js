const parseCourseDetails = require('../utils/courseDetails');
const missingDetails = error => error?.message?.includes('public_details') && isMissingCol(error);
const detailsUnavailable = { message: 'Course details need a database update. Your changes were not saved.' };
// Video Courses — Pro-gated billable product line (v3.214).
// A course = title/description/price + ordered video lessons, bought once, then
// watchable in-app by the buyer. Mirrors the digital-products Razorpay one-time
// order+verify rail; access is an in-app grant (course_purchases row), not an
// emailed download token. Purchase requires login (buyer_id = session) — a
// course is watched in-app, so there is no anonymous/OTP buy path (deferred).
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { priceTooLow, tooLowMessage } = require('../lib/minPrice');
const planService = require('../services/planService');
const platformConfig = require('../services/platformConfig');
const razorpayConfig = require('../services/razorpayConfig');
const { verifySignature } = require('../utils/razorpaySignature');
const {
  round2, calculateCommission, calculateCommissionGst, calculateCommissionTaxable, computeBreakdown, resolveWithholding,
} = require('../lib/pricingEngine');
const featureFlags = require('../services/featureFlags');
const { postSafe } = require('../services/ledger/postingService');
const { coursePaymentEntry } = require('../services/ledger/journalTemplates');
const { isDemoPayment } = require('../lib/demoPayment');
const { trackSale } = require('../services/saleEvents');
const { sortHostOrder, applyHostOrder } = require('../services/catalogOrder');
const { withGuestPrices } = require('../services/guestPrice');
const { auditLog, securityLog } = require('../utils/logger');
const { resolveCatalogItem } = require('../services/catalogSlug');
const couponService = require('../services/couponService');
const payoutEligibility = require('../services/payoutEligibility');
const { runInBackground } = require('../utils/background');
const { sendCourseEnrolled } = require('../services/courseEmails');
const { closedCode, sendPageClosed, refuseClosedSale } = require('../services/hostPage');
const { reviewsOff, reviewsOffHosts } = require('../services/hostReviews');

// ponytail: schema-fallback — if the v3.214 tables aren't applied yet, Supabase
// returns a "relation does not exist" error. Treat that as "no courses" for
// reads and a soft 503 for writes, so a missing migration never 500s.
const MISSING_TABLE_RE = /relation .* does not exist|Could not find the table|schema cache/i;
const isMissingTable = (err) => err && MISSING_TABLE_RE.test(err.message || '');

// v3.247 columns (delivery_mode, access_url, is_preview, buyer_google_email) may
// not be applied yet — callers retry on the legacy shape when this matches.
const MISSING_COL_RE = /Could not find the|column .* does not exist/i;
const isMissingCol = (err) => err && MISSING_COL_RE.test(err.message || '');
// v3.248 compare_price missing: drop just that column, keep the rest of the shape.
const isMissingCompare = (err) => isMissingCol(err) && /compare_price/.test(err.message || '');

// "Original price" shown struck through: kept only when it is a number above the price.
const sanitizeCompare = (compare, price) => {
  if (compare == null || compare === '') return null;
  const n = Number(compare);
  return Number.isFinite(n) && n > (Number(price) || 0) ? round2(n) : null;
};

// Promo code for a course checkout (flag `coupons`, as on bookings). The discount is
// always recomputed here from the DB price — never taken from the client.
// Returns {} (no code), { error } (400 message) or { coupon, discount }.
const COUPONS_OFF = "Promo codes aren't available";
const resolveCoupon = async (course, code) => {
  if (!String(code || '').trim()) return {};
  if (!(await featureFlags.isFeatureEnabled('coupons'))) return { error: COUPONS_OFF };
  const r = await couponService.validate(code, { hostId: course.host_id, servicePrice: Number(course.price) || 0 });
  if (!r.ok) return { error: r.reason };
  return { coupon: r.coupon, discount: r.discount };
};

// Atomic redemption (v3.248 claim_coupon_redemption): the limit check and the +1
// are one UPDATE, so concurrent checkouts can't all use a 1-use code. Returns
// true when claimed, false when the code is used up / expired / inactive.
// RPC missing (v3.248 not applied) → the old unconditional counter.
const MISSING_FN_RE = /Could not find the function|function .* does not exist/i;
const claimCoupon = async (couponId) => {
  const { data, error } = await supabaseAdmin.rpc('claim_coupon_redemption', { c_id: couponId });
  if (error && MISSING_FN_RE.test(error.message || '')) { await couponService.redeem(couponId); return true; }
  if (error) throw error;
  return !!data;
};

// Delivery mode: 'watch' (in-app video) or 'online' (Drive folder shared after
// payment). Returns { delivery_mode, access_url } or { error }.
const normalizeDelivery = ({ delivery_mode, access_url }) => {
  const mode = delivery_mode === 'online' ? 'online' : 'watch';
  const url = access_url == null ? '' : String(access_url).trim().slice(0, 2000);
  if (url && !/^https:\/\//i.test(url)) return { error: 'Access link must start with https://' };
  if (mode === 'online' && !url) return { error: 'Add the folder link buyers get after paying.' };
  return { delivery_mode: mode, access_url: url || null };
};

const slugify = (title) =>
  String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course';

const uniqueHostSlug = async (hostId, title) => {
  const base = slugify(title);
  const { data: rows } = await supabaseAdmin
    .from('courses').select('slug').eq('host_id', hostId).like('slug', `${base}%`);
  const used = new Set((rows || []).map((r) => r.slug));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
};

// Replace a course's lessons with the given array (ordered). Lean editor model:
// the client always sends the full lesson list, we delete+reinsert. Skips rows
// without a title (a title-only lesson is kept: online courses list topics with
// no video). No-op on an undefined lessons payload.
const replaceLessons = async (courseId, lessons) => {
  if (!Array.isArray(lessons)) return;
  await supabaseAdmin.from('course_lessons').delete().eq('course_id', courseId);
  const rows = lessons
    .filter((l) => l && l.title)
    .map((l, i) => ({
      course_id: courseId,
      title: String(l.title).slice(0, 300),
      video_url: String(l.video_url || '').slice(0, 2000),
      is_preview: !!l.is_preview,
      sort_order: i,
    }));
  if (!rows.length) return;
  const { error } = await supabaseAdmin.from('course_lessons').insert(rows);
  if (!error) return;
  if (!isMissingCol(error)) throw error; // never lose lessons silently
  const retry = await supabaseAdmin.from('course_lessons').insert(rows.map(({ is_preview, ...r }) => r)); // eslint-disable-line no-unused-vars
  if (retry.error) throw retry.error;
};

const ONLINE_UNAVAILABLE = { message: 'Online access is not available yet.' };

// ── POST /api/courses ─────────────────────────────────────────
const createCourse = async (req, res) => {
  try {
    // Pricing v2 §4 item 1: courses are open on every plan — they earn the
    // `courses` commission rate instead of being Pro-gated.
    const { title, description, price, thumbnail_url, is_active, lessons } = req.body;
    const details = parseCourseDetails(req.body.public_details, lessons);
    if (details.error) return res.status(400).json({ message: details.error });
    if (!title || price == null) return res.status(400).json({ message: 'title and price are required' });
    if (priceTooLow(price)) return res.status(400).json({ message: tooLowMessage('courses') });
    const delivery = normalizeDelivery(req.body);
    if (delivery.error) return res.status(400).json({ message: delivery.error });

    const slug = await uniqueHostSlug(req.user.id, title);
    const base = {
      host_id: req.user.id, title, description, price: Number(price) || 0,
      thumbnail_url, slug, is_active: !!is_active,
      ...(details.value && { public_details: details.value }),
    };
    const insert = (row) => supabaseAdmin.from('courses').insert(row).select().single();
    const compare = sanitizeCompare(req.body.compare_price, base.price);
    let { data: course, error } = await insert({ ...base, ...delivery, ...(compare != null && { compare_price: compare }) });
    if (compare != null && isMissingCompare(error)) ({ data: course, error } = await insert({ ...base, ...delivery })); // v3.248 not applied yet
    if (missingDetails(error)) return res.status(503).json(detailsUnavailable);
    if (isMissingCol(error)) { // v3.247 not applied yet
      // An online course cannot be stored without its columns — refuse rather than save it as 'watch'.
      if (delivery.delivery_mode === 'online') return res.status(503).json(ONLINE_UNAVAILABLE);
      ({ data: course, error } = await supabaseAdmin.from('courses').insert(base).select().single());
    }
    if (error) {
      if (isMissingTable(error)) return res.status(503).json({ message: 'Courses are not available yet.' });
      return safeError(res, error);
    }
    await replaceLessons(course.id, lessons);
    res.status(201).json(course);
  } catch (error) { safeError(res, error); }
};

// ── GET /api/courses/mine/all ─────────────────────────────────
const getMyCourses = async (req, res) => {
  try {
    const mine = (lessonCols) => supabaseAdmin.from('courses')
      .select(`*, course_lessons(${lessonCols})`)
      .eq('host_id', req.user.id).order('created_at', { ascending: false });
    // '*' already carries delivery_mode / access_url once v3.247 is applied.
    let { data, error } = await mine('id, title, video_url, is_preview, sort_order');
    if (isMissingCol(error)) ({ data, error } = await mine('id, title, video_url, sort_order'));
    if (error) {
      if (isMissingTable(error)) return res.json([]);
      return safeError(res, error);
    }
    // Kept Catalog: the host's order (v3.227) + what a guest pays (server-computed).
    res.json(await withGuestPrices(sortHostOrder(data || []), 'course', req.user.id));
  } catch (error) { safeError(res, error); }
};

// ── PUT /api/courses/:id ──────────────────────────────────────
const updateCourse = async (req, res) => {
  try {
    const { title, description, price, thumbnail_url, is_active, lessons } = req.body;
    const details = parseCourseDetails(req.body.public_details, lessons);
    if (details.error) return res.status(400).json({ message: details.error });
    if (price !== undefined && priceTooLow(price)) return res.status(400).json({ message: tooLowMessage('courses') });
    const updates = { updated_at: new Date().toISOString() };
    if (details.value !== undefined) updates.public_details = details.value;
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (price !== undefined) updates.price = Number(price) || 0;
    if (thumbnail_url !== undefined) updates.thumbnail_url = thumbnail_url;
    if (is_active !== undefined) updates.is_active = !!is_active;
    let delivery = null;
    if (req.body.delivery_mode !== undefined || req.body.access_url !== undefined) {
      // A partial PUT keeps the stored half: merge it in before validating.
      let { delivery_mode, access_url } = req.body;
      if (delivery_mode === undefined || access_url === undefined) {
        const { data: stored } = await supabaseAdmin.from('courses')
          .select('delivery_mode, access_url').eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
        if (delivery_mode === undefined) delivery_mode = stored?.delivery_mode;
        if (access_url === undefined) access_url = stored?.access_url;
      }
      delivery = normalizeDelivery({ delivery_mode, access_url });
      if (delivery.error) return res.status(400).json({ message: delivery.error });
    }

    // compare_price: null unless above the price (the stored price on a partial PUT).
    let compare;
    if (req.body.compare_price !== undefined) {
      let p = updates.price;
      if (p === undefined) {
        const { data: stored } = await supabaseAdmin.from('courses')
          .select('price').eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
        p = stored?.price;
      }
      compare = { compare_price: sanitizeCompare(req.body.compare_price, p) };
    }

    const doUpdate = (u) => supabaseAdmin.from('courses')
      .update(u).eq('id', req.params.id).eq('host_id', req.user.id).select().single();
    const withDelivery = delivery ? { ...updates, ...delivery } : updates;
    let { data: course, error } = await doUpdate(compare ? { ...withDelivery, ...compare } : withDelivery);
    if (compare && isMissingCompare(error)) ({ data: course, error } = await doUpdate(withDelivery)); // v3.248 not applied yet
    if (missingDetails(error)) return res.status(503).json(detailsUnavailable);
    if (delivery && isMissingCol(error)) { // v3.247 not applied yet
      if (delivery.delivery_mode === 'online') return res.status(503).json(ONLINE_UNAVAILABLE);
      ({ data: course, error } = await doUpdate(updates));
    }
    if (error || !course) return res.status(404).json({ message: 'Course not found' });
    await replaceLessons(course.id, lessons);
    res.json(course);
  } catch (error) { safeError(res, error); }
};

// ── DELETE /api/courses/:id ───────────────────────────────────
// A sold course is never deleted: course_purchases is ON DELETE CASCADE, so it
// would take buyer access and the sale rows payouts/ledger/withholding read.
const deleteCourse = async (req, res) => {
  try {
    const { count, error: soldErr } = await supabaseAdmin.from('course_purchases')
      .select('id', { count: 'exact', head: true })
      .eq('course_id', req.params.id).in('payment_status', ['paid', 'refunded']);
    if (soldErr) return safeError(res, soldErr); // fail closed: unsure = keep it
    if (count > 0) return res.status(409).json({ message: 'People have bought this. Hide it instead so they keep access.' });
    const { error } = await supabaseAdmin.from('courses')
      .delete().eq('id', req.params.id).eq('host_id', req.user.id);
    if (error) return safeError(res, error);
    res.json({ message: 'Course deleted' });
  } catch (error) { safeError(res, error); }
};

// LEGACY_PUBLIC_COLS = pre-v3.247 shape, used when the new columns are missing.
const LEGACY_PUBLIC_COLS =
  'id, title, description, price, thumbnail_url, slug, purchase_count, host_id, created_at, updated_at, ' +
  'profiles!courses_host_id_fkey(name, username, profile_image, tagline, theme_color, is_verified, profession, social_links), ' +
  'course_lessons(id, title, sort_order)';
const V247_PUBLIC_COLS =
  'id, title, description, price, thumbnail_url, slug, purchase_count, host_id, created_at, updated_at, delivery_mode, ' +
  'profiles!courses_host_id_fkey(name, username, profile_image, tagline, theme_color, is_verified, profession, social_links, bio), ' +
  'course_lessons(id, title, video_url, is_preview, sort_order)';
const PUBLIC_COLS = `compare_price, ${V247_PUBLIC_COLS}`;

// ── GET /api/courses/p/:username/:slug ────────────────────────
// Public course page. Lesson TITLES only — video_url ships ONLY for free-preview
// lessons (is_preview); never access_url (that's the paywall).
const getCoursePublic = async (req, res) => {
  try {
    const { username, slug } = req.params;
    // plan + plan_expires_at only decide show_branding; they never leave the server.
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id, plan, plan_expires_at').eq('username', username).single();
    if (!host) return res.status(404).json({ message: 'Course not found' });

    // slug → id → legacy slug (v3.229); the payload's slug is the canonical one.
    let { data, error } = await resolveCatalogItem('courses', host.id, slug, 'public_details, ' + PUBLIC_COLS);
    if (missingDetails(error)) ({ data, error } = await resolveCatalogItem('courses', host.id, slug, PUBLIC_COLS));
    if (isMissingCompare(error)) ({ data, error } = await resolveCatalogItem('courses', host.id, slug, V247_PUBLIC_COLS));
    if (isMissingCol(error)) ({ data, error } = await resolveCatalogItem('courses', host.id, slug, LEGACY_PUBLIC_COLS));
    if (error && isMissingTable(error)) return res.status(404).json({ message: 'Course not found' });
    if (error) return safeError(res, error);
    const closed = await closedCode({ id: host.id });
    if (!data) return closed ? sendPageClosed(res, closed) : res.status(404).json({ message: 'Course not found' });
    if (closed) {
      const access = req.user?.id ? await hasAccess(req.user.id, data.id) : {};
      if (!access.ok || access.isHost) return sendPageClosed(res, closed); // paid buyers only
      res.set('Cache-Control', 'private, no-store'); // this buyer's answer, never anyone else's
    }

    // No platform fee on digital goods (pricing v2 §2.1 Change A): the guest fee is a BOOKING fee, appointments only. The guest pays the listed price; fields stay in the payload at 0 so older clients render unchanged.
    const cfg = await platformConfig.getConfig();
    const price = Number(data.price) || 0;
    // Explicit lesson mapping (never spread a row): video_url only on http(s) previews.
    delete data.access_url; // defence in depth: the select omits it, but it must never reach the public payload
    const lessons = (data.course_lessons || [])
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map((l) => {
        const out = { id: l.id, title: l.title, is_preview: !!l.is_preview };
        if (l.is_preview && /^https?:\/\//i.test(l.video_url || '')) out.video_url = l.video_url;
        return out;
      });
    // Public course payload never includes purchase IDs or hidden reviews.
    let reviews = [];
    try {
      const result = await supabaseAdmin.from('reviews')
        .select('id, rating, comment, created_at, profiles!reviews_reviewer_id_fkey(name, profile_image)')
        .eq('course_id', data.id).eq('direction', 'guest_to_host').neq('status', 'hidden')
        .order('created_at', { ascending: false }).limit(30);
      if (result.error && !isMissingCol(result.error)) throw result.error;
      reviews = result.data || [];
    } catch (err) {
      // Review availability must not block course access.
      console.warn('Course reviews unavailable', err.code || err.name);
    }
    const noReviews = await reviewsOff({ id: host.id });
    if (noReviews) reviews = [];
    res.json({
      ...data, reviews, ...(noReviews && { reviews_off: true }), delivery_mode: data.delivery_mode === 'online' ? 'online' : 'watch', course_lessons: lessons, lesson_count: lessons.length,
      // The checkout's "Powered by Meeticulous" pill, as on the host page: Pro hides it.
      ...(data.profiles && { profiles: { ...data.profiles, show_branding: planService.showsBranding(host) } }),
      compare_price: sanitizeCompare(data.compare_price, price),
      platform_fee: 0, platform_fee_gst: 0, gst_rate: cfg.gstRate,
      total: round2(price),
      ...(closed && { page_closed: true, closed_code: closed }),
    });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/courses/host/:username ───────────────────────────
// Public list for the profile's Courses tab: published courses in the host's own
// order, with a lesson COUNT only (no titles, never video_url). Mirrors the
// products list (GET /products/host/:username). No duration: lessons carry no
// length today, so the card shows only what we track.
const getHostCoursesPublic = async (req, res) => {
  try {
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id').eq('username', req.params.username).maybeSingle();
    if (!host) return res.status(404).json({ message: 'Host not found' });
    const list = (cols) => supabaseAdmin.from('courses')
      .select(`${cols}id, title, description, price, thumbnail_url, slug, purchase_count, created_at, updated_at, course_lessons(id, title, sort_order)`)
      .eq('host_id', host.id).eq('is_active', true);
    let { data, error } = await list('compare_price, ');
    if (isMissingCompare(error)) ({ data, error } = await list('')); // v3.248 not applied yet
    if (error && isMissingTable(error)) return res.json([]);
    if (error) return safeError(res, error);
    // Lesson TITLES are public (the course page lists them); never video_url.
    const rows = (data || []).map(({ course_lessons: l, ...c }) => ({
      ...c,
      compare_price: sanitizeCompare(c.compare_price, c.price),
      lesson_count: (l || []).length,
      lessons: [...(l || [])].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((x) => x.title).filter(Boolean),
    }));
    res.json(await applyHostOrder('courses', host.id, rows));
  } catch (error) { safeError(res, error); }
};

// Has this logged-in user paid for this course? (host always owns their course.)
const hasAccess = async (userId, courseId) => {
  const { data: course } = await supabaseAdmin
    .from('courses').select('host_id').eq('id', courseId).maybeSingle();
  if (!course) return { ok: false, notFound: true };
  if (course.host_id === userId) return { ok: true, isHost: true, googleEmail: null };
  const findPurchase = (cols) => supabaseAdmin
    .from('course_purchases').select(cols)
    .eq('course_id', courseId).eq('buyer_id', userId).eq('payment_status', 'paid')
    .limit(1).maybeSingle();
  let { data: purchase, error } = await findPurchase('id, buyer_google_email');
  if (isMissingCol(error)) ({ data: purchase, error } = await findPurchase('id'));
  if (error) throw error; // a DB error must not read as "not purchased" (false 403)
  return { ok: !!purchase, googleEmail: purchase?.buyer_google_email || null };
};

// ── GET /api/courses/:id/content ──────────────────────────────
// The paywalled payload: full lessons WITH video_url. Only the host or a paid
// buyer passes; everyone else gets 403.
const getCourseContent = async (req, res) => {
  try {
    const access = await hasAccess(req.user.id, req.params.id);
    if (access.notFound) return res.status(404).json({ message: 'Course not found' });
    if (!access.ok) return res.status(403).json({ message: 'Purchase this course to watch it.', purchase_required: true });

    const load = (cols) => supabaseAdmin.from('courses').select(cols).eq('id', req.params.id).single();
    let { data: course, error } = await load('id, title, description, thumbnail_url, delivery_mode, access_url, course_lessons(id, title, video_url, sort_order)');
    if (isMissingCol(error)) ({ data: course, error } = await load('id, title, description, thumbnail_url, course_lessons(id, title, video_url, sort_order)'));
    if (error) return safeError(res, error);
    course.course_lessons = (course.course_lessons || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    res.json({
      ...course,
      delivery_mode: course.delivery_mode === 'online' ? 'online' : 'watch',
      access_url: course.access_url || null,
      google_email: access.googleEmail || null,
    });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/courses/purchased ────────────────────────────────
// A buyer's "my courses": the courses this user has paid for. access_url is safe here:
// every row is filtered to this buyer's own paid purchase.
const getPurchasedCourses = async (req, res) => {
  try {
    const load = (purchaseCols, courseCols) => supabaseAdmin.from('course_purchases')
      .select(`id, course_id, created_at${purchaseCols}, courses(id, title, thumbnail_url, slug${courseCols}, profiles!courses_host_id_fkey(name, username))`)
      .eq('buyer_id', req.user.id).eq('payment_status', 'paid')
      .order('created_at', { ascending: false });
    let { data, error } = await load(', buyer_google_email, reviews(id,rating,comment,reviewer_id)', ', delivery_mode, access_url');
    if (error?.code === 'PGRST200') {
      ({ data, error } = await load(', buyer_google_email', ', delivery_mode, access_url'));
    }
    if (isMissingCol(error)) ({ data, error } = await load('', '')); // v3.247 not applied
    if (error) {
      if (isMissingTable(error)) return res.json([]);
      return safeError(res, error);
    }
    const off = await reviewsOffHosts();
    res.json((data || []).filter((r) => r.courses).map((r) => ({
      ...r.courses,
      purchase_id: r.id,
      reviews_available: r.reviews !== undefined,
      host_reviews_off: off.usernames.has(String(r.courses.profiles?.username || '').toLowerCase()),
      review: [r.reviews].flat().find(review => review?.reviewer_id === req.user.id) || null,
      delivery_mode: r.courses.delivery_mode === 'online' ? 'online' : 'watch',
      access_url: r.courses.access_url || null,
      google_email: r.buyer_google_email || null,
      purchased_at: r.created_at,
    })));
  } catch (error) { safeError(res, error); }
};

// ── POST /api/courses/create-order ────────────────────────────
// Razorpay one-time order. buyer identity = session (protect). Price snapshot
// snapshot baked into order notes; verify trusts the order, not the body.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Course row for checkout; delivery_mode missing (v3.247 not applied) = 'watch'.
const loadCheckoutCourse = async (id) => {
  const load = (cols) => supabaseAdmin.from('courses').select(cols).eq('id', id).single();
  let { data, error } = await load('id, title, price, host_id, is_active, delivery_mode');
  if (isMissingCol(error)) ({ data } = await load('id, title, price, host_id, is_active'));
  return data ? { ...data, delivery_mode: data.delivery_mode || 'watch' } : null;
};

// Buyer details from the body + session. Online courses need the Google email the
// host shares the folder with. Returns { error } (400 message) or { buyer }.
const readBuyer = (body, user, course) => {
  const billing = require('../services/stateService').normalizeBilling({ state: body.buyer_state, gstin: body.buyer_gstin }, { requireState: false });
  if (!billing.ok) return { error: billing.error };
  const phone = String(body.buyer_phone || '').trim();
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return { error: 'Enter a valid mobile number.' };
  const google = String(body.google_email || '').trim().toLowerCase().slice(0, 200);
  if (course.delivery_mode === 'online' && !EMAIL_RE.test(google)) {
    return { error: 'Enter the Google email we should share the course folder with.' };
  }
  const email = String(body.buyer_email || '').trim().toLowerCase().slice(0, 200);
  return { buyer: {
    buyer_name: String(body.buyer_name || '').trim().slice(0, 100),
    buyer_email: EMAIL_RE.test(email) ? email : '',
    buyer_phone: phone ? '+91' + phone : (user.phone ? String(user.phone) : ''),
    buyer_state: billing.billing?.state,
    buyer_gstin: billing.billing?.gstin,
    buyer_google_email: EMAIL_RE.test(google) ? google : '',
  } };
};

const alreadyOwns = async (courseId, userId) => {
  const { data } = await supabaseAdmin.from('course_purchases')
    .select('id').eq('course_id', courseId).eq('buyer_id', userId).eq('payment_status', 'paid').limit(1).maybeSingle();
  return !!data;
};

const createCourseOrder = async (req, res) => {
  try {
    const { course_id } = req.body;
    const course = await loadCheckoutCourse(course_id);
    if (!course || !course.is_active) return res.status(404).json({ message: 'Course not found' });
    if (Number(course.price) === 0) return res.status(400).json({ message: 'This course is free' });
    if (course.host_id === req.user.id) return res.status(400).json({ message: 'You already own this course' });
    const { error: buyerErr, buyer } = readBuyer(req.body, req.user, course);
    if (buyerErr) return res.status(400).json({ message: buyerErr });

    // Already bought? Don't let them pay twice.
    if (await alreadyOwns(course_id, req.user.id)) return res.status(400).json({ message: 'You already own this course', already_owned: true });

    if (await refuseClosedSale(res, course.host_id)) return;

    // Promo code: discount recomputed from the DB price; any client amount is ignored.
    const { error: couponErr, coupon, discount = 0 } = await resolveCoupon(course, req.body.coupon_code);
    if (couponErr) return res.status(400).json({ message: couponErr });

    // No platform fee on courses (pricing v2 §2.1 Change A) — the buyer pays
    // exactly the listed price (less any promo). fee/GST stay in notes + response
    // as 0 so the verify path and materializeCoursePurchase read an unchanged shape.
    const cfg = await platformConfig.getConfig();
    const price = Number(course.price);
    const payable = round2(price - discount);
    // A 100% code: no Razorpay order — the client calls enroll-free with the code.
    if (payable <= 0) return res.status(400).json({ message: 'This code makes the course free.', free_with_code: true });
    // Razorpay's minimum order is ₹1; below that it would 500.
    if (payable < 1) return res.status(400).json({ message: 'This code leaves less than ₹1 to pay' });
    // Money moves: paid goods need the host's approved KYC (PAN) + GSTIN if registered (founder 2026-12-11).
    if (!(await payoutEligibility.sellerReadiness(course.host_id)).ready) {
      return res.status(403).json({ message: payoutEligibility.NOT_ACCEPTING_PAYMENTS, code: 'seller_not_ready' });
    }
    const fee = 0;
    const gstOnFee = 0;
    const totalPaise = Math.round(payable * 100);
    // Pricing v2 §2: commission at the host's `courses` rate, fixed at checkout.
    const commissionPct = await planService.hostRate(course.host_id, 'courses');

    const razorpay = await razorpayConfig.getClient();
    const order = await razorpay.orders.create({
      amount: totalPaise, currency: 'INR',
      receipt: `crs_${String(course_id).slice(0, 20)}`,
      notes: {
        course_id, kind: 'course', buyer_id: req.user.id,
        course_price: price, platform_fee: fee, gst_rate: cfg.gstRate,
        // Keep within 15 order notes. Verification defaults omitted fee GST to zero.
        ...(buyer.buyer_gstin && !gstOnFee ? { buyer_gstin: buyer.buyer_gstin } : { platform_fee_gst: gstOnFee }),
        commission_pct: commissionPct,
        // Empty values omitted (Razorpay notes: max 15 keys; 15 with all set).
        ...Object.fromEntries(Object.entries({
          google_email: buyer.buyer_google_email, buyer_name: buyer.buyer_name,
          buyer_email: buyer.buyer_email, buyer_phone: buyer.buyer_phone, buyer_state: buyer.buyer_state,
        }).filter(([, v]) => v)),
        ...(coupon && { coupon_id: coupon.id, discount_amount: discount }),
      },
    });
    res.json({
      razorpay_order_id: order.id, amount: order.amount, currency: order.currency,
      key: await razorpayConfig.getKeyId(),
      course_price: price, platform_fee: fee, platform_fee_gst: gstOnFee, gst_rate: cfg.gstRate,
      discount, total: round2(payable + fee + gstOnFee),
    });
  } catch (error) { safeError(res, error); }
};

// Materialize a paid course purchase from a verified order. Idempotent on
// razorpay_order_id (unique) so verify + webhook can both run. Returns the row.
const materializeCoursePurchase = async ({ course, notes, orderId, paymentId, req }) => {
  const { data: existing } = await supabaseAdmin.from('course_purchases')
    .select('id').eq('razorpay_order_id', orderId).limit(1).maybeSingle();
  if (existing) return { reused: true, purchase: existing };

  // Amount actually paid = list price less the promo (v3.248). Commission is on
  // this, as on bookings: the host eats their own promo.
  const discount = Number(notes.discount_amount) || 0;
  const price = round2((Number(notes.course_price) || 0) - discount);
  const row = {
    course_id: course.id, host_id: course.host_id,
    buyer_id: notes.buyer_id || null,
    amount_paid: price, platform_fee: Number(notes.platform_fee) || 0,
    payment_status: 'paid',
    razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    buyer_name: notes.buyer_name || null, buyer_email: notes.buyer_email || null,
    buyer_phone: notes.buyer_phone || null,
  };
  // Pricing v2 §2: commission at the rate fixed at checkout (order notes; absent
  // on pre-v2 orders → 0, their terms). GST-inclusive, backed out as on bookings.
  const commissionPct = Number(notes.commission_pct) || 0;
  const commission = calculateCommission(price, commissionPct);

  // Actual Razorpay fee + its GST, recorded as on products (platform-borne since the
  // all-in model, founder 2026-12-11 — it no longer comes off the host). Razorpay's
  // `fee` (paise) INCLUDES `tax`. Best-effort: a failed fetch records 0 and never
  // blocks the access grant.
  let feeTotal = 0, tax = 0;
  if (paymentId) {
    try {
      const rzp = await razorpayConfig.getClient();
      const payment = await rzp.payments.fetch(paymentId);
      if (payment && payment.fee != null) feeTotal = Number(payment.fee) / 100;
      if (payment && payment.tax != null) tax = Number(payment.tax) / 100;
    } catch (feeErr) {
      console.error('Course fee fetch failed (recorded 0):', feeErr.message);
    }
  }
  tax = Math.min(tax, feeTotal);
  const feeExclTax = Math.max(0, round2(feeTotal - tax));
  const gateway = round2(feeExclTax + tax);

  // v3.246 payout snapshot (schema-fallback safe). All-in (founder 2026-12-11):
  // the host gets exactly price − commission; gateway and withholding are ours.
  const payoutRow = {
    ...row,
    vendor_amount: round2(Math.max(0, price - commission)),
    razorpay_fee_actual: feeExclTax,
    razorpay_tax_actual: round2(tax),
    commission_percentage: commissionPct,
    commission_applied: commission,
    commission_gst: calculateCommissionGst(commission, { gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined }),
    commission_taxable: calculateCommissionTaxable(commission, { gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined }),
  };
  // CA SIGN-OFF: statutory withholding on a course sale — 194-O TDS and §52 GST TCS
  // from the SAME engine bookings and memberships use (marketplace model). All-in:
  // recorded and deposited as before, but borne by Meeticulous, not the host.
  const { tdsRate, tcsRate } = await courseWithholdingRates(course.host_id);
  const pricing = computeBreakdown({
    servicePrice: price, commissionPercentage: commissionPct, platformFee: 0,
    gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined,
    razorpayFee: gateway, tdsRate, tcsRate, allIn: true,
  });
  const fullRow = {
    ...payoutRow,
    vendor_amount: pricing.vendorPayout,
    tds_amount: pricing.tds, tcs_amount: pricing.tcs,
    tds_rate: tdsRate, tcs_rate: tcsRate,
  };
  // Newest-schema first; each missing-column error drops one column group and the
  // access grant never waits on bookkeeping:
  //   v3.248 coupon cols → v3.250 withholding → v3.247 google email → v3.231/v3.246 payout
  //   (each step drops one more group; real schemas only ever miss a newer suffix).
  const google = { buyer_google_email: notes.google_email || null };
  const attempts = [
    ...(notes.coupon_id ? [{ ...fullRow, ...google, coupon_id: notes.coupon_id, discount_amount: discount }] : []),
    { ...fullRow, ...google },
    // v3.250 not applied: withhold nothing we could not record. The row and its
    // ledger entry then carry no TDS/TCS (vendor_amount is price − commission either way).
    { ...payoutRow, ...google },
    payoutRow, // v3.247 missing
    { ...row, ...google }, // v3.231 / v3.246 missing
    row,
  ];
  // Try the state column first, retaining all other purchase fields on older schemas.
  if (notes.buyer_state) attempts.unshift({ ...attempts[0], buyer_state: notes.buyer_state });
  if (notes.buyer_gstin) attempts.unshift({ ...attempts[0], buyer_gstin: notes.buyer_gstin });
  let purchase; let error;
  for (const [i, attempt] of attempts.entries()) {
    if (attempt.tds_amount === undefined && i > 0 && attempts[i - 1].tds_amount !== undefined) {
      securityLog('course_withholding_schema_fallback', { course_id: course.id, order_id: orderId });
    }
    ({ data: purchase, error } = await supabaseAdmin.from('course_purchases').insert(attempt).select().single());
    if (!isMissingCol(error)) break;
  }
  if (error) {
    if (error.code === '23505') { // lost the verify-vs-webhook race; the unique index picked a winner
      const { data: winner } = await supabaseAdmin.from('course_purchases')
        .select('id').eq('razorpay_order_id', orderId).limit(1).maybeSingle();
      if (winner) return { reused: true, purchase: winner };
    }
    throw error;
  }
  await supabaseAdmin.rpc('increment_course_purchase_count', { row_id: course.id });
  if (notes.coupon_id) { // first materialize only
    // ponytail: the buyer already paid the discounted amount, so access is granted even
    // when the claim finds the code used up mid-checkout — the code can overshoot its
    // max_redemptions by the checkouts in flight. Closing it means claiming at
    // create-order and releasing on abandoned orders.
    try {
      if (!(await claimCoupon(notes.coupon_id))) console.warn(`Course coupon ${notes.coupon_id} over its limit on paid order ${orderId}`);
    } catch (e) { console.warn('Course coupon claim failed:', e.message); }
  }
  await payCourseSale(purchase, paymentId);
  // Commission tax invoice to the host (BAS-COM), from the snapshot this sale was
  // charged at (payoutRow — the row may predate those columns). Best-effort: never
  // blocks access; skips itself when there is no commission.
  try {
    await require('../services/commissionInvoice').generateCommissionInvoice({
      id: purchase.id, host_id: course.host_id, razorpay_payment_id: paymentId,
      paid_at: purchase.created_at, commission_taxable: payoutRow.commission_taxable, commission_gst: payoutRow.commission_gst,
    }, 'commission_course');
  } catch (e) { securityLog('course_commission_invoice_failed', { purchase_id: purchase.id, reason: e.message }); }
  runInBackground('course:enrolled-email', () => sendCourseEnrolled({
    courseId: course.id, email: notes.buyer_email, phone: notes.buyer_phone, name: notes.buyer_name, buyerId: notes.buyer_id,
    amountInr: courseOrderTotals(notes).expectedPaise / 100, // what the buyer was charged
  }));
  // Reached once per sale: a repeat returned { reused: true } above. The webhook has no
  // req, so a sale it wins is ours only (the order notes have no room left for consent).
  trackSale({
    userId: notes.buyer_id, event: 'course_purchased', props: { course_id: course.id, host_id: course.host_id },
    amount: courseOrderTotals(notes).expectedPaise / 100, paymentId, req,
  });
  return { reused: false, purchase };
};

// The host's 194-O TDS / §52 TCS rates for a course sale, resolved exactly as a
// booking resolves them (bookingController): PAN on the KYC row, GSTIN in
// billing_details, entity type, tds_tcs_v2 flag, rates from platform_settings.
// fyGrossToDate stays null like bookings, so the engine fails SAFE (withholds).
// CA SIGN-OFF: decides the rate applied to a course sale.
const courseWithholdingRates = async (hostId) => {
  let host = null, panRow = null, enabled = true, cfg = {};
  try {
    [{ data: host }, { data: panRow }, enabled, cfg] = await Promise.all([
      supabaseAdmin.from('profiles').select('host_entity_type, billing_details').eq('id', hostId).maybeSingle(),
      supabaseAdmin.from('kyc_submissions').select('user_id').eq('user_id', hostId).not('pan_number', 'is', null).maybeSingle(),
      featureFlags.isFeatureEnabled('tds_tcs_v2'),
      platformConfig.getConfig(),
    ]);
  } catch (e) {
    // The buyer has paid: the access grant must not fail on this lookup. Fail SAFE
    // like membershipCharges — no PAN evidence → withhold at the no-PAN rate.
    securityLog('course_withholding_lookup_failed', { host_id: hostId, reason: e.message });
  }
  return resolveWithholding({
    enabled,
    entityType: host?.host_entity_type,
    hasPan: !!panRow,
    hasGstin: !!host?.billing_details?.gstin,
    fyGrossToDate: null,
    config: cfg || {},
  });
};

// A new paid course on the books and the payout rail. COURSE_PAYMENT credits the
// host's Vendor Payables (postSafe: never throws, the ledger reconciler heals a
// miss); then a held Route transfer of vendor_amount, fire-and-forget and gated by
// route_sale_payouts inside the service. A row without vendor_amount (pre-v3.246
// schema) is not owed, and demo money is never booked or moved.
const payCourseSale = async (purchase, paymentId) => {
  if (!purchase?.id || purchase.vendor_amount == null || isDemoPayment(paymentId)) return;
  await postSafe({
    sourceType: 'COURSE_PAYMENT',
    sourceId: purchase.id,
    journalDate: (purchase.created_at || '').slice(0, 10) || null,
    template: coursePaymentEntry({ ...purchase, purchase_id: purchase.id }),
  });
  Promise.resolve()
    .then(() => require('../services/routeAutoPayoutService').createHeldTransferForSale('course', purchase, {
      paymentId, vendorAmount: Number(purchase.vendor_amount),
    }))
    .catch((e) => securityLog('course_route_transfer_error', { purchase_id: purchase.id, reason: e.message }));
};

// What a course order must total, from the notes we wrote at order creation:
// discounted price (v3.248) plus any platform fee. Shared by verify and webhook.
const courseOrderTotals = (notes) => {
  const paid = round2(Number(notes.course_price) - (Number(notes.discount_amount) || 0));
  return {
    paid,
    expectedPaise: Math.round((paid + Number(notes.platform_fee) + Number(notes.platform_fee_gst || 0)) * 100),
  };
};

// Webhook half of verifyCoursePayment, for a buyer whose browser died after paying.
// `order` is fetched from Razorpay, so its notes are ours; payment.notes can be set
// from the browser and are never read here. Returns { problem } when the capture must
// not grant access and a retry cannot help; throws when a retry can.
const captureCourseOrder = async ({ order, payment }) => {
  const notes = order?.notes || {};
  if (notes.kind !== 'course' || !notes.course_id) return { problem: 'The Razorpay order is not for a course' };
  const { expectedPaise } = courseOrderTotals(notes);
  if (Number(order.amount) !== expectedPaise || Number(payment.amount) !== expectedPaise) {
    return { problem: `Amount mismatch: expected ${expectedPaise} paise, order ${order.amount}, payment ${payment.amount}` };
  }
  const { data: course, error } = await supabaseAdmin
    .from('courses').select('id, host_id, title').eq('id', notes.course_id).maybeSingle();
  if (error) throw new Error(`Course lookup failed: ${error.message}`);
  if (!course) return { problem: `Course ${notes.course_id} no longer exists` };
  return materializeCoursePurchase({ course, notes, orderId: order.id, paymentId: payment.id });
};

// ── POST /api/courses/verify ──────────────────────────────────
const verifyCoursePayment = async (req, res) => {
  try {
    const { course_id, razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
    const keySecret = await razorpayConfig.getKeySecret();
    if (!verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, keySecret)) {
      securityLog('COURSE_PAYMENT_SIGNATURE_INVALID', { course_id, ip: req.ip });
      return res.status(400).json({ message: 'Payment verification failed.' });
    }
    const { data: course } = await supabaseAdmin
      .from('courses').select('id, price, host_id, title').eq('id', course_id).single();
    if (!course) return res.status(404).json({ message: 'Course not found' });

    // The signature proves the order/payment pair is genuine, not WHAT it bought.
    // Fetch the order, assert it was for THIS course at the charged amount, and
    // read the buyer + price from the order notes (set at order creation).
    let rzpOrder;
    try {
      const razorpay = await razorpayConfig.getClient();
      rzpOrder = await razorpay.orders.fetch(razorpay_order_id);
    } catch (_) { return res.status(400).json({ message: 'Order not found.' }); }

    const notes = rzpOrder?.notes || {};
    const { paid, expectedPaise } = courseOrderTotals(notes);
    if (String(notes.course_id) !== String(course_id) || Number(rzpOrder?.amount) !== expectedPaise) {
      securityLog('COURSE_PAYMENT_MISMATCH', { course_id, order_id: razorpay_order_id, ip: req.ip });
      return res.status(400).json({ message: 'Payment does not match this course.' });
    }

    const issued = await materializeCoursePurchase({
      course, notes, orderId: razorpay_order_id, paymentId: razorpay_payment_id, req,
    });
    // Keep billing addresses out of payment gateway notes. The webhook may
    // already have granted access, so attach the address to the verified order.
    const address = typeof req.body.buyer_address === 'string' ? req.body.buyer_address.trim().slice(0, 255) : '';
    if (address && notes.buyer_gstin && notes.buyer_id === req.user?.id) {
      try {
        const { error } = await supabaseAdmin.from('course_purchases').update({ buyer_address: address })
          .eq('razorpay_order_id', razorpay_order_id).eq('buyer_id', req.user.id).eq('course_id', course_id);
        if (error) securityLog('course_billing_address_save_failed', { course_id });
      } catch {
        securityLog('course_billing_address_save_failed', { course_id });
      }
    }
    if (!issued.reused) auditLog('COURSE_PURCHASED', notes.buyer_id || null, { course_id, amount: paid, coupon_id: notes.coupon_id || null });
    res.json({ message: 'Payment verified', course_id });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/courses/enroll-free ─────────────────────────────
// Free course: no Razorpay order, just a 0-amount paid purchase row.
const enrollFreeCourse = async (req, res) => {
  try {
    const { course_id } = req.body;
    const course = await loadCheckoutCourse(course_id);
    if (!course || !course.is_active) return res.status(404).json({ message: 'Course not found' });
    const price = Number(course.price) || 0;
    // A priced course is enrollable here only with a code that brings it to exactly 0.
    if (price !== 0 && !req.body.coupon_code) return res.status(400).json({ message: 'This course is not free' });
    if (course.host_id === req.user.id) return res.status(400).json({ message: 'You already own this course' });
    const { error: buyerErr, buyer } = readBuyer(req.body, req.user, course);
    if (buyerErr) return res.status(400).json({ message: buyerErr });
    if (await alreadyOwns(course_id, req.user.id)) return res.json({ course_id, already_owned: true });
    if (await refuseClosedSale(res, course.host_id)) return;

    let coupon = null;
    if (price !== 0) {
      const r = await resolveCoupon(course, req.body.coupon_code);
      if (r.error) return res.status(400).json({ message: r.error });
      if (round2(price - r.discount) !== 0) return res.status(400).json({ message: 'This course is not free' });
      coupon = r.coupon;
      // Claim BEFORE the insert: a 100% code is only as good as its remaining uses.
      if (!(await claimCoupon(coupon.id))) return res.status(400).json({ message: 'This code has been fully used' });
    }

    const row = {
      course_id, host_id: course.host_id, buyer_id: req.user.id,
      buyer_name: buyer.buyer_name || null, buyer_email: buyer.buyer_email || null,
      buyer_phone: buyer.buyer_phone || null,
      amount_paid: 0, platform_fee: 0, payment_status: 'paid',
    };
    const withGoogle = { ...row, buyer_google_email: buyer.buyer_google_email || null };
    // Newest schema first; each missing-column error drops a group (v3.248 coupon, then v3.247 google email).
    const attempts = coupon
      ? [{ ...withGoogle, coupon_id: coupon.id, discount_amount: price }, withGoogle, row]
      : [withGoogle, row];
    if (buyer.buyer_state) attempts.unshift({ ...attempts[0], buyer_state: buyer.buyer_state });
    let error;
    for (const attempt of attempts) {
      ({ error } = await supabaseAdmin.from('course_purchases').insert(attempt));
      if (!isMissingCol(error)) break;
    }
    if (error?.code === '23505') return res.json({ course_id, already_owned: true }); // lost a double-click race
    if (error) {
      // ponytail: best-effort give-back; if this also fails the code loses one use.
      if (coupon) await supabaseAdmin.rpc('release_coupon_redemption', { c_id: coupon.id }).then(() => {}, () => {});
      throw error;
    }
    await supabaseAdmin.rpc('increment_course_purchase_count', { row_id: course_id });
    runInBackground('course:enrolled-email', () => sendCourseEnrolled({
      courseId: course_id, email: row.buyer_email, phone: row.buyer_phone, name: row.buyer_name, buyerId: req.user.id,
    }));
    auditLog('COURSE_ENROLLED_FREE', req.user.id, { course_id, coupon_id: coupon?.id || null });
    res.json({ course_id });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/courses/coupon/validate ─────────────────────────
// Public, throttled preview of a promo code: { course_id, code } →
// { ok, discount, total, code } or 400 { message }. create-order recomputes it.
const validateCourseCoupon = async (req, res) => {
  try {
    const { course_id, code } = req.body || {};
    if (!(await featureFlags.isFeatureEnabled('coupons'))) return res.status(400).json({ message: COUPONS_OFF });
    const course = await loadCheckoutCourse(course_id);
    if (!course || !course.is_active) return res.status(404).json({ message: 'Course not found' });
    if (await refuseClosedSale(res, course.host_id)) return;
    const r = await resolveCoupon(course, code);
    if (r.error || !r.coupon) return res.status(400).json({ message: r.error || 'Enter a coupon code.' });
    res.json({ ok: true, discount: r.discount, total: round2(Number(course.price) - r.discount), code: r.coupon.code });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/courses/:id/buyers ───────────────────────────────
// Host-only: who bought (and which Google email to share the folder with).
const getCourseBuyers = async (req, res) => {
  try {
    const { data: course } = await supabaseAdmin.from('courses')
      .select('id').eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
    if (!course) return res.status(404).json({ message: 'Course not found' });
    const load = (cols) => supabaseAdmin.from('course_purchases').select(cols)
      .eq('course_id', course.id).eq('payment_status', 'paid').order('created_at', { ascending: false });
    const base = 'buyer_name, buyer_email, buyer_phone, created_at';
    let { data, error } = await load(`${base}, buyer_google_email`);
    if (isMissingCol(error)) ({ data, error } = await load(base));
    if (error) throw error;
    res.json(data || []);
  } catch (error) { safeError(res, error); }
};

module.exports = {
  enrollFreeCourse, getCourseBuyers, validateCourseCoupon,
  createCourse, getMyCourses, updateCourse, deleteCourse,
  getCoursePublic, getHostCoursesPublic, getCourseContent, getPurchasedCourses,
  createCourseOrder, verifyCoursePayment, materializeCoursePurchase, captureCourseOrder,
};
