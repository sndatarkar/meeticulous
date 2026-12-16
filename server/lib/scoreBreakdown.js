'use strict';
// Turns service_scores.score_components into rows an admin can read. Labels and
// maximums mirror compute_service_score (v3.72, reviews rule v3.259). When that
// function changes, change this list with it.
const GROUPS = [
  ['A', 'Reviews and repeat guests', [
    ['rating', 'Average rating', 12], ['recency', 'Recent review', 8],
    ['count', 'Number of reviews', 6], ['repeat', 'Guests who came back', 4],
  ]],
  ['B', 'Bookings', [
    ['recent', 'Bookings in 30 days', 10], ['conversion', 'Views that became bookings', 8, true],
    ['completion', 'Sessions completed', 7],
  ]],
  ['C', 'Reliability', [
    ['response_rate', 'Replies to messages', 6, true], ['response_speed', 'Speed of replies', 6, true],
    ['cancel', 'Few cancellations', 8],
  ]],
  ['D', 'Listing quality', [
    ['title', 'Title of 30 to 60 characters', 2], ['meta', 'Meta description of 120 to 160 characters', 2],
    ['photos', 'Cover image', 2], ['description', 'Description of 150+ characters', 2],
    ['pricing', 'Price set', 2], ['category', 'Category set', 2], ['area', 'Host location set', 1],
    ['faq', 'At least 3 FAQs', 1], ['verified', 'KYC approved', 1],
  ]],
  ['E', 'Availability', [
    ['slots', 'Open days in the week', 4], ['calendar', 'Calendar updated this week', 2],
    ['instant', 'Instant booking', 2, true], ['active', 'Host active in 14 days', 2],
  ]],
];

const PENALTIES = [
  ['zero_availability', 'No open days', 0.3],
  ['inactive', 'Host inactive for 45 days', 0.6],
  ['cancel_recent', 'A cancellation in the last 7 days', 0.85],
];

// → { groups: [{ label, points, max, items: [{ label, points, max, tracked }] }], penalties: [{ label, factor }] }
function breakdown(components) {
  const c = components || {};
  return {
    groups: GROUPS.map(([key, label, parts]) => {
      const items = parts.map(([k, l, max, untracked]) =>
        ({ label: l, points: Number(c[key]?.[k]) || 0, max, tracked: !untracked }));
      const sum = (f) => items.reduce((n, x) => n + x[f], 0);
      return { label, points: sum('points'), max: sum('max'), items };
    }),
    penalties: PENALTIES.filter(([k]) => c.penalties?.[k]).map(([, label, factor]) => ({ label, factor })),
  };
}

module.exports = { breakdown };
