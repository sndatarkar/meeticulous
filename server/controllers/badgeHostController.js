// Host's own badges for the dashboard (Grow → Badges): what they hold, what
// each automatic badge needs and how close they are, and — when they hold
// Needs Improvement — exactly what triggered it and how it clears.
//
// Badges v2 adds the business-email flow behind the Business Email Verified
// badge: the host proves an address on their own domain with a 6-character
// code. It is never a login and never creates an account (v3.240).
const dns = require('dns').promises;
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const badgeEngine = require('../services/badgeEngine');
const { buildHostBadges } = require('../services/badgeProgress');
const otpStore = require('../utils/otpStore');
const sendEmail = require('../utils/sendEmail');

const OTP_TYPE = 'business_email';
const BADGE_SLUG = 'custom-domain-email';
const RESEND_SECONDS = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[A-Z0-9]{6}$/;
const isMissingColumn = (err) => /Could not find the|column.*does not exist/i.test(err?.message || '');

const normalizeEmail = (e) => String(e || '').trim().toLowerCase();
const domainOf = (e) => String(e || '').split('@')[1] || '';

// Active badges incl. earn_action; before v3.240 the column is missing → read without it.
const loadActiveBadges = async () => {
  const cols = 'id, slug, name, description, image_url, badge_type, is_negative, rule_logic';
  const q = await supabaseAdmin.from('badges').select(`${cols}, earn_action`).eq('status', 'active');
  if (q.error && isMissingColumn(q.error)) return supabaseAdmin.from('badges').select(cols).eq('status', 'active');
  return q;
};

// The verified business domain shown on the badge page (null when none / pre-v3.240).
const loadBusinessDomain = async (hostId) => {
  const { data, error } = await supabaseAdmin.from('profiles')
    .select('business_email, business_email_verified_at').eq('id', hostId).maybeSingle();
  if (error || !data?.business_email_verified_at) return null;
  return domainOf(data.business_email) || null;
};

const getMyBadges = async (req, res) => {
  try {
    const hostId = req.user.id;
    const [badgesQ, awardsQ, snaps, businessDomain] = await Promise.all([
      loadActiveBadges(),
      supabaseAdmin.from('vendor_badges').select('badge_id, assigned_at')
        .eq('vendor_id', hostId).is('revoked_at', null),
      badgeEngine.loadSnapshots([hostId]),
      loadBusinessDomain(hostId),
    ]);
    if (badgesQ.error) return safeError(res, badgesQ.error);
    if (awardsQ.error) return safeError(res, awardsQ.error);
    const badges = badgesQ.data || [];

    const { data: rules, error: rErr } = badges.length
      ? await supabaseAdmin.from('badge_rules').select('badge_id, field, operator, value, group_id')
        .in('badge_id', badges.map((b) => b.id))
      : { data: [], error: null };
    if (rErr) return safeError(res, rErr);

    const rulesByBadge = new Map();
    for (const r of rules || []) {
      if (!rulesByBadge.has(r.badge_id)) rulesByBadge.set(r.badge_id, []);
      rulesByBadge.get(r.badge_id).push(r);
    }
    const held = new Map((awardsQ.data || []).map((a) => [a.badge_id, a]));

    res.json({
      business_domain: businessDomain,
      badges: buildHostBadges({
        badges, rulesByBadge, held, snap: (snaps || [])[0] || null,
        opts: { recentReviews: badgeEngine.RECENT_REVIEWS, windowDays: badgeEngine.HOST_CANCEL_WINDOW_DAYS },
      }),
    });
  } catch (err) {
    safeError(res, err);
  }
};

/**
 * Why an address can't be used, or null. Free-mail domains are refused (same
 * list the engine uses), and so is a domain that can't receive mail. A DNS
 * outage on our side must not block a real host, so only a definite
 * "no such domain / no MX" refuses.
 */
const emailProblem = async (email) => {
  if (!EMAIL_RE.test(email) || email.length > 254) return { code: 'invalid', message: "That doesn't look like an email address." };
  if (!badgeEngine.isCustomDomainEmail(email)) {
    return { code: 'free_domain', message: `${domainOf(email)} is a personal address. Use the one on your business domain.` };
  }
  try {
    const mx = await dns.resolveMx(domainOf(email));
    if (!mx || mx.length === 0) return { code: 'no_mx', message: `${domainOf(email)} can't receive email. Check the spelling.` };
  } catch (e) {
    if (['ENOTFOUND', 'ENODATA'].includes(e.code)) {
      return { code: 'no_mx', message: `${domainOf(email)} can't receive email. Check the spelling.` };
    }
  }
  return null;
};

const codeEmail = (code) => {
  const spaced = `${code.slice(0, 2)} ${code.slice(2, 4)} ${code.slice(4)}`;
  return {
    subject: `${code} is your Meeticulous verification code`,
    text: `Your code is ${code}. It expires in 10 minutes. You asked to verify this address for the Business Email Verified badge on Meeticulous. If that wasn't you, ignore this email.`,
    html: `<div style="font-family:Poppins,Arial,sans-serif;background:#FFF7F9;padding:32px 16px">
  <div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:24px;padding:32px;color:#2B0A14">
    <p style="margin:0 0 8px;font-size:15px">Your verification code</p>
    <p style="margin:0 0 20px;font-size:36px;font-weight:700;letter-spacing:6px;color:#960D32">${spaced}</p>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.6">Type it on the badge page to earn <b>Business Email Verified</b>. It expires in 10 minutes.</p>
    <p style="margin:0;font-size:13px;color:#8C716D;line-height:1.6">You don't need an account for this, and it doesn't change how you sign in. If you didn't ask for it, ignore this email.</p>
  </div>
</div>`,
  };
};

// POST /api/vendor/badges/business-email/send  { email }
const sendBusinessEmailCode = async (req, res) => {
  try {
    const hostId = req.user.id;
    const email = normalizeEmail(req.body?.email);
    const problem = await emailProblem(email);
    if (problem) return res.status(400).json(problem);

    const { data: owner, error: oErr } = await supabaseAdmin.from('profiles').select('id')
      .eq('business_email', email).not('business_email_verified_at', 'is', null)
      .neq('id', hostId).maybeSingle();
    if (oErr && !isMissingColumn(oErr)) return safeError(res, oErr);
    if (owner) return res.status(409).json({ code: 'taken', message: 'Another host has already verified this address.' });

    const code = otpStore.generateAlnum();
    const stored = await otpStore.set(email, code, OTP_TYPE);
    if (stored && stored.ok === false) return res.status(429).json({ code: 'rate_limited', message: stored.reason });

    try {
      await sendEmail({ to: email, ...codeEmail(code) });
    } catch (e) {
      console.error('business-email send failed:', e.message);
      return res.status(502).json({ code: 'send_failed', message: "We couldn't send the email. Try again in a minute." });
    }
    res.json({ sent: true, resend_in: RESEND_SECONDS });
  } catch (err) {
    safeError(res, err);
  }
};

// POST /api/vendor/badges/business-email/verify  { email, code }
const verifyBusinessEmailCode = async (req, res) => {
  try {
    const hostId = req.user.id;
    const email = normalizeEmail(req.body?.email);
    // Case never matters to the host: codes are stored upper-case.
    const code = String(req.body?.code || '').replace(/[\s-]/g, '').toUpperCase();
    if (!EMAIL_RE.test(email) || !CODE_RE.test(code)) {
      return res.status(400).json({ code: 'bad_request', message: 'Enter the 6-character code.' });
    }

    const result = await otpStore.verify(email, code, OTP_TYPE);
    if (!result.valid) return res.status(400).json({ code: 'bad_code', message: result.reason });

    const { error: uErr } = await supabaseAdmin.from('profiles')
      .update({ business_email: email, business_email_verified_at: new Date().toISOString() })
      .eq('id', hostId);
    if (uErr) {
      if (uErr.code === '23505') return res.status(409).json({ code: 'taken', message: 'Another host has already verified this address.' });
      return safeError(res, uErr);
    }

    // Award now (as Google login does); the hourly engine pass reconciles anyway.
    try { await badgeEngine.evaluate({ vendorIds: [hostId] }); } catch (e) {
      console.error('business-email badge evaluate failed (non-fatal):', e.message);
    }
    const { data: badge } = await supabaseAdmin.from('badges').select('id').eq('slug', BADGE_SLUG).maybeSingle();
    const { data: award } = badge
      ? await supabaseAdmin.from('vendor_badges').select('assigned_at')
        .eq('vendor_id', hostId).eq('badge_id', badge.id).is('revoked_at', null).maybeSingle()
      : { data: null };

    res.json({ verified: true, domain: domainOf(email), earned: !!award, assigned_at: award?.assigned_at || null });
  } catch (err) {
    safeError(res, err);
  }
};

module.exports = { getMyBadges, sendBusinessEmailCode, verifyBusinessEmailCode, emailProblem, codeEmail, OTP_TYPE };
