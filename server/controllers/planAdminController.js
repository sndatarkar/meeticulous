/**
 * planAdminController.js — Super Admin subscription plan management.
 * Spec v1.1 rules enforced here:
 *   - min_active_plans: 2, max_active_plans: 3
 *   - create / edit / archive / clone / reorder all DB-driven, no deploys
 * All routes behind requireSuperAdmin.
 */
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { setPublicCache } = require('../utils/httpCache');
const planService = require('../services/planService');
const razorpaySubscriptions = require('../services/razorpaySubscriptions');
const { audit } = require('../services/auditService');
const planGiftService = require('../services/planGiftService');
const { checkPlanAssignment } = require('../services/planAssignGuard');

const RULES = { min_active_plans: 2, max_active_plans: 3 };

// Best-effort: provision Razorpay Plan objects for whichever cadences have a
// price. Failures (e.g. Razorpay unconfigured in dev) are logged, never fatal —
// the subscribe flow falls back to lazy creation. Pass the freshly-saved row.
const provisionRazorpayPlans = async (planRow) => {
  for (const cadence of ['monthly', 'annual']) {
    const priceKey = cadence === 'monthly' ? 'monthly_price' : 'annual_price';
    const idKey = razorpaySubscriptions.PLAN_ID_COLUMN[cadence];
    if (Number(planRow?.[priceKey]) > 0 && !planRow?.[idKey]) {
      try {
        await razorpaySubscriptions.ensureRazorpayPlan(planRow, cadence);
      } catch (e) {
        console.error(`Razorpay ${cadence} plan provisioning failed for ${planRow.slug} (non-fatal):`, e.message);
      }
    }
  }
};

const slugify = (text) =>
  String(text).toLowerCase().trim()
    .replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/--+/g, '-').slice(0, 50);

// Commission %: checkout reads commission_rates[surface] first and falls back to
// the commission_percentage scalar (planService.getRate). Every write goes through
// here so the two can't disagree: the scalar always equals the appointments rate.
const RATE_SURFACES = ['appointments', 'products', 'courses', 'memberships'];
const validRate = (v) => v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 100;

/** Pure. Request body + the row's current map and scalar → the columns to write, or { error }. */
const commissionPatch = (body, currentRates, currentPct = 0) => {
  const sent = body.commission_rates && typeof body.commission_rates === 'object' ? body.commission_rates : {};
  const picked = Object.fromEntries(RATE_SURFACES.filter((k) => k in sent).map((k) => [k, sent[k]]));
  if ('commission_percentage' in body && !('appointments' in picked)) {
    if (!validRate(body.commission_percentage)) return { error: 'Commission must be a number from 0 to 100' };
    if (!currentRates && !Object.keys(picked).length) return { commission_percentage: Number(body.commission_percentage) };
    picked.appointments = body.commission_percentage;
  }
  // Whether the appointments rate also covers the payment charge and the tax (v3.282).
  const allIn = 'appointments_all_in' in sent ? { appointments_all_in: sent.appointments_all_in } : {};
  if ('appointments_all_in' in allIn && typeof allIn.appointments_all_in !== 'boolean') return { error: 'appointments_all_in must be true or false' };
  if (!Object.keys(picked).length && !Object.keys(allIn).length) return {};
  if (!Object.values(picked).every(validRate)) return { error: 'Commission must be a number from 0 to 100' };
  const rates = { ...(currentRates || {}), ...Object.fromEntries(Object.entries(picked).map(([k, v]) => [k, Number(v)])), ...allIn };
  // Judged on the merged row, so lowering the rate to 0 while the switch is on is refused too.
  if (rates.appointments_all_in === true && !(Number(rates.appointments ?? currentPct) > 0)) {
    return { error: 'A 0% commission cannot cover the payment charge and tax. Set an appointments rate above 0, or turn that switch off.' };
  }
  return { commission_rates: rates, ...(rates.appointments != null ? { commission_percentage: rates.appointments } : {}) };
};

/** Turning appointments_all_in on needs bookings.all_in to store it. Error message, or null when fine. */
const allInBlocked = async (commission, currentRates) => {
  if (commission.commission_rates?.appointments_all_in !== true || currentRates?.appointments_all_in === true) return null;
  const { error } = await supabaseAdmin.from('bookings').select('all_in').limit(1);
  return error ? 'The database is not ready for this switch. Apply migration v3.281 (bookings.all_in) first. Nothing was saved.' : null;
};

const countActive = async (excludeId = null) => {
  let q = supabaseAdmin.from('subscription_plans').select('id', { count: 'exact', head: true }).eq('active', true);
  if (excludeId) q = q.neq('id', excludeId);
  const { count } = await q;
  return count || 0;
};

// ── GET /api/admin/plans ─────────────────────────────────────────
const listPlans = async (req, res) => {
  try {
    const { data: plans, error } = await supabaseAdmin
      .from('subscription_plans').select('*').order('sort_order');
    if (error) return safeError(res, error);

    // Subscriber counts per plan slug (legacy 'explorer' counts toward starter)
    const { data: profiles } = await supabaseAdmin
      .from('profiles').select('plan').eq('role', 'host');
    const counts = {};
    for (const p of profiles || []) {
      const slug = planService.normalizeSlug(p.plan);
      counts[slug] = (counts[slug] || 0) + 1;
    }
    res.json({
      rules: RULES,
      plans: (plans || []).map((p) => ({ ...p, subscriber_count: counts[p.slug] || 0 })),
    });
  } catch (err) {
    safeError(res, err);
  }
};

// ── POST /api/admin/plans ────────────────────────────────────────
const createPlan = async (req, res) => {
  try {
    const { name, annual_price, monthly_price, billing_cycle, limits, features, integrations, support_type, active } = req.body;
    if (!name) return res.status(400).json({ message: 'Plan name is required' });
    const commission = commissionPatch(req.body, null);
    if (commission.error) return res.status(400).json({ message: commission.error });
    const blocked = await allInBlocked(commission, null);
    if (blocked) return res.status(409).json({ message: blocked });

    if (active !== false) {
      const activeCount = await countActive();
      if (activeCount >= RULES.max_active_plans)
        return res.status(400).json({ message: `Maximum ${RULES.max_active_plans} active plans allowed. Archive a plan first or create this one as inactive.` });
    }

    const { data: maxSort } = await supabaseAdmin
      .from('subscription_plans').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();

    const { data, error } = await supabaseAdmin
      .from('subscription_plans')
      .insert({
        name: name.trim(),
        slug: slugify(name),
        annual_price: Number(annual_price) || 0,
        monthly_price: Number(monthly_price) || 0,
        billing_cycle: billing_cycle || 'yearly',
        commission_percentage: 0,
        ...commission,
        limits: limits || {},
        features: features || {},
        integrations: integrations || {},
        support_type: support_type || 'standard',
        active: active !== false,
        sort_order: (maxSort?.sort_order || 0) + 1,
      })
      .select().single();
    if (error) {
      if (/duplicate key/i.test(error.message)) return res.status(409).json({ message: 'A plan with this name/slug already exists' });
      return safeError(res, error);
    }
    planService.clearCache();
    await provisionRazorpayPlans(data);
    res.status(201).json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ── PUT /api/admin/plans/:id ─────────────────────────────────────
const updatePlan = async (req, res) => {
  try {
    const allowed = ['name', 'annual_price', 'monthly_price', 'billing_cycle', 'limits', 'features', 'integrations', 'support_type'];
    const updates = { updated_at: new Date().toISOString() };
    for (const k of allowed) if (k in req.body) updates[k] = req.body[k];
    if (updates.name) updates.slug = req.body.keep_slug ? undefined : undefined; // slug is stable after creation — code references it

    // Razorpay Plan objects are immutable. If a cadence price actually CHANGED,
    // drop its stale plan id so provisionRazorpayPlans recreates it at the new
    // amount. Compare against the stored row — the client always sends both
    // prices, so "key present" alone would needlessly recreate plans every save.
    const { data: current } = await supabaseAdmin
      .from('subscription_plans').select('*').eq('id', req.params.id).maybeSingle();
    const commission = commissionPatch(req.body, current?.commission_rates, current?.commission_percentage);
    if (commission.error) return res.status(400).json({ message: commission.error });
    const blocked = await allInBlocked(commission, current?.commission_rates);
    if (blocked) return res.status(409).json({ message: blocked });
    Object.assign(updates, commission);
    if ('monthly_price' in updates && current && Number(updates.monthly_price) !== Number(current.monthly_price)) {
      updates.razorpay_plan_id_monthly = null;
    }
    if ('annual_price' in updates && current && Number(updates.annual_price) !== Number(current.annual_price)) {
      updates.razorpay_plan_id_annual = null;
    }

    const { data, error } = await supabaseAdmin
      .from('subscription_plans').update(updates).eq('id', req.params.id).select().single();
    if (error || !data) return res.status(404).json({ message: 'Plan not found' });
    planService.clearCache();
    await provisionRazorpayPlans(data);
    res.json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ── PATCH /api/admin/plans/:id/archive  (and /restore) ───────────
const setPlanActive = async (req, res) => {
  try {
    const makeActive = req.path.endsWith('/restore');
    if (!makeActive) {
      const activeCount = await countActive(req.params.id);
      if (activeCount < RULES.min_active_plans)
        return res.status(400).json({ message: `At least ${RULES.min_active_plans} plans must remain active. Restore or create another plan first.` });
    } else {
      const activeCount = await countActive(req.params.id);
      if (activeCount >= RULES.max_active_plans)
        return res.status(400).json({ message: `Maximum ${RULES.max_active_plans} active plans allowed.` });
    }

    const { data, error } = await supabaseAdmin
      .from('subscription_plans')
      .update({ active: makeActive, updated_at: new Date().toISOString() })
      .eq('id', req.params.id).select().single();
    if (error || !data) return res.status(404).json({ message: 'Plan not found' });
    planService.clearCache();
    res.json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ── POST /api/admin/plans/:id/clone ──────────────────────────────
const clonePlan = async (req, res) => {
  try {
    const { data: src } = await supabaseAdmin
      .from('subscription_plans').select('*').eq('id', req.params.id).single();
    if (!src) return res.status(404).json({ message: 'Plan not found' });

    let name = `${src.name} (Copy)`, slug = slugify(name), i = 2;
    while (true) {
      const { data: clash } = await supabaseAdmin.from('subscription_plans').select('id').eq('slug', slug).maybeSingle();
      if (!clash) break;
      name = `${src.name} (Copy ${i})`; slug = slugify(name); i++;
    }

    const { data: maxSort } = await supabaseAdmin
      .from('subscription_plans').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();

    // Clones start inactive so they never violate max_active_plans
    const { data, error } = await supabaseAdmin
      .from('subscription_plans')
      .insert({
        name, slug,
        annual_price: src.annual_price, monthly_price: src.monthly_price || 0,
        billing_cycle: src.billing_cycle,
        commission_percentage: src.commission_percentage,
        // Without the map a cloned Pro would charge its 0% appointments scalar on goods too.
        ...(src.commission_rates ? { commission_rates: src.commission_rates } : {}),
        limits: src.limits, features: src.features, integrations: src.integrations,
        support_type: src.support_type, active: false,
        sort_order: (maxSort?.sort_order || 0) + 1,
      })
      .select().single();
    if (error) return safeError(res, error);
    planService.clearCache();
    res.status(201).json(data);
  } catch (err) {
    safeError(res, err);
  }
};

// ── PATCH /api/admin/plans/reorder  { order: [planId, ...] } ─────
const reorderPlans = async (req, res) => {
  try {
    const { order } = req.body;
    if (!Array.isArray(order) || !order.length)
      return res.status(400).json({ message: 'order must be a non-empty array of plan ids' });
    for (let i = 0; i < order.length; i++) {
      await supabaseAdmin.from('subscription_plans')
        .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
        .eq('id', order[i]);
    }
    planService.clearCache();
    res.json({ message: 'Plans reordered' });
  } catch (err) {
    safeError(res, err);
  }
};

// ── POST /api/admin/plans/assign  { vendor_id, plan_slug, expires_at?, reason? } ──
// Manual admin assignment / upgrade / downgrade (comp plans, support fixes).
// Records an immutable admin_audit_logs entry (who/before/after/reason) — this
// is a high-privilege action, especially for the Supreme god-tier plan.
const assignPlan = async (req, res) => {
  try {
    const { vendor_id, plan_slug, expires_at, reason } = req.body;
    if (!vendor_id || !plan_slug) return res.status(400).json({ message: 'vendor_id and plan_slug are required' });

    const plan = await planService.getPlan(plan_slug);
    if (!plan || plan.slug !== planService.normalizeSlug(plan_slug))
      return res.status(404).json({ message: 'Plan not found' });

    // A gifted host's plan is owned by their gift: overwriting it here would leave
    // an orphaned "active" gift that later downgrades them or mails "expired".
    if (await planGiftService.getActiveGift(vendor_id))
      return res.status(409).json({ message: 'Host has an active gifted Pro — revoke the gift first.' });

    // Snapshot the current plan BEFORE the update for the audit before/after.
    const { data: prev } = await supabaseAdmin
      .from('profiles').select('plan, subscription_status, razorpay_subscription_id').eq('id', vendor_id).maybeSingle();
    const previousPlan = prev?.plan || null;

    // F18: hidden tiers are super-admin only; Starter over a live mandate is refused.
    const guard = checkPlanAssignment({ admin: req.admin, plan, profile: prev });
    if (!guard.ok) return res.status(guard.status).json({ message: guard.message });

    const isFree = Number(plan.annual_price) === 0;
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({
        plan: plan.slug,
        plan_expires_at: isFree ? null : (expires_at || new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString()),
        plan_updated_at: new Date().toISOString(),
        plan_activated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', vendor_id)
      .select('id, name, email, plan, plan_expires_at').single();
    if (error || !data) return res.status(404).json({ message: 'Host not found' });

    await audit(req, {
      action: 'plan.assign',
      resource_type: 'profile',
      resource_id: vendor_id,
      before: { plan: previousPlan },
      after: { plan: plan.slug, plan_expires_at: data.plan_expires_at, reason: reason ? String(reason).trim() : null },
    });

    res.json({ message: `Host moved to ${plan.name}`, vendor: data });
  } catch (err) {
    safeError(res, err);
  }
};

// ── Gifted Pro (super admin only — see routes) ───────────────────
// Complimentary Pro for a fixed tenure. Logic lives in planGiftService; these
// handlers only validate input and map GiftError codes to HTTP statuses.
const GIFT_STATUS = { GIFTS_UNAVAILABLE: 503, NOT_FOUND: 404, NOT_ACTIVE: 409, INELIGIBLE: 409, NOT_PENDING: 409, ALREADY_SHARED: 409, BAD_URL: 400 };
const giftError = (res, err) => (err instanceof planGiftService.GiftError
  ? res.status(GIFT_STATUS[err.code] || 400).json({ message: err.message })
  : safeError(res, err));

const parseMonths = (v) => {
  const n = Number(v);
  return planGiftService.TENURES.includes(n) ? n : null;
};

const parseHostIds = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

const cleanText = (v, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s ? s.slice(0, max) : null;
};

// GET /api/admin/gifts?status=active|ended|revoked|converted|all&page=1
const listGifts = async (req, res) => {
  try {
    const status = ['active', 'ended', 'revoked', 'converted', 'share_pending', 'all'].includes(req.query.status) ? req.query.status : 'active';
    res.json(await planGiftService.listGifts({ status, page: Number(req.query.page) || 1 }));
  } catch (err) {
    giftError(res, err);
  }
};

// POST /api/admin/gifts/eligibility  { host_ids[] } — dry run for the bulk preview
const giftEligibility = async (req, res) => {
  try {
    const hostIds = parseHostIds(req.body.host_ids);
    if (!hostIds.length) return res.status(400).json({ message: 'host_ids is required' });
    if (hostIds.length > planGiftService.MAX_BATCH) return res.status(400).json({ message: `At most ${planGiftService.MAX_BATCH} hosts per batch` });
    res.json(await planGiftService.checkEligibility(hostIds));
  } catch (err) {
    giftError(res, err);
  }
};

// POST /api/admin/gifts  { host_ids[], months, reason, note?, campaign? }
const grantGifts = async (req, res) => {
  try {
    const hostIds = parseHostIds(req.body.host_ids);
    const months = parseMonths(req.body.months);
    const reason = cleanText(req.body.reason, 500);
    if (!hostIds.length) return res.status(400).json({ message: 'host_ids is required' });
    if (hostIds.length > planGiftService.MAX_BATCH) return res.status(400).json({ message: `At most ${planGiftService.MAX_BATCH} hosts per batch` });
    if (!months) return res.status(400).json({ message: `months must be one of ${planGiftService.TENURES.join(', ')}` });
    if (!reason) return res.status(400).json({ message: 'reason is required' });
    const result = await planGiftService.grantGift(req, {
      hostIds, months, reason,
      note: cleanText(req.body.note, 280),
      campaign: cleanText(req.body.campaign, 60),
    });
    res.status(result.granted.length ? 201 : 200).json(result);
  } catch (err) {
    giftError(res, err);
  }
};

// POST /api/admin/gifts/:id/extend  { months }
const extendGift = async (req, res) => {
  try {
    const months = parseMonths(req.body.months);
    if (!months) return res.status(400).json({ message: `months must be one of ${planGiftService.TENURES.join(', ')}` });
    res.json({ gift: await planGiftService.extendGift(req, req.params.id, months) });
  } catch (err) {
    giftError(res, err);
  }
};

// POST /api/admin/gifts/:id/revoke  { reason }
const revokeGift = async (req, res) => {
  try {
    const reason = cleanText(req.body.reason, 500);
    if (!reason) return res.status(400).json({ message: 'reason is required' });
    res.json({ gift: await planGiftService.revokeGift(req, req.params.id, reason) });
  } catch (err) {
    giftError(res, err);
  }
};

// POST /api/admin/gifts/:id/share-review  { approve: boolean } — share-to-extend
const reviewGiftShare = async (req, res) => {
  try {
    if (typeof req.body.approve !== 'boolean') return res.status(400).json({ message: 'approve must be true or false' });
    res.json({ gift: await planGiftService.reviewShare(req, req.params.id, req.body.approve) });
  } catch (err) {
    giftError(res, err);
  }
};

// ── GET /api/plans (public pricing page) ─────────────────────────
const publicPlans = async (req, res) => {
  try {
    const plans = await planService.loadPlans();
    // Public pricing page — cacheable; admin plan edits appear within 5 min.
    setPublicCache(res, 300);
    res.json([...plans.values()].filter((p) => p.active !== false)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
      .map(({ id, name, slug, sort_order, annual_price, monthly_price, billing_cycle, commission_percentage, commission_rates, limits, features, integrations, support_type }) =>
        ({ id, name, slug, sort_order, annual_price, monthly_price: Number(monthly_price) || 0, billing_cycle, commission_percentage, commission_rates, limits, features, integrations, support_type })));
  } catch (err) {
    safeError(res, err);
  }
};

// ── GET /api/plans/founding (public) — "X of 100 founding spots left" ──
const foundingSpots = async (req, res) => {
  const status = await require('../services/foundingSpots').getFoundingStatus();
  if (!status) return res.status(503).json({ message: 'Founding status unavailable.' });
  setPublicCache(res, 300);
  res.json(status);
};

module.exports = { listPlans, createPlan, updatePlan, setPlanActive, clonePlan, reorderPlans, assignPlan, listGifts, giftEligibility, grantGifts, extendGift, revokeGift, reviewGiftShare, giftError, publicPlans, foundingSpots, RULES };
