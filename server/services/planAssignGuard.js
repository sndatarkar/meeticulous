'use strict';
/**
 * planAssignGuard.js — checks an admin plan assignment before it is written
 * (host plans audit F18). Shared by planAdminController.assignPlan and
 * host360Controller.assignHostPlan so both doors apply the same rules:
 *  - a hidden (inactive) paid tier, e.g. Supreme, needs a super admin ('*');
 *  - Starter over a live mandate (active / pending / authenticated) is refused:
 *    the next charge would re-grant Pro.
 */
const { isFreeSlug } = require('./planService');
const { FOUNDING_SLUG } = require('./foundingSpots');

const LIVE_MANDATE = new Set(['active', 'pending', 'authenticated']);

function checkPlanAssignment({ admin, plan, profile }) {
  const free = isFreeSlug(plan?.slug);
  // Founding Pro's row is archived only so it never shows as self-serve; it is a
  // live offer until the first 100 hosts (founder 2026-12-18), not a hidden tier.
  const hidden = plan?.active === false && !free && plan?.slug !== FOUNDING_SLUG;
  if (hidden && !(admin?.permissions || []).includes('*')) {
    return { ok: false, status: 403, message: `Only a super admin can assign ${plan.name}.` };
  }
  // Any state in which Razorpay can still charge: active, a renewal in retry
  // ('pending'), or an authorised mandate awaiting its first charge.
  if (free && LIVE_MANDATE.has(profile?.subscription_status) && profile?.razorpay_subscription_id) {
    return { ok: false, status: 409, message: 'This host has a live Pro mandate. Cancel it first, or it will re-grant Pro at the next charge.' };
  }
  return { ok: true };
}

module.exports = { checkPlanAssignment };
