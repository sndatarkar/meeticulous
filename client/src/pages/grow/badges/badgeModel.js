// Badges v2 — pure helpers for the trophy shelf and the badge page
// (tested in tests/badgeModel.test.js). No React, no API.
//
// Data: GET /vendor/badges (badgeHostController). Each badge carries
// earned / manual / warning / steps (worded by server badgeProgress.js) and
// earn_action (v3.240): which flow the Earn button runs.
import { GROW_BADGES } from '../growModel';

// Must match server utils/otpStore.js ALNUM: no 0/O, 1/I/L.
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const cleanCode = (s) => String(s || '').toUpperCase().split('').filter((c) => CODE_CHARS.includes(c)).join('');

export const badgePath = (slug) => `${GROW_BADGES}/${slug}`;

// ponytail: shelf groups by slug; move to a badges column if admins start adding many badges.
const GROUP = {
  'custom-domain-email': 'Trust', 'google-verified': 'Trust', 'linkedin-verified': 'Trust',
  'one-year-host': 'Milestones', 'two-year-host': 'Milestones', 'hundred-bookings-club': 'Milestones', 'founding-member': 'Milestones',
  'five-star-host': 'Quality', 'reliable-host': 'Quality', 'loved-by-regulars': 'Quality',
  'featured-testimonial': 'Community', 'community-champion': 'Community',
};
export const groupOf = (b) => GROUP[b.slug] || (b.manual ? 'Team picks' : 'Milestones');

export const FILTERS = ['All', 'Earned', 'In progress', 'Trust', 'Milestones', 'Quality', 'Community'];
export const matchesFilter = (b, f) => (f === 'All' || (f === 'Earned' && b.earned)
  || (f === 'In progress' && !b.earned && progressOf(b) > 0) || groupOf(b) === f);

/**
 * The Earn button for each earn_action key. `inline` = runs on the badge page
 * (business email code); `share` = copy link + WhatsApp on the page; `to` = a
 * screen that already does the job.
 */
export const EARN_ACTIONS = {
  business_email: { label: 'Verify your business email', short: 'Verify', time: 'About 1 minute', inline: true },
  linkedin: { label: 'Verify LinkedIn', short: 'Verify', time: 'About 2 minutes', to: '/dashboard/settings/account' },
  platform_review: { label: 'Write a review of Meeticulous', short: 'Review', time: 'About 3 minutes', to: '/submit-review' },
  go_pro: { label: 'Go Pro', short: 'Go Pro', to: '/dashboard/upgrade' },
  share_page: { label: 'Share your booking page', short: 'Share', share: true },
  ask_reviews: { label: 'Ask guests for reviews', short: 'Ask', to: '/dashboard/testimonials' },
  reward_regulars: { label: 'Reward your regulars', short: 'Reward', to: '/dashboard/coupons' },
};
export const earnActionOf = (b) => (b && !b.earned && !b.warning && EARN_ACTIONS[b.earn_action]) || null;

/** 0–100. Earned = 100; otherwise the mean of its steps (a yes/no step is 0 or 100). */
export const progressOf = (b) => {
  if (b.earned) return 100;
  const steps = b.steps || [];
  if (!steps.length) return 0;
  const one = (s) => {
    if (s.met) return 100;
    if ((s.kind === 'count' || s.kind === 'rating') && Number(s.target) > 0) {
      return Math.max(0, Math.min(99, Math.round(((Number(s.current) || 0) / Number(s.target)) * 100)));
    }
    return 0;
  };
  return Math.round(steps.reduce((t, s) => t + one(s), 0) / steps.length);
};

const fmt = (n) => Number(n).toLocaleString('en-IN');

/** Short "how far" line for a card: "82 to go", "Earned", or the effort. */
export const statusLine = (b) => {
  if (b.earned) return b.assigned_at ? `Earned ${fmtDate(b.assigned_at)}` : 'Earned';
  const count = (b.steps || []).find((s) => !s.met && s.kind === 'count' && Number(s.target) > 0);
  if (count) return `${fmt(Math.max(0, Number(count.target) - (Number(count.current) || 0)))} to go`;
  const a = earnActionOf(b);
  if (a?.time) return a.time;
  return b.manual ? 'Picked by the team' : 'In progress';
};

/** What sits on the shelf: never Needs Improvement (it's a banner), and team badges only once held. */
export const shelfBadges = (list = []) => list.filter((b) => !b.warning && (!b.manual || b.earned));
export const teamBadges = (list = []) => list.filter((b) => b.manual && !b.earned && !b.warning);

/** The one badge to push next: quick inline wins first, then the closest. */
export const nextUp = (list = []) => shelfBadges(list)
  .filter((b) => !b.earned && earnActionOf(b))
  .sort((a, b) => (Number(!!earnActionOf(b).inline) - Number(!!earnActionOf(a).inline)) || (progressOf(b) - progressOf(a)))[0] || null;

/** Earned first (newest first), then closest to earning, then name. */
export const sortShelf = (list = []) => [...list].sort((a, b) => (Number(b.earned) - Number(a.earned))
  || (a.earned ? String(b.assigned_at || '').localeCompare(String(a.assigned_at || '')) : progressOf(b) - progressOf(a))
  || a.name.localeCompare(b.name));

export const fmtDate = (iso) => (iso
  ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : '');

/** Split a badge name into at most two balanced lines for the story image. */
export const storyLines = (name = '') => {
  const words = String(name).split(/\s+/).filter(Boolean);
  if (words.length < 2 || name.length <= 14) return [words.join(' ')];
  let best = [name, ''];
  let diff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    if (Math.abs(a.length - b.length) <= diff) { diff = Math.abs(a.length - b.length); best = [a, b]; }
  }
  return best;
};

/** The guest-facing line under the badge in the preview: the verified domain for Business Email. */
export const guestLabel = (b, businessDomain) => (b.slug === 'custom-domain-email' && businessDomain
  ? `${b.name} · ${businessDomain}` : b.name);
