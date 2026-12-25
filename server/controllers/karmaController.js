/**
 * karmaController.js — host karma, public leaderboard, admin karma.
 * Spec: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md
 *
 * Flags (both ship OFF, rows seeded disabled in v3.247):
 *   karma        host dashboard + admin views (the ledger fills either way)
 *   leaderboard  public /api/leaderboard (404 while off, like any unknown page)
 */
const { safeError } = require('../utils/httpError');
const { isFeatureEnabled } = require('../services/featureFlags');
const karma = require('../services/karma/karmaService');
const { audit } = require('../services/auditService');
const { reviewsOffHosts, isOff, withoutRating } = require('../services/hostReviews');

const SLUG = /^[a-z0-9-]{1,80}$/;
const cleanSlug = (s) => (s && SLUG.test(String(s)) ? String(s) : null);
const filterOf = (q) => ({
  period: karma.PERIODS.includes(q.period) ? q.period : '90d',
  profession: cleanSlug(q.profession),
  city: cleanSlug(q.city),
});

// GET /api/leaderboard?period=&profession=&city=
const getLeaderboard = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('leaderboard'))) return res.status(404).json({ message: 'Not found' });
    const board = await karma.getLeaderboard(filterOf(req.query));
    res.set('Cache-Control', 'public, max-age=300');
    // Reviews off: rank and karma stay, the rating and the badge earned from it are not shown.
    const off = await reviewsOffHosts();
    res.json({ ...board, hosts: board.hosts.map((h) => (isOff(off, h) ? withoutRating(h) : h)) });
  } catch (err) { safeError(res, err); }
};

// GET /api/leaderboard/me?… — the signed-in host's own rank on that board.
const getMyRank = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('leaderboard'))) return res.status(404).json({ message: 'Not found' });
    const board = await karma.getLeaderboard(filterOf(req.query), { includeIds: true });
    const i = board.hosts.findIndex((h) => h.id === req.user.id);
    if (i < 0) return res.json({ listed: false });
    const above = board.hosts[i - 1];
    res.json({
      listed: true,
      rank: i + 1,
      total: board.total,
      karma: board.hosts[i].karma,
      toNext: above ? above.karma - board.hosts[i].karma + 1 : 0,
    });
  } catch (err) { safeError(res, err); }
};

// GET /api/vendor/karma
const getMyKarma = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('karma'))) return res.status(404).json({ message: 'Not found' });
    res.json(await karma.getHostKarma(req.user.id));
  } catch (err) { safeError(res, err); }
};

// PUT /api/vendor/karma/leaderboard { listed: boolean }
const setMyListing = async (req, res) => {
  try {
    if (typeof req.body?.listed !== 'boolean') return res.status(400).json({ message: 'listed must be true or false' });
    await karma.setListed(req.user.id, req.body.listed);
    res.json({ ok: true, listed: req.body.listed });
  } catch (err) { safeError(res, err); }
};

// GET /api/admin/karma/:profileId?subject=host|guest
const adminGetKarma = async (req, res) => {
  try {
    const subject = req.query.subject === 'guest' ? 'guest' : 'host';
    res.json(await karma.getAdminKarma([req.params.profileId], subject) || {});
  } catch (err) { safeError(res, err); }
};

// POST /api/admin/karma/:profileId/adjust { subject, points, reason }
const adminAdjust = async (req, res) => {
  try {
    const row = await karma.adjust({
      profileId: req.params.profileId, subject: req.body?.subject,
      points: req.body?.points, reason: req.body?.reason, adminId: req.admin?.id || null,
    });
    await audit(req, {
      action: 'karma.adjust', resource_type: 'profile', resource_id: req.params.profileId,
      after: { subject: req.body?.subject, points: req.body?.points, reason: req.body?.reason },
    });
    res.status(201).json({ ok: true, id: row.id });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ message: err.message });
    safeError(res, err);
  }
};

// PATCH /api/admin/karma/support-threads/:id/conduct { conduct: 'abusive'|'frivolous'|'fraud'|null }
// The tag is the ONLY way a support conversation costs a guest karma (G11-G13).
const adminSetConduct = async (req, res) => {
  try {
    const conduct = req.body?.conduct ?? null;
    if (conduct !== null && !['abusive', 'frivolous', 'fraud'].includes(conduct)) {
      return res.status(400).json({ message: 'conduct must be abusive, frivolous, fraud or null' });
    }
    const { supabaseAdmin } = require('../config/supabase');
    const { data, error } = await supabaseAdmin.from('support_threads')
      .update({ conduct }).eq('id', req.params.id).eq('participant_type', 'guest').select('id, conduct').maybeSingle();
    if (error) return safeError(res, error);
    if (!data) return res.status(404).json({ message: 'Guest support thread not found' });
    await audit(req, { action: 'karma.conduct', resource_type: 'support_thread', resource_id: data.id, after: { conduct } });
    // Apply now rather than at the next hourly run.
    require('../services/karma/karmaReconcile').run().catch((e) => console.error('karma reconcile after conduct:', e.message));
    res.json({ ok: true, conduct: data.conduct });
  } catch (err) { safeError(res, err); }
};

module.exports = { getLeaderboard, getMyRank, getMyKarma, setMyListing, adminGetKarma, adminAdjust, adminSetConduct };
