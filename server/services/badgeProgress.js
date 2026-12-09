/**
 * badgeProgress.js — turns badge rules + a host's metric snapshot into plain
 * words for the host dashboard: what each badge needs and how close they are.
 * Pure (no DB): the controller loads the data, this shapes it.
 */

const NEEDS_IMPROVEMENT = 'needs-improvement';

// How a rule on each field reads to a host. `count` fields get a progress bar;
// `flag` fields (0/1 facts) read as a single step; `label` names the number.
const FIELDS = {
  completed_bookings:      { kind: 'count', label: 'completed bookings' },
  repeat_customers:        { kind: 'count', label: 'guests who booked you again' },
  account_age_days:        { kind: 'count', label: 'days on Meeticulous' },
  guest_five_star_reviews: { kind: 'count', label: 'five-star reviews' },
  guest_review_count:      { kind: 'count', label: 'guest reviews' },
  guest_avg_rating:        { kind: 'rating', label: 'average rating' },
  recent_review_count:     { kind: 'count', label: 'recent reviews' },
  recent_avg_rating:       { kind: 'rating', label: `average of your last 10 reviews` },
  host_cancellations_90d:  { kind: 'count', label: 'bookings you cancelled in the last 90 days' },
  has_custom_domain_email: { kind: 'flag', label: 'Verify an email on your own business domain' },
  featured_testimonial:    { kind: 'flag', label: 'Get your review of Meeticulous featured on our testimonials page' },
  has_google_identity:     { kind: 'flag', label: 'Sign in with Google' },
  linkedin_verified:       { kind: 'flag', label: 'Verify your LinkedIn' },
  is_founding_member:      { kind: 'flag', label: 'Be one of the first 100 Pro members' },
};

const OPS = {
  '=': (a, b) => a === b, '>': (a, b) => a > b, '<': (a, b) => a < b,
  '>=': (a, b) => a >= b, '<=': (a, b) => a <= b,
};

/** One rule → a progress step, or null when it isn't worth showing. */
const describeRule = (rule, snap) => {
  const f = FIELDS[rule.field];
  const target = Number(rule.value);
  const raw = snap ? snap[rule.field] : undefined;
  const known = raw !== undefined && raw !== null;
  const current = known ? Number(raw) : null;
  const met = known && !!OPS[rule.operator]?.(current, target);
  // An upper bound ("under 730 days") is a hand-over to a bigger badge, not a goal.
  if (rule.operator === '<' || rule.operator === '<=') {
    if (rule.field !== 'recent_avg_rating') return null;
  }
  if (!f) return { label: rule.field, met, current, target, kind: 'flag' };
  if (f.kind === 'flag') return { label: f.label, met, kind: 'flag' };
  if (rule.operator === '=' && target === 0) {
    return { label: `No ${f.label}`, met, current, target: 0, kind: 'zero' };
  }
  return { label: f.label, met, current, target, kind: f.kind };
};

/**
 * Needs Improvement: say exactly what triggered it and how it clears.
 * Only called for a host who holds it.
 */
const clearSteps = (snap, { recentReviews = 10, windowDays = 90 } = {}) => {
  const steps = [];
  const n = Number(snap?.recent_review_count) || 0;
  const avg = Number(snap?.recent_avg_rating) || 0;
  const cancels = Number(snap?.host_cancellations_90d) || 0;
  if (n >= 5 && avg < 3) {
    steps.push(`Your last ${n} reviews average ${avg.toFixed(1)} stars. It clears when that average reaches 3. `
      + `Only your latest ${recentReviews} reviews count, so each good review pushes an old one out.`);
  }
  if (cancels >= 3) {
    steps.push(`You cancelled ${cancels} bookings in the last ${windowDays} days. It clears when that is under 3. `
      + `Each cancellation stops counting ${windowDays} days after it happened.`);
  }
  return steps;
};

/**
 * Build the host's badge list.
 * @param badges  active badges (id, slug, name, description, image_url, badge_type, is_negative, rule_logic)
 * @param rulesByBadge Map badge_id → rules[]
 * @param held    Map badge_id → { assigned_at }
 * @param snap    the host's metric snapshot (may be null)
 */
const buildHostBadges = ({ badges, rulesByBadge, held, snap, opts }) => {
  const out = [];
  for (const b of badges) {
    const earned = held.has(b.id);
    // Admin-only negative badges never reach the host. Needs Improvement is not a
    // goal, so it only appears while the host holds it.
    if (b.is_negative) continue;
    if (b.slug === NEEDS_IMPROVEMENT && !earned) continue;

    const item = {
      id: b.id, slug: b.slug, name: b.name, description: b.description || '',
      image_url: b.image_url || '', earned, assigned_at: earned ? held.get(b.id).assigned_at : null,
      manual: b.badge_type !== 'automatic',
      // Which flow the badge page's Earn button runs (v3.240); null = no button.
      earn_action: b.earn_action || null,
      warning: b.slug === NEEDS_IMPROVEMENT,
      steps: [],
    };
    if (item.warning) {
      item.clear = clearSteps(snap, opts);
    } else if (!item.manual) {
      item.steps = (rulesByBadge.get(b.id) || []).map((r) => describeRule(r, snap)).filter(Boolean);
    }
    out.push(item);
  }
  // Warning first, then earned, then closest to earning.
  const done = (i) => (i.steps.length ? i.steps.filter((s) => s.met).length / i.steps.length : 0);
  const rank = (i) => (i.warning ? 0 : i.earned ? 1 : i.manual ? 3 : 2);
  return out.sort((a, b) => rank(a) - rank(b) || done(b) - done(a) || a.name.localeCompare(b.name));
};

module.exports = { buildHostBadges, describeRule, clearSteps, NEEDS_IMPROVEMENT, FIELDS };
