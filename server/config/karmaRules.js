/**
 * karmaRules.js — the ONE place karma values live.
 * Canonical table: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md
 * Appendix A (agreed by the founder 2026-12-11). Change a value there and here together.
 *
 * Changing a value affects new awards only; rows already in karma_events keep the
 * points they were given (no retroactive recalculation).
 *
 * cap: { n, per: 'day' } — at most n karma-earning rows per person per IST day for
 * that rule; extra rows are still written with points 0 / capped=true so admins can
 * see farming.
 */

const RULES = {
  // ── Host: serving guests ──
  H1:  { subject: 'host', points: 10,  cap: { n: 20, per: 'day' }, label: 'Paid booking completed' },
  H2:  { subject: 'host', points: 4,   cap: { n: 10, per: 'day' }, label: 'Free booking completed' },
  H3:  { subject: 'host', points: 5,   label: 'Repeat guest' },
  H4:  { subject: 'host', points: 2,   label: "A new guest's first booking" },
  H5:  { subject: 'host', points: 10,  label: 'Active month' },
  H6:  { subject: 'host', points: 20,  label: '4-week booking streak' },
  // ── Host: reviews ──
  H7:  { subject: 'host', points: 15,  label: '5★ review' },
  H8:  { subject: 'host', points: 8,   label: '4★ review' },
  H9:  { subject: 'host', points: 0,   label: '3★ review' },
  H10: { subject: 'host', points: -5,  label: '2★ review' },
  H11: { subject: 'host', points: -10, label: '1★ review' },
  H12: { subject: 'host', points: 5,   label: '5★ review with written feedback' },
  H13: { subject: 'host', points: 20,  label: 'Featured testimonial' },
  H14: { subject: 'host', points: 2,   cap: { n: 5, per: 'day' }, label: 'Replied to a review' },
  // ── Host: reliability ──
  H15: { subject: 'host', points: -20, label: 'Cancelled a booking' },
  H16: { subject: 'host', points: -30, label: 'Cancelled a booking within 24 hours' },
  H17: { subject: 'host', points: -5,  label: 'Rescheduled a booking' },
  H18: { subject: 'host', points: -50, label: 'Dispute resolved against you' },
  H19: { subject: 'host', points: -15, label: 'Refund caused by you' },
  H20: { subject: 'host', points: -50, label: 'Needs Improvement badge' },
  H21: { subject: 'host', points: -30, label: 'Review hidden as fake or solicited' },
  // ── Host: trust (one-time) ──
  H22: { subject: 'host', points: 20,  label: 'Profile complete' },
  H23: { subject: 'host', points: 10,  label: 'First service published' },
  H24: { subject: 'host', points: 50,  label: 'KYC verified' },
  H25: { subject: 'host', points: 15,  label: 'Google verified' },
  H26: { subject: 'host', points: 15,  label: 'LinkedIn verified' },
  H27: { subject: 'host', points: 15,  label: 'Business email verified' },
  H28: { subject: 'host', points: 10,  label: 'Calendar connected' },
  // ── Host: badges by rarity ──
  H29: { subject: 'host', points: 10,  label: 'Common badge' },
  H30: { subject: 'host', points: 25,  label: 'Uncommon badge' },
  H31: { subject: 'host', points: 50,  label: 'Rare badge' },
  H32: { subject: 'host', points: 100, label: 'Very rare badge' },
  H33: { subject: 'host', points: 250, label: 'Legendary badge' },
  // ── Host: community ──
  H34: { subject: 'host', points: 3,   cap: { n: 3,  per: 'day' }, label: 'Community post' },
  H35: { subject: 'host', points: 1,   cap: { n: 10, per: 'day' }, label: 'Community comment' },
  H36: { subject: 'host', points: 1,   cap: { n: 20, per: 'day' }, label: 'Like received' },
  H37: { subject: 'host', points: 10,  label: 'Answer marked helpful' },
  H38: { subject: 'host', points: 25,  label: 'Post featured' },
  H39: { subject: 'host', points: -20, label: 'Content removed by moderation' },
  // ── Host: referrals ──
  H40: { subject: 'host', points: 30,  label: 'Referred host qualified' },
  H41: { subject: 'host', points: 5,   label: 'Referred guest booked' },
  H42: { subject: 'host', points: null, manual: true, label: 'Adjusted by Meeticulous' },

  // ── Guest (admin-only) ──
  G1:  { subject: 'guest', points: 5,   label: 'Attended a booking' },
  G2:  { subject: 'guest', points: 3,   label: 'Wrote a review' },
  G3:  { subject: 'guest', points: 2,   label: 'Review with written feedback' },
  G4:  { subject: 'guest', points: 2,   label: 'Repeat booking with the same host' },
  G5:  { subject: 'guest', points: 10,  label: 'Referral who booked' },
  G6:  { subject: 'guest', points: -25, label: 'No-show' },
  G7:  { subject: 'guest', points: -5,  label: 'Cancelled within 24 hours' },
  G8:  { subject: 'guest', points: -3,  label: '3rd+ reschedule of one booking' },
  G9:  { subject: 'guest', points: -50, label: 'Dispute resolved against guest' },
  G10: { subject: 'guest', points: -30, label: 'Review hidden as abusive' },
  G11: { subject: 'guest', points: -30, label: 'Support conduct: abusive' },
  G12: { subject: 'guest', points: -15, label: 'Support conduct: frivolous' },
  G13: { subject: 'guest', points: -75, label: 'Support conduct: fraud attempt' },
  G14: { subject: 'guest', points: -5,  label: 'Reopened a resolved support chat' },
  G15: { subject: 'guest', points: -10, label: 'Host report confirmed' },
  G16: { subject: 'guest', points: null, manual: true, label: 'Adjusted by Meeticulous' },
};

// Lifetime host karma → level. Ascending.
const LEVELS = [
  { level: 1, name: 'Newcomer',    min: 0 },
  { level: 2, name: 'Rising',      min: 100 },
  { level: 3, name: 'Established', min: 500 },
  { level: 4, name: 'Trusted',     min: 1500 },
  { level: 5, name: 'Expert',      min: 4000 },
  { level: 6, name: 'Master',      min: 10000 },
  { level: 7, name: 'Legend',      min: 25000 },
];

const GUEST_BASE = 100;
const GUEST_BANDS = [
  { band: 'risk',  min: -Infinity },
  { band: 'watch', min: 40 },
  { band: 'good',  min: 80 },
];

const BADGE_RARITY_RULE = { common: 'H29', uncommon: 'H30', rare: 'H31', very_rare: 'H32', legendary: 'H33' };
const CONDUCT_RULE = { abusive: 'G11', frivolous: 'G12', fraud: 'G13' };

// Leaderboard eligibility: completed bookings needed inside the window.
const LEADERBOARD_MIN_BOOKINGS = { '90d': 3, month: 3, all: 10 };
// A board is indexable only with at least this many hosts.
const LEADERBOARD_MIN_INDEXABLE = 5;

const levelFor = (lifetime) => {
  const k = Math.max(0, Number(lifetime) || 0);
  let cur = LEVELS[0];
  for (const l of LEVELS) if (k >= l.min) cur = l;
  const next = LEVELS.find((l) => l.min > k) || null;
  return { ...cur, next: next ? { name: next.name, min: next.min, needed: next.min - k } : null };
};

const guestStanding = (sum) => {
  const score = GUEST_BASE + (Number(sum) || 0);
  let band = GUEST_BANDS[0].band;
  for (const b of GUEST_BANDS) if (score >= b.min) band = b.band;
  return { score, band };
};

module.exports = {
  RULES, LEVELS, GUEST_BASE, GUEST_BANDS, BADGE_RARITY_RULE, CONDUCT_RULE,
  LEADERBOARD_MIN_BOOKINGS, LEADERBOARD_MIN_INDEXABLE, levelFor, guestStanding,
};
