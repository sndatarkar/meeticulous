/**
 * vendorController.js
 * Vendor-specific dashboard operations:
 *   - Transactions list
 *   - Payout / withdrawal requests
 *   - Service soft-disable/enable
 */
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const platformConfig = require('../services/platformConfig');
const { formatInr } = require('../utils/bookingEmailExtras');
const { computeSettlementBalance } = require('../services/settlementService');
const { sanitizeLikeTerm } = require('../utils/searchSanitize');
const { canActivateMore, canAddFreeService } = require('../middleware/planMiddleware');
const { parseListRange } = require('../utils/pagination');
const { redactBookingContact } = require('../lib/contactVisibility');
const { withPayoutDue } = require('../lib/hostPayoutDue');
const planService = require('../services/planService');

// ─── TRANSACTIONS ─────────────────────────────────────────────────────────────

// GET /api/vendor/transactions?page=1&limit=20&search=&status=&sort=desc&dateFrom=&dateTo=
const getTransactions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = '',
      status = '',
      sort = 'desc',
      dateFrom = '',
      dateTo = '',
    } = req.query;

    // Capped: an uncapped limit let one call pull a host's whole history (F2).
    const pageSize = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const from = (Math.max(1, parseInt(page) || 1) - 1) * pageSize;
    const to   = from + pageSize - 1;

    // Vendors only see PAID bookings here too — an unpaid/pending booking is a
    // lead, visible to Admin only, not the vendor's transaction history. This
    // is a hard filter; there is intentionally no client-overridable
    // payment_status param (that was the leak). `status` (booking lifecycle:
    // confirmed/completed/cancelled) may still narrow within paid bookings.
    let query = supabaseAdmin
      .from('bookings')
      .select('*, services(title, price, duration, meeting_mode)', { count: 'exact' })
      .eq('host_id', req.user.id)
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: sort === 'asc' })
      .range(from, to);

    if (status) query = query.eq('status', status);
    // Optional date-range narrowing on the transaction (payment) date. Both
    // bounds are independent ISO timestamps; either may be omitted.
    if (dateFrom) query = query.gte('created_at', dateFrom);
    if (dateTo)   query = query.lte('created_at', dateTo);
    // Sanitize before interpolating into the PostgREST or() grammar — a raw
    // term with commas/parens/wildcards could break out of its condition
    // (filter injection). Skip the filter entirely if nothing usable remains.
    const safeSearch = sanitizeLikeTerm(search);
    if (safeSearch) {
      query = query.or(
        `guest_name.ilike.%${safeSearch}%,guest_email.ilike.%${safeSearch}%`
      );
    }

    const { data, error, count } = await query;
    if (error) return safeError(res, error);

    // Same guest-phone rule as the bookings list (contactVisibility): hidden
    // until 15 min before the session. Plan resolved once for the whole page.
    const { data: host } = await supabaseAdmin
      .from('profiles').select('plan, plan_expires_at').eq('id', req.user.id).single();
    const hostPlan = planService.resolveVendorPlan(host || {});
    const now = Date.now();
    const rows = (data || []).map((b) => redactBookingContact(withPayoutDue(b), { role: 'host', plan: hostPlan }, now));

    res.json({ data: rows, total: count || 0, page: Math.max(1, parseInt(page) || 1), limit: pageSize });
  } catch (error) {
    safeError(res, error);
  }
};

// ─── PAYOUTS ──────────────────────────────────────────────────────────────────

// GET /api/vendor/payout/balance
const getPayoutBalance = async (req, res) => {
  try {
    const hostId = req.user.id;
    const { clearingDays } = await platformConfig.getConfig();
    const balance = await computeSettlementBalance(hostId, clearingDays);

    // A payout requires approved KYC (requestPayout enforces it). Until then matured
    // funds are HELD, not withdrawable — surface them as `heldForKyc` with available=0
    // so the UI never offers a withdraw the API will 403. This matters once a host can
    // take paid bookings BEFORE KYC (paid_booking_without_pan): the money accrues and
    // waits for verification instead of looking spendable.
    const { data: kyc } = await supabaseAdmin
      .from('kyc_submissions')
      .select('status')
      .eq('user_id', hostId)
      .maybeSingle();
    const kycApproved = kyc?.status === 'approved';
    if (!kycApproved && balance.available > 0) {
      return res.json({ ...balance, available: 0, heldForKyc: balance.available, payoutsBlocked: true });
    }
    return res.json({ ...balance, heldForKyc: 0, payoutsBlocked: !kycApproved });
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/vendor/payout/requests
const getPayoutRequests = async (req, res) => {
  try {
    // Safety ceiling — payout history is small per host, but cap it so the
    // endpoint can never return an unbounded array. Bare-array shape unchanged.
    const { from, to } = parseListRange(req.query);
    const { data, error } = await supabaseAdmin
      .from('payout_requests')
      .select('*')
      .eq('host_id', req.user.id)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) return safeError(res, error);
    res.json(data || []);
  } catch (error) {
    safeError(res, error);
  }
};

// POST /api/vendor/payout/request
const requestPayout = async (req, res) => {
  try {
    const { amount, notes } = req.body;
    const hostId = req.user.id;

    if (!amount || isNaN(amount) || parseFloat(amount) < 1) {
      return res.status(400).json({ message: 'Minimum withdrawal amount is ₹1' });
    }

    // KYC gate (server-side, v3.77): the client already hides withdrawal behind
    // approved KYC (Payouts.jsx), but the API must enforce it too — a direct call
    // otherwise bypasses identity verification (and could drain referral cash).
    const { data: kyc } = await supabaseAdmin
      .from('kyc_submissions').select('status').eq('user_id', hostId).maybeSingle();
    if (!kyc || kyc.status !== 'approved') {
      return res.status(403).json({ message: 'Complete KYC verification before requesting a payout.' });
    }

    const { clearingDays } = await platformConfig.getConfig();
    const { available } = await computeSettlementBalance(hostId, clearingDays);

    if (parseFloat(amount) > available) {
      return res.status(400).json({
        message: `Cannot exceed available balance of ${formatInr(Math.round(available))}`,
      });
    }

    const { data, error } = await supabaseAdmin
      .from('payout_requests')
      .insert({
        host_id: hostId,
        amount: parseFloat(amount),
        notes: notes || '',
        status: 'pending',
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      // TOCTOU guard: the partial unique index (v3.16) rejects a second concurrent
      // open request for the same host — so even if two requests both pass the
      // available-balance check above, only one row is created.
      if (error.code === '23505' || /duplicate key|unique constraint/i.test(error.message || '')) {
        return res.status(409).json({
          message: 'You already have a payout request in progress. Please wait for it to be processed.',
        });
      }
      return safeError(res, error);
    }
    res.status(201).json(data);
  } catch (error) {
    safeError(res, error);
  }
};

// ─── SERVICE TOGGLE ───────────────────────────────────────────────────────────

// PUT /api/vendor/services/:id/toggle
const toggleService = async (req, res) => {
  try {
    // Fetch current status
    const { data: service, error: fetchError } = await supabaseAdmin
      .from('services')
      .select('id, is_active, host_id, price')
      .eq('id', req.params.id)
      .eq('host_id', req.user.id)
      .single();

    if (fetchError || !service) {
      return res.status(404).json({ message: 'Service not found' });
    }

    // P1-1: activating (inactive→active) must respect the plan's active-service cap.
    if (!service.is_active) {
      const gate = await canActivateMore(req.user.id, 'services');
      if (!gate.ok) return res.status(gate.status).json({ message: gate.message, upgrade_required: true });
      // Audit B / F7: a ₹0 service entering the active set also counts against
      // limits.free_services, same as the host / service-controller paths.
      if (Number(service.price ?? 0) === 0) {
        const freeGate = await canAddFreeService(req.user.id, { excludeId: req.params.id });
        if (!freeGate.ok) return res.status(freeGate.status).json({ message: freeGate.message, upgrade_required: true });
      }
    }

    const { data, error } = await supabaseAdmin
      .from('services')
      .update({
        is_active: !service.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('host_id', req.user.id)
      .select()
      .single();

    if (error) return safeError(res, error);
    res.json(data);
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/vendor/withholding?from&to
// Host's own TDS (194-O) + TCS (§52) certificate data for a period. PAN is masked
// (the host knows their own PAN; no need to decrypt into the response).
const getMyWithholding = async (req, res) => {
  try {
    const hostId = req.user.id;
    const { from, to } = req.query;
    const { buildWithholdingReport } = require('../services/withholdingReportService');
    const rows = await buildWithholdingReport({ from, to, hostId, revealPan: false });
    const mine = rows[0] || {
      host_id: hostId, grossSales: 0, tds: 0, tcs: 0, bookings: 0, pan: null, name: null,
    };
    res.json({ from: from || null, to: to || null, ...mine });
  } catch (error) {
    safeError(res, error);
  }
};

// Stamp the first time a host shares/copies their public booking link — the
// activation funnel's "shared" signal (host_activation view reads
// profiles.first_shared_at). Idempotent: only sets it if still null, so the
// timestamp is the FIRST share. Fire-and-forget from the client; never blocks
// the share UX. Schema-fallback safe (no-op if the column isn't there yet).
const markLinkShared = async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('profiles')
      .update({ first_shared_at: new Date().toISOString() })
      .eq('id', req.user.id)
      .is('first_shared_at', null);
    if (error && !/column .*first_shared_at.* does not exist/i.test(error.message || '')) {
      return safeError(res, error);
    }
    res.json({ ok: true });
  } catch (error) {
    safeError(res, error);
  }
};

// GET /api/vendor/account-manager — the host's assigned account manager, if any.
// Admins assign one via Host 360 (profiles.account_manager_id); this surfaces that
// contact to the host. Returns { account_manager: null } when unassigned, inactive,
// or if the Host-360 schema isn't present yet (schema-fallback per migration policy).
const getMyAccountManager = async (req, res) => {
  try {
    const { data: profile, error: pErr } = await supabaseAdmin
      .from('profiles')
      .select('account_manager_id')
      .eq('id', req.user.id)
      .maybeSingle();
    if (pErr) {
      if (/account_manager_id.*does not exist/i.test(pErr.message || '')) {
        return res.json({ account_manager: null });
      }
      return safeError(res, pErr);
    }
    if (!profile?.account_manager_id) return res.json({ account_manager: null });

    const { data: am, error: aErr } = await supabaseAdmin
      .from('account_managers')
      .select('name, email, phone, is_active')
      .eq('id', profile.account_manager_id)
      .maybeSingle();
    if (aErr) {
      if (/relation .*account_managers.* does not exist/i.test(aErr.message || '')) {
        return res.json({ account_manager: null });
      }
      return safeError(res, aErr);
    }
    if (!am || am.is_active === false) return res.json({ account_manager: null });

    res.json({ account_manager: { name: am.name, email: am.email || null, phone: am.phone || null } });
  } catch (error) {
    safeError(res, error);
  }
};

module.exports = {
  getTransactions,
  getPayoutBalance,
  getPayoutRequests,
  requestPayout,
  toggleService,
  getMyWithholding,
  markLinkShared,
  getMyAccountManager,
};
