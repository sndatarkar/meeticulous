// Host's own badges for the dashboard (Grow → Badges): what they hold, what
// each automatic badge needs and how close they are, and — when they hold
// Needs Improvement — exactly what triggered it and how it clears.
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const badgeEngine = require('../services/badgeEngine');
const { buildHostBadges } = require('../services/badgeProgress');

const getMyBadges = async (req, res) => {
  try {
    const hostId = req.user.id;
    const [badgesQ, awardsQ, snaps] = await Promise.all([
      supabaseAdmin.from('badges')
        .select('id, slug, name, description, image_url, badge_type, is_negative, rule_logic')
        .eq('status', 'active'),
      supabaseAdmin.from('vendor_badges').select('badge_id, assigned_at')
        .eq('vendor_id', hostId).is('revoked_at', null),
      badgeEngine.loadSnapshots([hostId]),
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
      badges: buildHostBadges({
        badges, rulesByBadge, held, snap: (snaps || [])[0] || null,
        opts: { recentReviews: badgeEngine.RECENT_REVIEWS, windowDays: badgeEngine.HOST_CANCEL_WINDOW_DAYS },
      }),
    });
  } catch (err) {
    safeError(res, err);
  }
};

module.exports = { getMyBadges };
