// Video Courses — Pro-gated billable product line (v3.214).
// A course = title/description/price + ordered video lessons, bought once, then
// watchable in-app by the buyer. Mirrors the digital-products Razorpay one-time
// order+verify rail; access is an in-app grant (course_purchases row), not an
// emailed download token. Purchase requires login (buyer_id = session) — a
// course is watched in-app, so there is no anonymous/OTP buy path (deferred).
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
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
const { sortHostOrder, applyHostOrder } = require('../services/catalogOrder');
const { withGuestPrices } = require('../services/guestPrice');
const { auditLog, securityLog } = require('../utils/logger');
const { resolveCatalogItem } = require('../services/catalogSlug');

// ponytail: schema-fallback — if the v3.214 tables aren't applied yet, Supabase
// returns a "relation does not exist" error. Treat that as "no courses" for
// reads and a soft 503 for writes, so a missing migration never 500s.
const MISSING_TABLE_RE = /relation .* does not exist|Could not find the table|schema cache/i;
const isMissingTable = (err) => err && MISSING_TABLE_RE.test(err.message || '');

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
// without a title+video_url. No-op on an undefined lessons payload.
const replaceLessons = async (courseId, lessons) => {
  if (!Array.isArray(lessons)) return;
  await supabaseAdmin.from('course_lessons').delete().eq('course_id', courseId);
  const rows = lessons
    .filter((l) => l && l.title && l.video_url)
    .map((l, i) => ({
      course_id: courseId,
      title: String(l.title).slice(0, 300),
      video_url: String(l.video_url).slice(0, 2000),
      sort_order: i,
    }));
  if (rows.length) await supabaseAdmin.from('course_lessons').insert(rows);
};

// ── POST /api/courses ─────────────────────────────────────────
const createCourse = async (req, res) => {
  try {
    // Pricing v2 §4 item 1: courses are open on every plan — they earn the
    // `courses` commission rate instead of being Pro-gated.
    const { title, description, price, thumbnail_url, is_active, lessons } = req.body;
    if (!title || price == null) return res.status(400).json({ message: 'title and price are required' });

    const slug = await uniqueHostSlug(req.user.id, title);
    const { data: course, error } = await supabaseAdmin.from('courses').insert({
      host_id: req.user.id, title, description, price: Number(price) || 0,
      thumbnail_url, slug, is_active: !!is_active,
    }).select().single();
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
    const { data, error } = await supabaseAdmin.from('courses')
      .select('*, course_lessons(id, title, video_url, sort_order)')
      .eq('host_id', req.user.id).order('created_at', { ascending: false });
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
    const updates = { updated_at: new Date().toISOString() };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (price !== undefined) updates.price = Number(price) || 0;
    if (thumbnail_url !== undefined) updates.thumbnail_url = thumbnail_url;
    if (is_active !== undefined) updates.is_active = !!is_active;

    const { data: course, error } = await supabaseAdmin.from('courses')
      .update(updates).eq('id', req.params.id).eq('host_id', req.user.id).select().single();
    if (error || !course) return res.status(404).json({ message: 'Course not found' });
    await replaceLessons(course.id, lessons);
    res.json(course);
  } catch (error) { safeError(res, error); }
};

// ── DELETE /api/courses/:id ───────────────────────────────────
const deleteCourse = async (req, res) => {
  try {
    const { error } = await supabaseAdmin.from('courses')
      .delete().eq('id', req.params.id).eq('host_id', req.user.id);
    if (error) return safeError(res, error);
    res.json({ message: 'Course deleted' });
  } catch (error) { safeError(res, error); }
};

const PUBLIC_COLS =
  'id, title, description, price, thumbnail_url, slug, purchase_count, host_id, created_at, updated_at, ' +
  'profiles!courses_host_id_fkey(name, username, profile_image, tagline, theme_color, is_verified, profession, social_links), ' +
  'course_lessons(id, title, sort_order)';

// ── GET /api/courses/p/:username/:slug ────────────────────────
// Public course page. Lesson TITLES only — never video_url (that's the paywall).
const getCoursePublic = async (req, res) => {
  try {
    const { username, slug } = req.params;
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id').eq('username', username).single();
    if (!host) return res.status(404).json({ message: 'Course not found' });

    // slug → id → legacy slug (v3.229); the payload's slug is the canonical one.
    const { data, error } = await resolveCatalogItem('courses', host.id, slug, PUBLIC_COLS);
    if (error && isMissingTable(error)) return res.status(404).json({ message: 'Course not found' });
    if (error) return safeError(res, error);
    if (!data) return res.status(404).json({ message: 'Course not found' });

    // No platform fee on digital goods (pricing v2 §2.1 Change A): the guest fee is a BOOKING fee, appointments only. The guest pays the listed price; fields stay in the payload at 0 so older clients render unchanged.
    const cfg = await platformConfig.getConfig();
    const price = Number(data.price) || 0;
    // Sort lesson titles; strip any accidental video_url leak (select omits it).
    const lessons = (data.course_lessons || [])
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map((l) => ({ id: l.id, title: l.title }));
    res.json({
      ...data, course_lessons: lessons, lesson_count: lessons.length,
      platform_fee: 0, platform_fee_gst: 0, gst_rate: cfg.gstRate,
      total: round2(price),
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
    const { data, error } = await supabaseAdmin.from('courses')
      .select('id, title, description, price, thumbnail_url, slug, purchase_count, created_at, updated_at, course_lessons(id, title, sort_order)')
      .eq('host_id', host.id).eq('is_active', true);
    if (error && isMissingTable(error)) return res.json([]);
    if (error) return safeError(res, error);
    // Lesson TITLES are public (the course page lists them); never video_url.
    const rows = (data || []).map(({ course_lessons: l, ...c }) => ({
      ...c,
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
  if (course.host_id === userId) return { ok: true, isHost: true };
  const { data: purchase } = await supabaseAdmin
    .from('course_purchases').select('id')
    .eq('course_id', courseId).eq('buyer_id', userId).eq('payment_status', 'paid')
    .limit(1).maybeSingle();
  return { ok: !!purchase };
};

// ── GET /api/courses/:id/content ──────────────────────────────
// The paywalled payload: full lessons WITH video_url. Only the host or a paid
// buyer passes; everyone else gets 403.
const getCourseContent = async (req, res) => {
  try {
    const access = await hasAccess(req.user.id, req.params.id);
    if (access.notFound) return res.status(404).json({ message: 'Course not found' });
    if (!access.ok) return res.status(403).json({ message: 'Purchase this course to watch it.', purchase_required: true });

    const { data: course, error } = await supabaseAdmin.from('courses')
      .select('id, title, description, thumbnail_url, course_lessons(id, title, video_url, sort_order)')
      .eq('id', req.params.id).single();
    if (error) return safeError(res, error);
    course.course_lessons = (course.course_lessons || []).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    res.json(course);
  } catch (error) { safeError(res, error); }
};

// ── GET /api/courses/purchased ────────────────────────────────
// A buyer's "my courses": the courses this user has paid for.
const getPurchasedCourses = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('course_purchases')
      .select('course_id, created_at, courses(id, title, thumbnail_url, slug, profiles!courses_host_id_fkey(name, username))')
      .eq('buyer_id', req.user.id).eq('payment_status', 'paid')
      .order('created_at', { ascending: false });
    if (error) {
      if (isMissingTable(error)) return res.json([]);
      return safeError(res, error);
    }
    res.json((data || []).filter((r) => r.courses).map((r) => ({ ...r.courses, purchased_at: r.created_at })));
  } catch (error) { safeError(res, error); }
};

// ── POST /api/courses/create-order ────────────────────────────
// Razorpay one-time order. buyer identity = session (protect). Price snapshot
// snapshot baked into order notes; verify trusts the order, not the body.
const createCourseOrder = async (req, res) => {
  try {
    const { course_id } = req.body;
    const { data: course } = await supabaseAdmin
      .from('courses').select('id, title, price, host_id, is_active').eq('id', course_id).single();
    if (!course || !course.is_active) return res.status(404).json({ message: 'Course not found' });
    if (Number(course.price) === 0) return res.status(400).json({ message: 'This course is free' });
    if (course.host_id === req.user.id) return res.status(400).json({ message: 'You already own this course' });

    // Already bought? Don't let them pay twice.
    const { data: existing } = await supabaseAdmin.from('course_purchases')
      .select('id').eq('course_id', course_id).eq('buyer_id', req.user.id).eq('payment_status', 'paid').limit(1).maybeSingle();
    if (existing) return res.status(400).json({ message: 'You already own this course', already_owned: true });

    // No platform fee on courses (pricing v2 §2.1 Change A) — the buyer pays
    // exactly the listed price. fee/GST stay in notes + response as 0 so the
    // verify path and materializeCoursePurchase read an unchanged shape.
    const cfg = await platformConfig.getConfig();
    const price = Number(course.price);
    const fee = 0;
    const gstOnFee = 0;
    const totalPaise = Math.round(price * 100);
    // Pricing v2 §2: commission at the host's `courses` rate, fixed at checkout.
    const commissionPct = await planService.hostRate(course.host_id, 'courses');

    const razorpay = await razorpayConfig.getClient();
    const order = await razorpay.orders.create({
      amount: totalPaise, currency: 'INR',
      receipt: `crs_${String(course_id).slice(0, 20)}`,
      notes: {
        course_id, kind: 'course', buyer_id: req.user.id,
        course_price: price, platform_fee: fee, platform_fee_gst: gstOnFee, gst_rate: cfg.gstRate,
        commission_pct: commissionPct,
      },
    });
    res.json({
      razorpay_order_id: order.id, amount: order.amount, currency: order.currency,
      key: await razorpayConfig.getKeyId(),
      course_price: price, platform_fee: fee, platform_fee_gst: gstOnFee, gst_rate: cfg.gstRate,
      total: round2(price + fee + gstOnFee),
    });
  } catch (error) { safeError(res, error); }
};

// Materialize a paid course purchase from a verified order. Idempotent on
// razorpay_order_id (unique) so verify + webhook can both run. Returns the row.
const materializeCoursePurchase = async ({ course, notes, orderId, paymentId }) => {
  const { data: existing } = await supabaseAdmin.from('course_purchases')
    .select('id').eq('razorpay_order_id', orderId).limit(1).maybeSingle();
  if (existing) return { reused: true, purchase: existing };

  const price = Number(notes.course_price) || 0;
  const row = {
    course_id: course.id, host_id: course.host_id,
    buyer_id: notes.buyer_id || null,
    amount_paid: price, platform_fee: Number(notes.platform_fee) || 0,
    payment_status: 'paid',
    razorpay_order_id: orderId, razorpay_payment_id: paymentId,
  };
  // Pricing v2 §2: commission at the rate fixed at checkout (order notes; absent
  // on pre-v2 orders → 0, their terms). GST-inclusive, backed out as on bookings.
  const commissionPct = Number(notes.commission_pct) || 0;
  const commission = calculateCommission(price, commissionPct);

  // Actual Razorpay fee + its GST, host-borne exactly as on products. Razorpay's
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

  // v3.246 payout snapshot (schema-fallback safe). vendor_amount here is gross of
  // withholding: it is only stored when the v3.250 withholding columns are missing.
  const payoutRow = {
    ...row,
    vendor_amount: round2(Math.max(0, price - commission - gateway)),
    razorpay_fee_actual: feeExclTax,
    razorpay_tax_actual: round2(tax),
    commission_percentage: commissionPct,
    commission_applied: commission,
    commission_gst: calculateCommissionGst(commission, { gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined }),
    commission_taxable: calculateCommissionTaxable(commission, { gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined }),
  };
  // CA SIGN-OFF: statutory withholding on a course sale — 194-O TDS and §52 GST TCS
  // from the SAME engine bookings and memberships use (marketplace model), and
  // vendor_amount net of both. computeBreakdown is the booking money model.
  const { tdsRate, tcsRate } = await courseWithholdingRates(course.host_id);
  const pricing = computeBreakdown({
    servicePrice: price, commissionPercentage: commissionPct, platformFee: 0,
    gstRate: notes.gst_rate != null ? Number(notes.gst_rate) : undefined,
    razorpayFee: gateway, tdsRate, tcsRate,
  });
  const fullRow = {
    ...payoutRow,
    vendor_amount: pricing.vendorPayout,
    tds_amount: pricing.tds, tcs_amount: pricing.tcs,
    tds_rate: tdsRate, tcs_rate: tcsRate,
  };
  const insert = (body) => supabaseAdmin.from('course_purchases').insert(body).select().single();
  const missingCol = (e) => e && /Could not find the|column.*does not exist/i.test(e.message || '');
  let { data: purchase, error } = await insert(fullRow);
  if (missingCol(error)) {
    // v3.250 not applied: withhold nothing we could not record. The row and its
    // ledger entry then carry no TDS/TCS and vendor_amount stays gross of it.
    securityLog('course_withholding_schema_fallback', { course_id: course.id, order_id: orderId });
    ({ data: purchase, error } = await insert(payoutRow));
  }
  if (missingCol(error)) {
    // v3.231 / v3.246 not applied yet — the access grant must never wait on bookkeeping.
    ({ data: purchase, error } = await insert(row));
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
  await payCourseSale(purchase, paymentId);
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
    const expectedPaise = Math.round(
      (Number(notes.course_price) + Number(notes.platform_fee) + Number(notes.platform_fee_gst || 0)) * 100,
    );
    if (String(notes.course_id) !== String(course_id) || Number(rzpOrder?.amount) !== expectedPaise) {
      securityLog('COURSE_PAYMENT_MISMATCH', { course_id, order_id: razorpay_order_id, ip: req.ip });
      return res.status(400).json({ message: 'Payment does not match this course.' });
    }

    const issued = await materializeCoursePurchase({
      course, notes, orderId: razorpay_order_id, paymentId: razorpay_payment_id,
    });
    if (!issued.reused) auditLog('COURSE_PURCHASED', notes.buyer_id || null, { course_id, amount: Number(notes.course_price) || 0 });
    res.json({ message: 'Payment verified', course_id });
  } catch (error) { safeError(res, error); }
};

module.exports = {
  createCourse, getMyCourses, updateCourse, deleteCourse,
  getCoursePublic, getHostCoursesPublic, getCourseContent, getPurchasedCourses,
  createCourseOrder, verifyCoursePayment, materializeCoursePurchase,
};
