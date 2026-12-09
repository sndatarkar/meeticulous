// "Go Pro" intent from a public pricing CTA (/become-a-host?plan=premium).
// Stashed in sessionStorage so it survives the same-tab Google / LinkedIn OAuth
// round-trip and onboarding; ProtectedRoute sends the host from /dashboard to
// the upgrade page once they're through, and UpgradePlan clears it.
// Only PRESELECTS a plan — price always comes from the server.
import { PREMIUM_PLAN } from '../data/plans';

const KEY = 'mt_plan_intent';
const ALLOWED = new Set([PREMIUM_PLAN.slug]);

export const validPlan = (p) => (ALLOWED.has(p) ? p : null);

export const upgradePath = (plan) => `/dashboard/upgrade?plan=${plan}`;

export function savePlanIntent(plan) {
  const p = validPlan(plan);
  if (!p) return;
  try { sessionStorage.setItem(KEY, p); } catch { /* storage blocked */ }
}

export function peekPlanIntent() {
  try { return validPlan(sessionStorage.getItem(KEY)); } catch { return null; }
}

export function clearPlanIntent() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage blocked */ }
}
