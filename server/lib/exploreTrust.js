'use strict';
// Trust: up to 25 of a listing's 100 points in the new Explore ranking. It orders
// listings that match; it can never carry one that does not (see lib/exploreRank.js).
//
// Every number here is a starting guess, to be tuned once there is real traffic.
// Rules that must hold whatever the numbers are:
//   - Price, plan and payments to us never add points.
//   - Evidence a host cannot have yet (reviews, clicks) is neutral when missing.
//     What a host can fix today (a cover image, a social link) is zero until done.
//   - Sales count different buyers, and a free order counts for a quarter, so a friend
//     booking ten times is one buyer.
const DAY = 864e5;
const POINTS = { reviews: 6, sales: 4, listing: 4, reliability: 3, host: 3, clicks: 2, sites: 1, days: 1, fresh: 1 };
const MAX_TRUST = Object.values(POINTS).reduce((a, b) => a + b, 0); // 25

const PRIOR_RATING = 4.2; // assumed until reviews exist
const PRIOR_REVIEWS = 5;
const FULL_SALES = 20;

const clamp = (n) => Math.max(0, Math.min(1, n));
const len = (s) => String(s || '').replace(/<[^>]+>/g, ' ').trim().length;
const filled = (o) => Boolean(o && typeof o === 'object' && Object.values(o).some((v) => String(v || '').trim()));

// listing: { title, description, cover, category, createdAt }
// host:    { photo, bio, verified, social }
// facts:   a row of explore_trust_inputs, or undefined
function trustOf({ listing, host, facts = {}, now = Date.now() }) {
  const reviews = Number(facts.reviews) || 0;
  const rating = (PRIOR_RATING * PRIOR_REVIEWS + (Number(facts.rating_avg) || 0) * reviews) / (PRIOR_REVIEWS + reviews);
  const buyers = (Number(facts.paid_buyers) || 0) + (Number(facts.free_buyers) || 0) / 4;
  const cancelled = Number(facts.host_cancelled) || 0;
  const finished = cancelled + (Number(facts.completed) || 0);
  const age = now - Date.parse(listing.createdAt);

  const share = {
    reviews: clamp((rating - 3) / 2),
    sales: clamp(Math.log1p(buyers) / Math.log1p(FULL_SALES)),
    listing: ([listing.cover, len(listing.description) >= 150, len(listing.title) >= 10, listing.category].filter(Boolean).length) / 4,
    reliability: finished ? clamp(1 - (2 * cancelled) / finished) : 1,
    host: ([host.photo && len(host.bio) >= 40, host.verified, filled(host.social)].filter(Boolean).length) / 3,
    clicks: 0.5, // off: the same for everyone until clicks are linked to searches
    sites: clamp((Number(facts.outside_sites) || 0) / 5),
    days: facts.open_days == null ? 1 : clamp(facts.open_days / 3), // courses and downloads are always open
    fresh: age < 30 * DAY ? 1 : 0.5,
  };
  const parts = Object.fromEntries(Object.entries(POINTS).map(([k, max]) => [k, Math.round(share[k] * max * 100) / 100]));
  return { points: Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 100) / 100, parts };
}

const LABELS = {
  reviews: 'Guest reviews', sales: 'Different buyers', listing: 'Listing quality', reliability: 'Few host cancellations',
  host: 'Host profile', clicks: 'Clicks (off for now)', sites: 'Visits from other sites', days: 'Open days', fresh: 'New listing',
};
const trustItems = (trust) => Object.keys(POINTS).map((k) => ({ label: LABELS[k], points: trust?.parts?.[k] ?? 0, max: POINTS[k] }));

module.exports = { trustOf, trustItems, POINTS, MAX_TRUST };
