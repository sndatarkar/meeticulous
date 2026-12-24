// Memberships — host-side program + tier management (M2).
// One membership program per host, up to 3 tiers (<=1 free), monthly billing.
// Entitlement/teaser gating lives in services/community/entitlement.js (M1); this
// file is pure CRUD + the publish guard. Paid joins (Razorpay) are M6.
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const store = require('../services/community/store');
const razorpayConfig = require('../services/razorpayConfig');
const { fetchSubscription } = require('../services/razorpaySubscriptions');
const billing = require('../services/membershipBillingService');
const membershipNotify = require('../services/community/membershipNotify');
const planChange = require('../services/membershipPlanChange');
const { isFeatureEnabled } = require('../services/featureFlags');
const { MEMBERSHIP_TERMS_VERSION } = require('../config/membershipTerms');
const {
  ENTITLEMENTS, cleanBenefits, cleanFaqs, canSell, openingSoon, publicPerks, benefitsOf, benefitList,
} = require('../lib/membershipBenefits');
const { auditLog, securityLog } = require('../utils/logger');
const { normCadence, tierPriceFor, yearlyPriceError } = require('../lib/membershipCadence');
const {
  seatState, capError, cleanBadge, cleanPassFamily, cleanColourway, passId, formatMemberNo,
} = require('../lib/membershipPass');
const { hasAccessNow } = require('../services/community/entitlement');
const payoutEligibility = require('../services/payoutEligibility');
const planService = require('../services/planService');
const { closedHosts, refuseClosedSale } = require('../services/hostPage');

const { consentValue } = require('../utils/trackServer');

const MAX_TIERS = 3;

// At most 2 PAID tiers on standard plans; a 3rd tier is only allowed if it is
// the (one) free tier. Supreme allows 4 tiers (3 paid + 1 free) via
// subscription_plans.limits.membership_tiers.
const MAX_PAID_TIERS = 2;
const SUPREME_DEFAULT_TIERS = 4;

async function tierLimitsForHost(hostId) {
  try {
    const { data: profile } = await supabaseAdmin
      .from('profiles').select('plan, plan_expires_at').eq('id', hostId).maybeSingle();
    const slug = planService.resolveVendorPlan(profile || {});
    const plan = await planService.getPlan(slug);
    const configured = plan?.limits?.membership_tiers;
    const maxTiers = typeof configured === 'number' && configured > 0
      ? configured
      : (planService.isCompedSlug(slug) ? SUPREME_DEFAULT_TIERS : MAX_TIERS);
    return { maxTiers, maxPaidTiers: Math.max(1, maxTiers - 1) };
  } catch (_) {
    return { maxTiers: MAX_TIERS, maxPaidTiers: MAX_PAID_TIERS };
  }
}

const publicTier = (t) => ({
  id: t.id, name: t.name, type: t.type, price_inr: t.price_inr,
  price_inr_yearly: t.type === 'paid' ? (t.price_inr_yearly || null) : null,
  billing_period: t.billing_period, perks: publicPerks(t),
  benefits: benefitList(t), opening_soon: !canSell(t),
  cover_url: t.cover_url || null, description: t.description || null,
  // Member pass (v3.255): absent columns read as "not set".
  badge: t.badge || null, pass_colourway: t.pass_colourway || null,
  max_members: Number(t.max_members) > 0 ? Number(t.max_members) : null,
  position: t.position || 0,
});

// The member's per-host number (v3.255), or null before it exists / is applied.
const memberNumber = async (hostId, memberId) => {
  try {
    const { data } = await supabaseAdmin.from('community_membership_numbers')
      .select('member_no').eq('host_id', hostId).eq('member_id', memberId).maybeSingle();
    return data?.member_no || null;
  } catch (_) { return null; }
};

// ponytail: schema-fallback — if v3.218 isn't applied yet, Supabase returns a
// "relation does not exist" error. Reads degrade to "no program", writes soft-503,
// so a missing migration never 500s. (Same convention as courseController.)
const MISSING_TABLE_RE = /relation .* does not exist|Could not find the table|schema cache/i;
const isMissingTable = (err) => err && MISSING_TABLE_RE.test(err.message || '');
// Postgres unique_violation — hit when a 2nd free tier races the uq_membership_free_tier index.
const isUniqueViolation = (err) => err && (err.code === '23505' || /duplicate key|unique constraint/i.test(err.message || ''));

// ponytail: schema-fallback for v3.228 (tier cover_url + description). Until it is
// applied, PostgREST rejects the unknown columns; the write is retried without
// them, so a tier still saves (just without cover/description).
// v3.254 (yearly price + annual plan id) rides the same retry: a tier still saves
// monthly-only until the column exists.
// v3.255 (badge, seat cap, pass colourway) rides the same retry.
const TIER_V228_COLS = [
  'cover_url', 'description', 'price_inr_yearly', 'razorpay_plan_id_annual',
  'badge', 'max_members', 'pass_colourway',
  'benefits', // v3.273
];
const MISSING_COL_RE = /column .* does not exist|Could not find the '.*' column/i;
const BENEFITS_PENDING = { message: 'Benefits are not available yet. Nothing was saved.' }; // v3.273 not applied
const writeTier = async (run, row) => {
  const first = await run(row);
  if (!first.error || !MISSING_COL_RE.test(first.error.message || '')) return first;
  // Benefits replace the plain perks, so saving without them would empty the tier. Save nothing.
  if (row.benefits?.length && /benefits/.test(first.error.message)) return { error: BENEFITS_PENDING };
  const slim = { ...row };
  TIER_V228_COLS.forEach((c) => delete slim[c]);
  return run(slim);
};
const cleanUrl = (u) => (u && /^https?:\/\//i.test(String(u)) ? String(u).slice(0, 1000) : null);
const cleanDescription = (d) => (d ? String(d).slice(0, 600) : null);

const sanitizePerks = (perks) =>
  Array.isArray(perks) ? perks.map((p) => String(p).slice(0, 200)).filter(Boolean).slice(0, 12) : [];

// Members holding a tier now (active + past_due) — what a seat cap counts.
const tierSeatsTaken = async (tierId) => {
  const { count } = await supabaseAdmin
    .from('community_membership_subscriptions')
    .select('id', { count: 'exact', head: true })
    .eq('tier_id', tierId).in('status', ['active', 'past_due']);
  return count || 0;
};
const tierIsFull = async (tier) =>
  Number(tier?.max_members) > 0 && seatState({ cap: tier.max_members, taken: await tierSeatsTaken(tier.id) }).full;
const FULL = { message: 'This tier is full.', full: true };

// Member No. (per host, kept forever) + seat on a capped tier. v3.255 SQL functions;
// best-effort, so a missing migration or a blip never blocks the join itself.
const assignPassNumbers = async ({ hostId, memberId, subId }) => {
  try { await supabaseAdmin.rpc('assign_membership_no', { p_host: hostId, p_member: memberId }); } catch (_) { /* v3.255 pending */ }
  if (subId) {
    try { await supabaseAdmin.rpc('assign_membership_seat', { p_sub: subId }); } catch (_) { /* v3.255 pending */ }
  }
};

// ── Pass style lock (founder, 2026-12-23) ─────────────────────
// The style can change until the first member joins, so a member's card never changes.
// "Ever" includes ended memberships: guests keep those cards in their Past folder.
const SUBS = 'community_membership_subscriptions';
const STYLE_UNREADABLE = { message: "Couldn't check who has joined. Nothing was changed; please try again." };

// Every membership row, whatever its status, with this value.
const countSubs = (col, value) => supabaseAdmin.from(SUBS).select('id', { count: 'exact', head: true }).eq(col, value);
// People moving to a tier. Not a head count: those come back without an error text, and before
// v3.272 the text is how we know the column is simply not there yet (so no change can exist).
const countMovingTo = (tierId) => supabaseAdmin.from(SUBS).select('id').eq('pending_tier_id', tierId)
  .then((r) => (r.error && !MISSING_COL_RE.test(r.error.message || '') ? r : { count: (r.data || []).length }));

// true / false, or null when it could not be read.
const anyRows = (r) => (r.error || typeof r.count !== 'number' ? null : r.count > 0);
const familyLocked = async (hostId) => anyRows(await countSubs('host_id', hostId));
const tierColourLocked = async (tierId) => {
  const found = (await Promise.all([countSubs('tier_id', tierId), countMovingTo(tierId)])).map(anyRows);
  if (found.includes(true)) return true;
  return found.includes(null) ? null : false;
};

// What the host's editor shows as locked, or null when it could not be read.
const styleLock = async (hostId, tiers) => {
  try {
    const [family, ...colours] = await Promise.all([familyLocked(hostId), ...tiers.map((t) => tierColourLocked(t.id))]);
    if (family === null || colours.includes(null)) return null;
    return { family, tiers: tiers.filter((_t, i) => colours[i]).map((t) => t.id) };
  } catch (_) { return null; }
};

// ── GET /api/memberships/mine ─────────────────────────────────
// Host's own program + tiers (draft or live). Returns { program: null } when none.
const getMyMembership = async (req, res) => {
  try {
    const { data: program, error } = await supabaseAdmin
      .from('community_membership_programs')
      .select('*, tiers:community_membership_tiers(*)')
      .eq('host_id', req.user.id)
      .maybeSingle();
    if (error) {
      if (isMissingTable(error)) return res.json({ program: null });
      return safeError(res, error);
    }
    if (program?.tiers) program.tiers.sort((a, b) => (a.position || 0) - (b.position || 0));
    const { maxTiers, maxPaidTiers } = await tierLimitsForHost(req.user.id);
    const style_lock = program ? await styleLock(req.user.id, program.tiers || []) : { family: false, tiers: [] };
    res.json({ program: program || null, max_tiers: maxTiers, max_paid_tiers: maxPaidTiers, entitlements: ENTITLEMENTS, style_lock });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships ─────────────────────────────────────
// Create OR update the caller's one program (idempotent on host_id).
const upsertProgram = async (req, res) => {
  try {
    const { name, blurb, cover_url } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'name is required' });
    const row = {
      host_id: req.user.id,
      name: String(name).slice(0, 120),
      blurb: blurb ? String(blurb).slice(0, 600) : null,
      cover_url: cover_url || null,
      updated_at: new Date().toISOString(),
    };
    // One pass family for the whole program (v3.255); colourways are per tier.
    if (req.body.pass_family !== undefined) {
      const fam = cleanPassFamily(req.body.pass_family);
      if (fam === undefined) return res.status(400).json({ message: 'Unknown pass style.' });
      // Count only when the family really changes. No stored family draws as groovy.
      const { data: current, error: readErr } = await supabaseAdmin
        .from('community_membership_programs').select('pass_family').eq('host_id', req.user.id).maybeSingle();
      // A missing column (v3.255) or table: there is no stored style to protect.
      if (readErr && !MISSING_COL_RE.test(readErr.message || '') && !isMissingTable(readErr)) {
        return res.status(503).json(STYLE_UNREADABLE);
      }
      if (current && (fam || 'groovy') !== (current.pass_family || 'groovy')) {
        const locked = await familyLocked(req.user.id);
        if (locked === null) return res.status(503).json(STYLE_UNREADABLE);
        if (locked) return res.status(409).json({ message: 'Your pass style is locked because someone has joined.', style_locked: true });
      }
      row.pass_family = fam;
    }
    if (req.body.tagline !== undefined) row.tagline = String(req.body.tagline || '').trim().slice(0, 160) || null;
    if (req.body.faqs !== undefined) {
      const { faqs, error: faqErr } = cleanFaqs(req.body.faqs);
      if (faqErr) return res.status(400).json({ message: faqErr });
      row.faqs = faqs;
    }
    const run = (r) => supabaseAdmin
      .from('community_membership_programs')
      .upsert(r, { onConflict: 'host_id' })
      .select('*, tiers:community_membership_tiers(*)')
      .single();
    let { data, error } = await run(row);
    if (error && MISSING_COL_RE.test(error.message || '')) { // v3.255 / v3.273 not applied yet
      const { pass_family, tagline, faqs, ...slim } = row; // eslint-disable-line no-unused-vars
      ({ data, error } = await run(slim));
    }
    if (error) {
      if (isMissingTable(error)) return res.status(503).json({ message: 'Memberships are not available yet.' });
      return safeError(res, error);
    }
    res.status(201).json({ program: data });
  } catch (error) { safeError(res, error); }
};

// Load the caller's program id, or null. Used to scope tier writes to the owner.
const callerProgramId = async (hostId) => {
  const { data } = await supabaseAdmin
    .from('community_membership_programs').select('id').eq('host_id', hostId).maybeSingle();
  return data?.id || null;
};

// ── POST /api/memberships/tiers ───────────────────────────────
const addTier = async (req, res) => {
  try {
    const programId = await callerProgramId(req.user.id);
    if (!programId) return res.status(400).json({ message: 'Create your membership program first.' });

    const { name, type, price_inr, perks, cover_url, description } = req.body;
    if (!name || !String(name).trim()) return res.status(400).json({ message: 'name is required' });
    if (!['free', 'paid'].includes(type)) return res.status(400).json({ message: 'type must be free or paid' });
    const price = type === 'paid' ? Math.round(Number(price_inr)) : null;
    if (type === 'paid' && !(price > 0)) return res.status(400).json({ message: 'paid tier needs a price' });
    const yearly = type === 'paid' ? req.body.price_inr_yearly : null;
    const yearlyErr = yearlyPriceError(yearly, price);
    if (yearlyErr) return res.status(400).json({ message: yearlyErr });
    const capErr = capError(req.body.max_members, 0);
    if (capErr) return res.status(400).json({ message: capErr });
    const colourway = cleanColourway(req.body.pass_colourway);
    if (colourway === undefined) return res.status(400).json({ message: 'Unknown pass colour.' });
    const { benefits, error: benefitErr } = cleanBenefits(req.body.benefits ?? []);
    if (benefitErr) return res.status(400).json({ message: benefitErr });

    // Caps: <=maxTiers per program (default 3: 2 paid + 1 free; Supreme 4: 3 paid + 1 free).
    // The one-free-tier rule is the uq_membership_free_tier index (handled below).
    const { limit, count } = await tierLimitReached(req.user.id, programId, type);
    if (limit) return res.status(400).json({ message: limit });

    const { data, error } = await writeTier((row) => supabaseAdmin.from('community_membership_tiers').insert(row).select().single(), {
      program_id: programId, name: String(name).slice(0, 80), type,
      price_inr: price, price_inr_yearly: yearly == null || yearly === '' ? null : Number(yearly),
      perks: sanitizePerks(perks), position: count, status: req.body.status === 'live' ? 'live' : 'draft',
      badge: cleanBadge(req.body.badge),
      max_members: req.body.max_members == null || req.body.max_members === '' ? null : Number(req.body.max_members),
      pass_colourway: colourway,
      ...(benefits.length ? { benefits } : {}),
      cover_url: cleanUrl(cover_url), description: cleanDescription(description),
    });
    if (error) {
      if (error === BENEFITS_PENDING) return res.status(503).json(BENEFITS_PENDING);
      if (isUniqueViolation(error)) return res.status(400).json({ message: 'You can have only one free tier.' });
      if (isMissingTable(error)) return res.status(503).json({ message: 'Memberships are not available yet.' });
      return safeError(res, error);
    }
    res.status(201).json({ tier: data });
  } catch (error) { safeError(res, error); }
};

// Why one more tier of this type would not fit, or null. Archived tiers do not count: they
// only exist for the people still on them. `count` is every tier (the next position).
const tierLimitReached = async (hostId, programId, type) => {
  const { maxTiers, maxPaidTiers } = await tierLimitsForHost(hostId);
  const { data } = await supabaseAdmin
    .from('community_membership_tiers').select('type, status').eq('program_id', programId);
  const open = (data || []).filter((t) => t.status !== 'archived');
  let limit = null;
  if (open.length >= maxTiers) limit = `A program can have at most ${maxTiers} tiers.`;
  else if (type === 'paid' && open.filter((t) => t.type === 'paid').length >= maxPaidTiers) {
    limit = `You can have at most ${maxPaidTiers} paid tiers. Add a free tier instead.`;
  }
  return { limit, count: (data || []).length };
};

// Guard a tier write to a tier the caller owns; returns the tier row or null.
const ownedTier = async (hostId, tierId) => {
  const { data } = await supabaseAdmin
    .from('community_membership_tiers')
    .select('*, program:community_membership_programs!inner(host_id)')
    .eq('id', tierId).maybeSingle();
  return data && data.program?.host_id === hostId ? data : null;
};

// ── PUT /api/memberships/tiers/:id ────────────────────────────
const updateTier = async (req, res) => {
  try {
    const owned = await ownedTier(req.user.id, req.params.id);
    if (!owned) return res.status(404).json({ message: 'Tier not found.' });
    const { name, price_inr, perks, status, cover_url, description } = req.body;
    const patch = {};
    if (cover_url !== undefined) patch.cover_url = cleanUrl(cover_url);
    if (description !== undefined) patch.description = cleanDescription(description);
    if (name != null) patch.name = String(name).slice(0, 80);
    if (price_inr != null) patch.price_inr = Math.round(Number(price_inr)) || null; // only meaningful for paid
    // A cached Razorpay plan carries its amount, so a new price needs a new plan —
    // otherwise new joiners keep paying the old one.
    if ('price_inr' in patch && patch.price_inr !== owned.price_inr) patch.razorpay_plan_id_monthly = null;
    if (owned.type === 'paid' && req.body.price_inr_yearly !== undefined) {
      const y = req.body.price_inr_yearly;
      const err = yearlyPriceError(y, patch.price_inr ?? owned.price_inr);
      if (err) return res.status(400).json({ message: err });
      patch.price_inr_yearly = y == null || y === '' ? null : Number(y);
      if (patch.price_inr_yearly !== (owned.price_inr_yearly ?? null)) patch.razorpay_plan_id_annual = null;
    }
    if (perks != null) patch.perks = sanitizePerks(perks);
    if (req.body.benefits !== undefined) {
      const { benefits, error: benefitErr } = cleanBenefits(req.body.benefits);
      if (benefitErr) return res.status(400).json({ message: benefitErr });
      patch.benefits = benefits;
    }
    if (status && ['draft', 'live', 'archived'].includes(status)) patch.status = status;
    if (owned.status === 'archived' && patch.status && patch.status !== 'archived') {
      const { limit } = await tierLimitReached(req.user.id, owned.program_id, owned.type);
      if (limit) return res.status(400).json({ message: limit });
    }
    if (req.body.badge !== undefined) patch.badge = cleanBadge(req.body.badge);
    if (req.body.pass_colourway !== undefined) {
      const cw = cleanColourway(req.body.pass_colourway);
      if (cw === undefined) return res.status(400).json({ message: 'Unknown pass colour.' });
      if (cw !== (owned.pass_colourway ?? null)) {
        const locked = await tierColourLocked(req.params.id);
        if (locked === null) return res.status(503).json(STYLE_UNREADABLE);
        if (locked) return res.status(409).json({ message: "This tier's colour is locked because someone has joined it.", style_locked: true });
      }
      patch.pass_colourway = cw;
    }
    if (req.body.max_members !== undefined) {
      const cap = req.body.max_members;
      if (cap != null && cap !== '') {
        const err = capError(cap, await tierSeatsTaken(req.params.id));
        if (err) return res.status(400).json({ message: err });
      }
      patch.max_members = cap == null || cap === '' ? null : Number(cap);
    }
    if (!Object.keys(patch).length) return res.status(400).json({ message: 'nothing to update' });
    const { data, error } = await writeTier(
      (row) => supabaseAdmin.from('community_membership_tiers').update(row).eq('id', req.params.id).select().single(),
      patch,
    );
    if (error === BENEFITS_PENDING) return res.status(503).json(BENEFITS_PENDING);
    if (error?.code === '23514' && patch.status === 'archived') { // v3.272 not applied yet
      return res.status(503).json({ message: 'Archiving is not available yet. Unpublish the tier instead.' });
    }
    if (error) return safeError(res, error);
    res.json({ tier: data });
  } catch (error) { safeError(res, error); }
};

// ── DELETE /api/memberships/tiers/:id ─────────────────────────
// Only a tier nobody ever joined and no post points at. Erasing one people are on would lose
// their subscriptions while Razorpay keeps charging them; those are archived instead.
const deleteTier = async (req, res) => {
  try {
    if (!(await ownedTier(req.user.id, req.params.id))) return res.status(404).json({ message: 'Tier not found.' });
    // Members still holding the tier (active/past_due, incl. a paid cancel running to period
    // end) block the delete: their Razorpay subscriptions would keep charging with no access.
    // So do past members (their charges point here), people moving here at the end of their
    // period, and posts. A count we can't read refuses the delete.
    const count = (table, col) => supabaseAdmin.from(table).select('id', { count: 'exact', head: true }).eq(col, req.params.id);
    const [members, everMembers, movingHere, posts] = await Promise.all([
      count(SUBS, 'tier_id').in('status', ['active', 'past_due']),
      count(SUBS, 'tier_id'),
      countMovingTo(req.params.id),
      count('community_posts', 'audience_tier_id'),
    ]);
    if ([members, everMembers, movingHere, posts].some((r) => r.error || typeof r.count !== 'number')) {
      return res.status(503).json({ message: "Couldn't check this tier's members. Nothing was deleted; please try again." });
    }
    if (members.count > 0) {
      return res.status(409).json({
        archive: true, members: members.count,
        message: `This tier has ${members.count} member${members.count === 1 ? '' : 's'}, so it can't be deleted. Archive it, or switch it to Draft, to stop new joins; current members keep their access.`,
      });
    }
    if (everMembers.count + movingHere.count + posts.count > 0) {
      return res.status(409).json({ archive: true, message: 'This tier has past members, someone moving to it, or posts, so it cannot be deleted. Archive it: nobody new can join.' });
    }
    const { error } = await supabaseAdmin.from('community_membership_tiers').delete().eq('id', req.params.id);
    if (error) return safeError(res, error);
    res.json({ ok: true });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships/publish ─────────────────────────────
// Toggle program live/draft. Going live requires >=1 live tier (nothing to join otherwise).
const setPublished = async (req, res) => {
  try {
    const live = !!req.body.live;
    const programId = await callerProgramId(req.user.id);
    if (!programId) return res.status(400).json({ message: 'Create your membership program first.' });
    if (live) {
      const { count } = await supabaseAdmin
        .from('community_membership_tiers')
        .select('id', { count: 'exact', head: true }).eq('program_id', programId).eq('status', 'live');
      if (!(count > 0)) return res.status(400).json({ message: 'Publish at least one tier before going live.' });
    }
    const { data, error } = await supabaseAdmin
      .from('community_membership_programs')
      .update({ status: live ? 'live' : 'draft', updated_at: new Date().toISOString() })
      .eq('id', programId).select().single();
    if (error) return safeError(res, error);
    res.json({ program: data });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/memberships/space/:username ──────────────────────
// Public membership space: live program + live tiers + recent posts as (gated) teasers.
// 404 when the host has no live program. optionalProtect -> viewer rank unlocks in place.
const getPublicSpace = async (req, res) => {
  try {
    const username = String(req.params.username || '').toLowerCase().trim();
    if (!username) return res.status(404).json({ message: 'Not found' });
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id, username, name, profile_image').eq('username', username).maybeSingle();
    if (!host) return res.status(404).json({ message: 'Not found' });

    const { data: program, error } = await supabaseAdmin
      .from('community_membership_programs')
      .select('*, tiers:community_membership_tiers(*)')
      .eq('host_id', host.id).eq('status', 'live').maybeSingle();
    if (error) {
      if (isMissingTable(error)) return res.status(404).json({ message: 'Not found' });
      return safeError(res, error);
    }
    if (!program) return res.status(404).json({ message: 'Not found' });

    // Members per tier (active + past_due) — the tier's count and its seat state.
    const { data: held } = await supabaseAdmin
      .from('community_membership_subscriptions')
      .select('tier_id').eq('host_id', host.id).in('status', ['active', 'past_due']);
    const perTier = (held || []).reduce((m, r) => { m[r.tier_id] = (m[r.tier_id] || 0) + 1; return m; }, {});
    const hostCanSell = (await payoutEligibility.sellerReadiness(host.id).catch(() => ({ ready: false }))).ready;
    const tiers = (program.tiers || [])
      .filter((t) => t.status === 'live').sort((a, b) => (a.position || 0) - (b.position || 0))
      .map((t) => {
        const pt = publicTier(t);
        const taken = perTier[t.id] || 0;
        return { ...pt, opening_soon: openingSoon(t, hostCanSell), member_count: taken, seats: seatState({ cap: pt.max_members, taken }) };
      });

    // Recent posts as teasers (hydrateItems gates per viewer). Soft-fail if community isn't live.
    let posts = [];
    try {
      const rows = await store.listAuthorPosts({ authorId: host.id, limit: 10 });
      posts = await store.hydrateItems(rows, req.user?.id || null);
    } catch (_) { posts = []; }

    // Viewer's current membership for this host (drives "you're a member" state).
    let viewerMembership = null;
    if (req.user?.id) {
      const { data: sub } = await supabaseAdmin
        .from('community_membership_subscriptions')
        .select('*')
        .eq('member_id', req.user.id).eq('host_id', host.id).in('status', ['active', 'past_due']).maybeSingle();
      // '*' so billing_cadence (v3.254) shows up once applied, without a select error before.
      // A lapsed row (past its paid period) is not a membership any more.
      if (sub && hasAccessNow(sub)) {
        const no = await memberNumber(host.id, req.user.id);
        const tierName = (program.tiers || []).find((t) => t.id === sub.tier_id)?.name;
        viewerMembership = {
          tier_id: sub.tier_id, status: sub.status, started_at: sub.started_at || null,
          current_period_end: sub.current_period_end || null, billing_cadence: sub.billing_cadence || 'monthly',
          paid: !!sub.razorpay_subscription_id,
          cancel_at_period_end: !!sub.cancel_at_period_end,
          seat_no: sub.seat_no || null,
          member_no: formatMemberNo(no),
          pass_id: passId({ hostUsername: host.username, tierName, memberNo: no }),
        };
      }
    }

    // Actual member count for the profile card (active + past_due inside the renewal
    // grace = still a member, the same rule as viewerMembership). Best-effort: an error shows 0.
    const { data: currentSubs } = await supabaseAdmin
      .from('community_membership_subscriptions')
      .select('current_period_end, cancel_at_period_end')
      .eq('host_id', host.id).in('status', ['active', 'past_due']);
    const memberCount = (currentSubs || []).filter((r) => hasAccessNow(r)).length;

    res.json({
      host: { username: host.username, name: host.name, avatar_url: host.profile_image || null },
      member_count: memberCount || 0,
      program: {
        name: program.name, blurb: program.blurb, cover_url: program.cover_url,
        created_at: program.created_at || null, updated_at: program.updated_at || null,
        pass_family: program.pass_family || null,
        tagline: program.tagline || null, faqs: Array.isArray(program.faqs) ? program.faqs : [],
      },
      // Which page to show, sent with its data so it never flashes the other one first.
      storefront_v2: await isFeatureEnabled('membership_storefront_v2').catch(() => false),
      tiers, posts, viewer_membership: viewerMembership,
    });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships/join ────────────────────────────────
// Free-tier join: instant, no payment. Paid joins go through Razorpay (M6).
const joinFree = async (req, res) => {
  try {
    const { tier_id: tierId } = req.body || {};
    if (!tierId) return res.status(400).json({ message: 'tier_id is required' });
    const { data: tier, error } = await supabaseAdmin
      .from('community_membership_tiers')
      .select('*, program:community_membership_programs!inner(host_id, status)')
      .eq('id', tierId).maybeSingle();
    if (error) {
      if (isMissingTable(error)) return res.status(503).json({ message: 'Memberships are not available yet.' });
      return safeError(res, error);
    }
    if (!tier || tier.type !== 'free' || tier.status !== 'live' || tier.program?.status !== 'live') {
      return res.status(400).json({ message: 'This tier is not open to join.' });
    }
    const hostId = tier.program.host_id;
    if (hostId === req.user.id) return res.status(400).json({ message: 'You cannot join your own membership.' });
    if (await refuseClosedSale(res, hostId)) return;
    if (await tierIsFull(tier)) return res.status(409).json(FULL);

    if (!(await endIfLapsed(res, await loadCurrentMembership(req.user.id, hostId)))) return;

    const { data: sub, error: insErr } = await supabaseAdmin
      .from('community_membership_subscriptions')
      .insert({ member_id: req.user.id, host_id: hostId, tier_id: tier.id, status: 'active' })
      .select().single();
    if (insErr) {
      if (isUniqueViolation(insErr)) return res.status(409).json({ message: 'You are already a member.' });
      return safeError(res, insErr);
    }
    await assignPassNumbers({ hostId, memberId: req.user.id, subId: sub?.id });
    membershipNotify.newMember({ hostId, memberId: req.user.id, tierId: tier.id, tierName: tier.name, joinKey: sub?.id });
    membershipNotify.welcome({ hostId, memberId: req.user.id, tierId: tier.id, joinKey: sub?.id });
    // The join button says that joining accepts the terms. Best-effort: columns from v3.273.
    if (sub?.id && req.body.terms_version === MEMBERSHIP_TERMS_VERSION) {
      await supabaseAdmin.from('community_membership_subscriptions')
        .update({ terms_version: MEMBERSHIP_TERMS_VERSION, terms_accepted_at: new Date().toISOString() }).eq('id', sub.id);
    }
    res.status(201).json({ subscription: sub });
  } catch (error) { safeError(res, error); }
};

// Load a joinable paid tier for the caller, or answer + return null.
const loadJoinablePaidTier = async (req, res, tierId) => {
  if (!tierId) { res.status(400).json({ message: 'tier_id is required' }); return null; }
  const { data: tier, error } = await supabaseAdmin
    .from('community_membership_tiers')
    .select('*, program:community_membership_programs!inner(host_id, status)')
    .eq('id', tierId).maybeSingle();
  if (error) {
    if (isMissingTable(error)) res.status(503).json({ message: 'Memberships are not available yet.' });
    else safeError(res, error);
    return null;
  }
  if (!tier || tier.type !== 'paid' || tier.status !== 'live' || tier.program?.status !== 'live') {
    res.status(400).json({ message: 'This tier is not open to join.' }); return null;
  }
  if (tier.program.host_id === req.user.id) { res.status(400).json({ message: 'You cannot join your own membership.' }); return null; }
  // New joins and moves to another tier. Renewals and renewMandate never pass through here.
  if (await refuseClosedSale(res, tier.program.host_id)) return null;
  // Everything this tier adds is still coming, so there is nothing to charge for yet.
  if (!canSell(tier)) {
    res.status(409).json({ message: `${tier.name} is opening soon. You can't join it yet.`, code: 'opening_soon' }); return null;
  }
  // New paid joins + upgrades need the host's approved KYC (PAN) + GSTIN if registered
  // (founder 2026-12-11). Renewals of existing subscriptions never pass through here.
  if (!(await payoutEligibility.sellerReadiness(tier.program.host_id)).ready) {
    res.status(403).json({ message: payoutEligibility.NOT_ACCEPTING_PAYMENTS, code: 'seller_not_ready' }); return null;
  }
  return tier;
};

// The caller's live membership with one host, with the price of the tier they hold
// (which is what an upgrade is measured against). null when they have none. Throws when
// the read fails: "unknown" must never pass for "not a member", or they get billed twice.
const loadCurrentMembership = async (memberId, hostId) => {
  const { data, error } = await supabaseAdmin
    .from('community_membership_subscriptions')
    .select('*, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(*)')
    .eq('member_id', memberId).eq('host_id', hostId).in('status', ['active', 'past_due']).maybeSingle();
  if (error) throw error;
  return data || null;
};

// A membership whose renewal failed and whose grace is over grants nothing but still
// holds the (member, host) slot. Before a rejoin, end it (old Razorpay subscription
// cancelled immediately, row closed). Returns false after answering 502 when that
// fails, so the caller never starts a second live subscription. Rows still inside
// grace (or free rows) are left alone and the caller's usual 409 applies.
const endIfLapsed = async (res, current) => {
  if (!current || hasAccessNow(current)) return true;
  try {
    await billing.endLapsedMembership(current);
    return true;
  } catch (e) {
    securityLog('MEMBERSHIP_REJOIN_OLD_SUB_NOT_CANCELLED', {
      row_id: current.id, subscription_id: current.razorpay_subscription_id, error: e?.error?.description || e?.message,
    });
    res.status(502).json({ message: 'We could not close your previous membership, so nothing new was started. Please try again in a minute or contact support.' });
    return false;
  }
};

const REFUSED = {
  unavailable: [503, 'Plan changes are not available right now. Nothing was charged. Please try again later.'],
  wait: [409, 'Your last payment is still being processed. Please try again in a few minutes.'],
  scheduled: [409, 'You already have a change waiting for the end of this period. To choose something else, cancel the membership first; you keep access until the period ends.'],
  settled: [409, 'Your earlier payment has just gone through and your plan is updated. Nothing more was charged.'],
};

// Open a plan change and answer with what the browser needs to show and approve it.
const answerPlanChange = async (req, res, { current, tier, cadence, hostId, termsVersion }) => {
  const r = await planChange.startPlanChange({ current, tier, cadence, memberId: req.user.id, hostId, termsVersion, consent: consentValue(req) });
  if (r.refused) {
    const [code, message] = REFUSED[r.refused];
    return res.status(code).json({ message, refused: r.refused });
  }
  auditLog('MEMBERSHIP_CHANGE_STARTED', req.user.id, { host_id: hostId, kind: r.change.kind, from_tier_id: current.tier_id, to_tier_id: tier.id, cadence, due_inr: r.change.dueNowInr });
  return res.status(201).json({
    subscription_id: r.subscription.id, key: await razorpayConfig.getKeyId(),
    change: r.change.kind, upgrade: r.change.kind === 'upgrade', cadence, price_inr: tierPriceFor(tier, cadence),
    due_now_inr: r.change.dueNowInr, remaining_days: r.change.remainingDays,
    starts_at: r.change.kind === 'restart' ? null : current.current_period_end,
    from_tier: { id: current.tier_id, name: current.tier?.name || null },
  });
};

// ── POST /api/memberships/subscribe ───────────────────────────
// Start a paid membership: mint/verify the tier's Razorpay plan + a subscription.
// The webhook (notes.kind === 'membership') grants entitlement on charge.
//
// A member who already pays this host is CHANGING, not joining (services/membershipPlanChange):
//   dearer, same cycle   the difference now, the new tier at once
//   anything else        nothing now, the change happens when the paid period ends
// A free member has no money behind the row, so free → paid is an ordinary subscription;
// activateFromSubscription flips the row on charge.
const createPaidSubscription = async (req, res) => {
  try {
    const cadence = normCadence(req.body?.cadence);
    if (!cadence) return res.status(400).json({ message: 'cadence must be monthly or yearly' });
    const tier = await loadJoinablePaidTier(req, res, req.body?.tier_id);
    if (!tier) return;
    const price = tierPriceFor(tier, cadence);
    if (!price) return res.status(400).json({ message: 'Yearly billing is not offered on this tier.' });
    // Asked for only while the page that shows the terms is on.
    const termsVersion = req.body?.terms_version === MEMBERSHIP_TERMS_VERSION ? MEMBERSHIP_TERMS_VERSION : undefined;
    if (!termsVersion && await isFeatureEnabled('membership_storefront_v2')) {
      return res.status(400).json({ message: 'Please accept the membership terms to continue.', code: 'terms_required' });
    }
    const hostId = tier.program.host_id;

    let current = await loadCurrentMembership(req.user.id, hostId);
    if (current && !hasAccessNow(current)) { // lapsed: clear it, then join afresh
      if (!(await endIfLapsed(res, current))) return;
      current = null;
    }
    // Seat cap: checked before any Razorpay call. Soft — whoever has already paid
    // (webhook, upgrade verify) is let in even if the last seats went meanwhile.
    if (!(current && current.tier_id === tier.id) && await tierIsFull(tier)) return res.status(409).json(FULL);
    if (current?.razorpay_subscription_id) {
      if (current.tier_id === tier.id && (normCadence(current.billing_cadence) || 'monthly') === cadence) {
        return res.status(409).json({ message: 'You are already on this tier.' });
      }
      await answerPlanChange(req, res, { current, tier, cadence, hostId, termsVersion });
      return;
    }

    const sub = await billing.startPaidSubscription({ tier, memberId: req.user.id, hostId, cadence, termsVersion, consent: consentValue(req) });
    res.status(201).json({ subscription_id: sub.id, key: await razorpayConfig.getKeyId(), cadence, price_inr: price });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships/renew-mandate ───────────────────────
// Undo a cancel, or pay with something else: a new mandate for the same tier and cycle, from
// the period end (at once if the last renewal failed). { host_id }. Works on a tier that is
// closed to new members, because they are already on it.
const renewMandate = async (req, res) => {
  try {
    const hostId = req.body?.host_id;
    if (!hostId) return res.status(400).json({ message: 'host_id is required' });
    const current = await loadCurrentMembership(req.user.id, hostId);
    const cadence = normCadence(current?.billing_cadence) || 'monthly';
    if (!current?.razorpay_subscription_id || !hasAccessNow(current) || !tierPriceFor(current.tier, cadence)) {
      return res.status(404).json({ message: 'No paid membership to renew. You can join again from the host’s page.' });
    }
    await answerPlanChange(req, res, { current, tier: current.tier, cadence, hostId });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships/subscription/sync ───────────────────
// On-return fallback when the webhook lags: fetch the subscription and activate if charged.
const syncPaidSubscription = async (req, res) => {
  try {
    const { subscription_id: subId } = req.body || {};
    if (!subId) return res.status(400).json({ message: 'subscription_id is required' });
    const rzpSub = await fetchSubscription(subId);
    if (rzpSub?.notes?.member_id !== req.user.id) return res.status(403).json({ message: 'Not your subscription.' });
    // Only a CHARGED subscription grants a tier. 'authenticated' is an approved mandate with
    // no money taken yet; the browser shows "confirming" and the webhook finishes it.
    const change = rzpSub.notes.change || null;
    let pending = false;
    if (['upgrade', 'period_end'].includes(change) && !rzpSub.current_end) {
      pending = !(await planChange.settlePlanChange({ rzpSub, req })).settled;
    } else if (rzpSub.status === 'active') {
      await billing.activateFromSubscription({ rzpSub });
    } else pending = true;
    const { data: sub } = await supabaseAdmin
      .from('community_membership_subscriptions').select('tier_id, status')
      .eq('razorpay_subscription_id', subId).maybeSingle();
    res.json({ membership: sub || null, pending, change });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/memberships/cancel ──────────────────────────────
// Cancel at cycle end (access continues until period end), or at once with now: true.
// { host_id, now? }.
const cancelSubscription = async (req, res) => {
  try {
    const hostId = req.body?.host_id;
    if (!hostId) return res.status(400).json({ message: 'host_id is required' });
    const r = await billing.cancelForMember({ memberId: req.user.id, hostId, now: req.body.now === true });
    if (!r.canceled) return res.status(404).json({ message: 'No active membership to cancel.' });
    res.json({ ok: true, ended: !!r.ended });
  } catch (error) { safeError(res, error); }
};

// Batch-load minimal public profile fields for a set of ids (never leak email/phone).
const loadProfiles = async (ids) => {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return {};
  const { data } = await supabaseAdmin
    .from('profiles').select('id, name, first_name, username, profile_image').in('id', uniq);
  return Object.fromEntries((data || []).map((p) => [p.id, p]));
};

// ── GET /api/memberships/members ──────────────────────────────
// Host dashboard: subscribers + MRR snapshot + status/tier counts.
const getHostMembers = async (req, res) => {
  try {
    const programId = await callerProgramId(req.user.id);
    if (!programId) return res.json({ members: [], mrr: 0, counts: {} });
    const { data: subs, error } = await supabaseAdmin
      .from('community_membership_subscriptions')
      .select('*, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(*)')
      .eq('host_id', req.user.id).order('started_at', { ascending: false });
    if (error) {
      if (isMissingTable(error)) return res.json({ members: [], mrr: 0, counts: {} });
      return safeError(res, error);
    }
    const profiles = await loadProfiles((subs || []).map((s) => s.member_id));
    const current = (subs || []).filter((s) => ['active', 'past_due'].includes(s.status) && hasAccessNow(s));
    // Money that recurs each month: a yearly member is a twelfth of the yearly price. People
    // who have cancelled will not pay again, so they are reported apart.
    const perMonth = (s) => {
      if (s.tier?.type !== 'paid') return 0;
      const c = normCadence(s.billing_cadence) || 'monthly';
      return (tierPriceFor(s.tier, c) || 0) / (c === 'annual' ? 12 : 1);
    };
    const sumOf = (list) => Math.round(list.reduce((sum, s) => sum + perMonth(s), 0));
    const mrr = sumOf(current.filter((s) => !s.cancel_at_period_end));
    const endingMrr = sumOf(current.filter((s) => s.cancel_at_period_end));
    const counts = (subs || []).reduce((acc, s) => { acc[s.status] = (acc[s.status] || 0) + 1; return acc; }, {});
    const members = (subs || []).map((s) => ({
      id: s.id, status: s.status, current_period_end: s.current_period_end, started_at: s.started_at,
      billing_cadence: s.billing_cadence || 'monthly', cancel_at_period_end: !!s.cancel_at_period_end,
      tier: s.tier ? { name: s.tier.name, type: s.tier.type, price_inr: s.tier.price_inr } : null,
      member: (() => { const p = profiles[s.member_id]; return p ? { name: p.first_name || p.name || 'Member', avatar_url: p.profile_image || null } : { name: 'Member', avatar_url: null }; })(),
    }));
    res.json({ members, mrr, ending_mrr: endingMrr, counts, member_count: current.length });
  } catch (error) { safeError(res, error); }
};

// One membership as its member sees it: the pass, the dates, and what is about to change.
const memberView = (s, { host, program, memberNo, tierNames = {}, renewsAt = null, pageClosed = false }) => ({
  renewal_inr: renewsAt, // what their own AutoPay charges; null = unknown, show the tier's price
  id: s.id, host_id: s.host_id, status: s.status,
  current_period_end: s.current_period_end, started_at: s.started_at,
  paid: !!s.razorpay_subscription_id,
  billing_cadence: s.billing_cadence || 'monthly',
  cancel_at_period_end: !!s.cancel_at_period_end,
  // Approved and waiting for the period end (v3.272).
  scheduled_change: s.pending_approved_at ? { tier_name: tierNames[s.pending_tier_id] || null, billing_cadence: s.pending_cadence || 'monthly' } : null,
  seat_no: s.seat_no || null,
  member_no: formatMemberNo(memberNo),
  pass_id: passId({ hostUsername: host?.username, tierName: s.tier?.name, memberNo }),
  host: host ? { name: host.name || host.username || 'Host', username: host.username, avatar_url: host.profile_image || null, ...(pageClosed && { page_closed: true }) } : null,
  program: program ? { name: program.name, pass_family: program.pass_family || null } : null,
  tier: s.tier ? publicTier(s.tier) : null,
});

// A host can change a tier's price; a member keeps the one they approved. Only for a running
// membership, and never a reason for the page to fail.
const ownPrice = async (s) => (s.razorpay_subscription_id && ['active', 'past_due'].includes(s.status)
  ? (await require('../services/razorpaySubscriptions').mandateAmount?.(s.razorpay_subscription_id)) ?? null : null);

// ── GET /api/memberships/my-subscriptions ─────────────────────
// Member surface: my memberships across hosts (tier, renewal, status) + cancel target.
const getMySubscriptions = async (req, res) => {
  try {
    // '*' throughout so v3.254/v3.255 columns (cadence, seat, cancel flag, pass style)
    // appear once applied and never break the read before.
    const { data: subs, error } = await supabaseAdmin
      .from('community_membership_subscriptions')
      .select('*, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(*)')
      .eq('member_id', req.user.id).order('started_at', { ascending: false });
    if (error) {
      if (isMissingTable(error)) return res.json({ subscriptions: [] });
      return safeError(res, error);
    }
    const hostIds = [...new Set((subs || []).map((s) => s.host_id).filter(Boolean))];
    const profiles = await loadProfiles(hostIds);
    const programs = {};
    const numbers = {};
    if (hostIds.length) {
      const { data: progs } = await supabaseAdmin
        .from('community_membership_programs').select('*').in('host_id', hostIds);
      (progs || []).forEach((p) => { programs[p.host_id] = p; });
      try {
        const { data: nums } = await supabaseAdmin
          .from('community_membership_numbers').select('host_id, member_no')
          .eq('member_id', req.user.id).in('host_id', hostIds);
        (nums || []).forEach((n) => { numbers[n.host_id] = n.member_no; });
      } catch (_) { /* v3.255 pending */ }
    }
    const waiting = [...new Set((subs || []).filter((s) => s.pending_approved_at).map((s) => s.pending_tier_id))];
    const tierNames = {};
    if (waiting.length) {
      const { data: next } = await supabaseAdmin.from('community_membership_tiers').select('id, name').in('id', waiting);
      (next || []).forEach((t) => { tierNames[t.id] = t.name; });
    }
    const amounts = await Promise.all((subs || []).map(ownPrice));
    const closed = await closedHosts();
    const subscriptions = (subs || []).map((s, i) => memberView(s, {
      renewsAt: amounts[i], host: profiles[s.host_id], program: programs[s.host_id], memberNo: numbers[s.host_id] || null, tierNames, pageClosed: closed.ids.has(s.host_id),
    }));
    res.json({ subscriptions });
  } catch (error) { safeError(res, error); }
};

// What a member may see of their own charge. Built field by field: the row also holds the
// host's commission, tax and payout.
const receiptView = (c, { host, tier }) => ({
  id: c.id, number: `MR-${String(c.id).slice(0, 8).toUpperCase()}`,
  paid_at: c.paid_at, amount: Number(c.customer_total) || 0, status: c.payment_status,
  kind: c.kind, tier_name: tier?.name || null, payment_id: c.razorpay_payment_id || null,
  billing_cadence: c.billing_cadence || null, period_start: c.period_start || null, period_end: c.period_end || null,
  collected_by: c.collected_by || null,
  host: host ? { name: host.name || host.username || 'Host', username: host.username } : null,
});

// ── GET /api/memberships/my/:username ─────────────────────────
// One membership, for its member: where they stand, what they have, their posts and receipts.
const getMyMembershipWith = async (req, res) => {
  try {
    const { data: host, error } = await supabaseAdmin.from('profiles').select('id, name, username, profile_image')
      .eq('username', String(req.params.username || '').toLowerCase().trim()).maybeSingle();
    if (error) return safeError(res, error);
    const none = () => res.status(404).json({ message: 'You have no membership with this host.' });
    if (!host) return none();
    const { data: subs, error: subErr } = await supabaseAdmin.from('community_membership_subscriptions')
      .select('*, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(*)')
      .eq('member_id', req.user.id).eq('host_id', host.id).order('started_at', { ascending: false });
    if (subErr) return safeError(res, subErr);
    const sub = (subs || []).find((s) => ['active', 'past_due'].includes(s.status)) || subs?.[0];
    if (!sub) return none();

    const { data: program } = await supabaseAdmin.from('community_membership_programs')
      .select('*, tiers:community_membership_tiers(*)').eq('host_id', host.id).maybeSingle();
    const tiers = program?.tiers || [];
    const open = ['active', 'past_due'].includes(sub.status) && hasAccessNow(sub);
    let posts = [];
    if (open) {
      try {
        const rows = await store.listAuthorPosts({ authorId: host.id, limit: 20 });
        posts = (await store.hydrateItems(rows, req.user.id))
          .filter((p) => p.audience && p.audience !== 'public' && !p.locked).slice(0, 5)
          .map((p) => ({ id: p.id, title: p.title || null, body: String(p.body || '').slice(0, 160), url: p.url, created_at: p.created_at }));
      } catch (_) { posts = []; }
    }
    const { data: charges, error: chargeErr } = await supabaseAdmin.from('membership_charges').select('*')
      .eq('member_id', req.user.id).eq('host_id', host.id).order('paid_at', { ascending: false }).limit(60);
    if (chargeErr && !isMissingTable(chargeErr)) return safeError(res, chargeErr);

    res.json({
      subscription: memberView(sub, {
        renewsAt: await ownPrice(sub), host, program, memberNo: await memberNumber(host.id, req.user.id),
        tierNames: Object.fromEntries(tiers.map((t) => [t.id, t.name])), pageClosed: (await closedHosts()).ids.has(host.id),
      }),
      open,
      benefits: open ? benefitsOf(tiers, sub.tier_id) : [],
      posts,
      receipts: (charges || []).map((c) => receiptView(c, { host, tier: tiers.find((t) => t.id === c.tier_id) })),
    });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/memberships/receipts/:id ─────────────────────────
const getReceipt = async (req, res) => {
  try {
    const { data: c, error } = await supabaseAdmin.from('membership_charges').select('*')
      .eq('id', req.params.id).eq('member_id', req.user.id).maybeSingle();
    if (error && error.code !== '22P02') return safeError(res, error); // 22P02 = not a uuid
    if (!c) return res.status(404).json({ message: 'Receipt not found.' });
    const [{ data: host }, { data: tier }] = await Promise.all([
      supabaseAdmin.from('profiles').select('name, username').eq('id', c.host_id).maybeSingle(),
      supabaseAdmin.from('community_membership_tiers').select('name').eq('id', c.tier_id).maybeSingle(),
    ]);
    res.set?.('Cache-Control', 'private, no-store');
    res.json({ receipt: receiptView(c, { host, tier }) });
  } catch (error) { safeError(res, error); }
};

module.exports = {
  getMyMembership, upsertProgram, addTier, updateTier, deleteTier, setPublished,
  getPublicSpace, joinFree, createPaidSubscription, syncPaidSubscription, cancelSubscription,
  renewMandate, getHostMembers, getMySubscriptions, getMyMembershipWith, getReceipt,
};
