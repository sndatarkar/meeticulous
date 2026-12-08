/**
 * badgeNotify.js — tell hosts when the badge engine changes their badges.
 *
 *   earned a badge          → in-app note
 *   got Needs Improvement   → in-app note + email (it shows on their public page,
 *                             so they must never find out from a guest)
 *   Needs Improvement clear → in-app note; the earlier warning note is resolved
 *   lost any other badge    → nothing (e.g. "1 Year" hands over to "2 Years")
 *
 * Called by badgeEngine.evaluate after its writes. Never throws.
 */

const { supabaseAdmin } = require('../config/supabase');
const { inAppNotify, resolveInApp } = require('../utils/inAppNotify');
const { NEEDS_IMPROVEMENT } = require('./badgeProgress');

const LINK = '/dashboard/grow/badges';
const EARNED = 'BADGE_EARNED';
const WARNED = 'BADGE_NEEDS_IMPROVEMENT';
const CLEARED = 'BADGE_NEEDS_IMPROVEMENT_CLEARED';
const day = () => new Date().toISOString().slice(0, 10);

async function notifyBadgeChanges({ awarded = [], revoked = [] } = {}) {
  for (const { vendorId, badge } of awarded) {
    if (badge.slug === NEEDS_IMPROVEMENT) {
      inAppNotify({
        userId: vendorId, role: 'host', type: WARNED, link: LINK,
        title: 'Your page shows a Needs Improvement badge',
        body: 'It clears on its own as your reviews and cancellations improve. See what triggered it.',
        dedupeKey: `badge:${badge.id}:${day()}`,
      });
      continue;
    }
    inAppNotify({
      userId: vendorId, role: 'host', type: EARNED, link: LINK,
      title: `You earned the ${badge.name} badge`,
      body: 'It now shows on your public page.',
      data: { badge_id: badge.id, image_url: badge.image_url || null },
      dedupeKey: `badge:${badge.id}:${day()}`,
    });
  }

  for (const { vendorId, badge } of revoked) {
    if (badge.slug !== NEEDS_IMPROVEMENT) continue;
    resolveInApp({ userId: vendorId, type: WARNED });
    inAppNotify({
      userId: vendorId, role: 'host', type: CLEARED, link: LINK,
      title: 'Needs Improvement is gone from your page',
      body: 'Your recent reviews and cancellations are back on track.',
      dedupeKey: `badge-clear:${badge.id}:${day()}`,
    });
  }

  // Email only the warning, through the engine (template BADGE_NEEDS_IMPROVEMENT
  // in config/emailTemplates.js). One read for every host who needs it.
  const warnIds = awarded.filter((a) => a.badge.slug === NEEDS_IMPROVEMENT).map((a) => a.vendorId);
  if (!warnIds.length) return;
  const { data: hosts, error } = await supabaseAdmin.from('profiles').select('id, name, email, username').in('id', warnIds);
  if (error) { console.error('badge notify: host read failed:', error.message); return; }
  const NotificationEngine = require('./notificationEngine');
  for (const h of hosts || []) {
    if (!h.email) continue;
    await NotificationEngine.send({
      event: WARNED,
      data: {
        email: h.email,
        emailUser: { name: h.name, email: h.email, username: h.username },
        recipientUserId: h.id,
        dedupeKey: `badge-ni:${h.id}:${day()}`,
      },
    }).catch((e) => console.error('badge notify: email failed for', h.id, e.message));
  }
}

module.exports = { notifyBadgeChanges, LINK, EARNED, WARNED, CLEARED };
