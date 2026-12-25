'use strict';
/**
 * badgeCopy.js: what the public badge pages (/badges, /badges/<slug>) say about each
 * badge. One source for the API (React pages) and the crawler HTML (prerenderBadges.js),
 * so the two can't drift. The rules themselves live in badge_rules: when an admin changes
 * a rule, change the words here too. A badge with no entry falls back to its description.
 *
 * Founder rulings 2026-12-17: places go to whoever earned the badge first; a reschedule
 * is not a cancellation; a free booking counts as a booking.
 */

const GROUPS = ['Trust', 'Quality', 'Milestones', 'Community', 'Team picks'];

// Never on the public badge pages: one is a warning, the other marks our own staff and
// can't be earned. (Negative and archived badges are dropped in the query.)
const HIDDEN_BADGES = new Set(['needs-improvement', 'team-member-of-meeticulous']);

const FREE_COUNT = { q: 'Do free bookings count?', a: 'Yes. A free booking counts the same as a paid one once it is completed.' };
const BY_ITSELF = 'The badge appears on your page by itself, usually within the hour.';

// Keys are in page order. how = one line on a card; lead = the line under the page title;
// cta = the button that opens the badge in the host dashboard (automatic badges only).
const COPY = {
  'google-verified': {
    group: 'Trust', cta: 'See how to earn it',
    how: 'Sign in with the Google account you host with.',
    lead: 'This host signs in with a Google account they control.',
    steps: ['Sign in to Meeticulous with Google.', BY_ITSELF],
    why: 'The person taking your booking has access to the Google account linked to their page. It does not check their qualifications or past work.',
    related: ['linkedin-verified', 'custom-domain-email', 'reliable-host', 'five-star-host'],
  },
  'linkedin-verified': {
    group: 'Trust', cta: 'Connect LinkedIn',
    how: 'Connect your own LinkedIn account.',
    lead: 'This host has proved that their LinkedIn account is really theirs.',
    steps: ['Open your badges and choose Connect LinkedIn.', 'Approve it on LinkedIn’s own page.', 'You come back with the badge on your page.'],
    why: 'The person taking your booking controls the LinkedIn account they say is theirs. It does not check their qualifications or past work.',
    related: ['google-verified', 'custom-domain-email', 'reliable-host', 'five-star-host'],
  },
  'custom-domain-email': {
    group: 'Trust', cta: 'Verify your business email',
    how: 'Confirm an email on your own business domain.',
    lead: 'This host has an email address on their own business domain, and has proved it is theirs.',
    steps: ['Open your badges and enter your business email.', 'Type in the code we send to it.', BY_ITSELF],
    why: 'The host can read mail sent to their business domain, so the business address on their page is theirs. Addresses like Gmail or Yahoo do not count.',
    related: ['google-verified', 'linkedin-verified', 'reliable-host', 'five-star-host'],
  },
  'five-star-host': {
    group: 'Quality', cta: 'Ask guests for reviews',
    how: '10 or more reviews, every one of them five stars.',
    lead: 'At least 10 guest reviews, and every one of them is five stars.',
    steps: ['Complete bookings and ask your guests for a review.', 'Reach 10 reviews, all of them five stars.', BY_ITSELF],
    why: 'Every guest who left a public review gave this host the full five stars, and there are at least 10 of them.',
    faqs: [{ q: 'Can a host lose this badge?', a: 'Yes. One review below five stars removes it.' }],
    related: ['reliable-host', 'loved-by-regulars', 'hundred-bookings-club', 'featured-testimonial'],
  },
  'reliable-host': {
    group: 'Quality', cta: 'See how to earn it',
    how: '25 completed bookings and no cancellations in 90 days.',
    lead: '25 or more completed bookings, with no cancellations by the host in the last 90 days.',
    steps: ['Complete 25 bookings.', 'Go 90 days without cancelling on a guest.', BY_ITSELF],
    why: 'This host keeps the times they agree to. They have completed at least 25 bookings and have not cancelled on a guest in the last 90 days.',
    faqs: [
      { q: 'Does rescheduling count as cancelling?', a: 'No. Moving a booking to a new time is not a cancellation. Only bookings the host cancels count against this badge.' },
      { q: 'Can a host lose this badge?', a: 'Yes. It goes away if they cancel on a guest, and can come back once 90 days have passed.' },
      FREE_COUNT,
    ],
    related: ['five-star-host', 'loved-by-regulars', 'hundred-bookings-club', 'linkedin-verified'],
  },
  'loved-by-regulars': {
    group: 'Quality', cta: 'See how to earn it',
    how: '10 guests who came back to book again.',
    lead: '10 or more guests have come back to book this host again.',
    steps: ['Give guests a reason to return.', 'Have 10 different guests book you a second time.', BY_ITSELF],
    why: 'At least 10 people who booked this host once chose to book them again.',
    faqs: [FREE_COUNT],
    related: ['five-star-host', 'reliable-host', 'hundred-bookings-club', 'one-year-host'],
  },
  'hundred-bookings-club': {
    group: 'Milestones', cta: 'See how many are left',
    how: 'Complete 100 bookings.',
    lead: 'For hosts who have completed 100 bookings on Meeticulous.',
    steps: ['Publish a service and share your booking link.', 'Complete 100 bookings.', BY_ITSELF],
    why: 'This host has completed at least 100 bookings with guests on Meeticulous.',
    faqs: [FREE_COUNT],
    related: ['reliable-host', 'loved-by-regulars', 'five-star-host', 'one-year-host'],
  },
  'one-year-host': {
    group: 'Milestones', cta: 'See how close you are',
    how: 'Host for a full year.',
    lead: 'This host has been on Meeticulous for a full year.',
    steps: ['Create your host account.', 'Reach your first anniversary with us.', BY_ITSELF],
    why: 'This host has had their page on Meeticulous for at least a year.',
    faqs: [{ q: 'What happens after two years?', a: 'The 2 Years on Meeticulous badge takes its place.' }],
    related: ['two-year-host', 'hundred-bookings-club', 'founding-member', 'loved-by-regulars'],
  },
  'two-year-host': {
    group: 'Milestones', cta: 'See how close you are',
    how: 'Host for two full years.',
    lead: 'This host has been on Meeticulous for two full years.',
    steps: ['Create your host account.', 'Reach your second anniversary with us.', BY_ITSELF],
    why: 'This host has had their page on Meeticulous for at least two years.',
    related: ['one-year-host', 'hundred-bookings-club', 'founding-member', 'loved-by-regulars'],
  },
  'founding-member': {
    group: 'Milestones', cta: 'See how to earn it',
    how: 'Be one of the first 100 hosts on Pro.',
    lead: 'One of the first 100 hosts to join Meeticulous Pro.',
    steps: ['Join Pro while founding places are open.', BY_ITSELF],
    why: 'This host joined Pro early and still has it. It is about their plan, not the quality of their sessions.',
    faqs: [{ q: 'Can a host lose this badge?', a: 'Yes. It goes away if their founding Pro plan ends.' }],
    related: ['one-year-host', 'hundred-bookings-club', 'featured-testimonial', 'reliable-host'],
  },
  'featured-testimonial': {
    group: 'Community', cta: 'Write a review of Meeticulous',
    how: 'Get your review of Meeticulous onto our testimonials page.',
    lead: 'Their review of Meeticulous is on our testimonials page.',
    steps: ['Write a review of Meeticulous from your dashboard.', 'We read it and publish it on our testimonials page.', BY_ITSELF],
    why: 'This host has told us, in public, what using Meeticulous is like for them. It is not a review of their own sessions.',
    related: ['community-champion', 'founding-member', 'five-star-host', 'one-year-host'],
  },
  'community-champion': {
    group: 'Community',
    how: 'Help other hosts in the community. Picked by our team.',
    lead: 'Given to hosts who go out of their way to help others in the Meeticulous community.',
    steps: ['Join the Meeticulous community.', 'Answer questions and share what works for you.', 'Our team picks who gets the badge.'],
    why: 'This host gives their time to help other hosts. Our team chose them for it.',
    related: ['featured-testimonial', 'vendor-of-the-month', 'meeticulous-certified', 'five-star-host'],
  },
  'vendor-of-the-month': {
    group: 'Team picks',
    how: 'One host, chosen by our team each month.',
    lead: 'One host our team wants you to know about this month.',
    steps: ['Look after your guests and keep your page up to date.', 'Our team chooses one host each month.'],
    why: 'Our team looked at this host’s work and chose them for the month.',
    related: ['meeticulous-certified', 'community-champion', 'five-star-host', 'reliable-host'],
  },
  'meeticulous-certified': {
    group: 'Team picks',
    how: 'Complete our certification programme.',
    lead: 'This host has completed the Meeticulous certification programme.',
    steps: ['Our team invites you to the programme.', 'Complete it, and we add the badge by hand.'],
    why: 'This host has finished our certification programme. It is not a licence to practise a profession.',
    related: ['verified-sessions-by-meeticulous-team', 'vendor-of-the-month', 'reliable-host', 'five-star-host'],
  },
  'verified-sessions-by-meeticulous-team': {
    group: 'Team picks',
    how: 'Our team joined a live session and confirmed it.',
    lead: 'Someone from our team has sat in on one of this host’s live sessions.',
    steps: ['Our team joins one of your live sessions.', 'We confirm it and add the badge by hand.'],
    why: 'Our team has seen this host run a real session.',
    related: ['meeticulous-certified', 'vendor-of-the-month', 'reliable-host', 'linkedin-verified'],
  },
};

const ORDER = Object.keys(COPY);

const ORDER_FAQ = {
  q: 'How is the order decided?',
  a: 'By the date each host earned the badge, earliest first. If a host loses a badge and earns it again, the new date counts.',
};
const PICK_FAQ = { q: 'Can a host apply for this badge?', a: 'No. Our team gives this one by hand.' };

/** Full page copy for a badge row, with fallbacks for one an admin just created. */
const copyFor = (badge) => {
  const manual = badge.badge_type !== 'automatic';
  const c = COPY[badge.slug] || {};
  const desc = String(badge.description || '').trim();
  return {
    group: c.group || (manual ? 'Team picks' : 'Milestones'),
    how: c.how || desc,
    lead: c.lead || desc,
    steps: c.steps || (manual ? ['Our team gives this badge by hand.'] : [BY_ITSELF]),
    why: c.why || desc,
    cta: manual ? null : (c.cta || 'See how to earn it'),
    faqs: [ORDER_FAQ, ...(manual ? [PICK_FAQ] : []), ...(c.faqs || [])],
    related: c.related || ['google-verified', 'linkedin-verified', 'reliable-host', 'five-star-host'],
  };
};

// /badges: the questions a visitor has about badges in general.
const indexFaqs = (total, manual) => [
  { q: 'How does a host earn a badge?', a: `${total - manual} of the ${total} badges arrive on their own once a host meets the rule, usually within the hour. Our team gives the other ${manual} by hand, for work a rule can’t measure.` },
  { q: 'Can a host lose a badge?', a: 'Yes. An automatic badge goes away when its rule stops being true, such as after the host cancels on a guest.' },
  { q: 'What makes a badge common or rare?', a: 'How many hosts have it. Over half of hosts: Common. 20% to 50%: Uncommon. 5% to 20%: Rare. 1% to 5%: Very rare. Under 1%: Legendary. It changes as hosts join and earn badges. For a badge our team gives by hand, or one nobody has yet, we choose the label.' },
  { q: 'Can a host buy a badge?', a: 'No badge is sold. Founding Member is the one tied to a plan: it marks the first 100 hosts on Pro.' },
];

module.exports = { indexFaqs, GROUPS, HIDDEN_BADGES, ORDER, copyFor };
