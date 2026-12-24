// DEV-ONLY guest console (/user/*) fixtures for the dashboard preview (see
// dashPreview.js). Made-up data covering every state the Kept guest pages show:
// an ended session awaiting "did it happen?", an upcoming one with a meeting link,
// completed, cancelled; eight memberships, two courses, two invoices, one review.
const at = (h) => new Date(Date.now() + h * 3600000).toISOString();
const HOST = { id: 'h1', name: 'Priya Sharma', username: 'priya', profile_image: null };
const HOST2 = { id: 'h2', name: 'Arjun Mehta', username: 'arjun', profile_image: null };
const svc = (title, slug, price, duration = 60) => ({ id: slug, title, slug, price, duration });

const bk = (id, o) => ({
  id, status: 'confirmed', payment_status: 'paid', customer_total: 1180, meeting_link: null,
  guest_name: 'Riya', guest_email: 'riya@example.com', profiles: HOST, services: svc('Morning Yoga', 'morning-yoga', 1000), ...o,
});

const who = (name, username) => ({ id: username, name, username, profile_image: null });
// A membership in good standing; `o` says how this one differs.
const mem = (n, host, pass_family, o) => ({
  id: `m${n}`, host_id: `h${n}`, status: 'active', paid: true, billing_cadence: 'monthly', cancel_at_period_end: false, scheduled_change: null,
  started_at: at(-24 * 30 * n), current_period_end: at(24 * 20), host, program: { pass_family }, ...o,
});

const fixtures = () => ({
  '/bookings/guest': [
    bk('gb-wait', { scheduled_at: at(-3) }),
    bk('gb-next', { scheduled_at: at(52), meeting_link: 'https://meet.google.com/abc-defg-hij', services: svc('1:1 Career Coaching', 'career', 2500, 45), profiles: HOST2, customer_total: 2950 }),
    bk('gb-later', { scheduled_at: at(24 * 9) }),
    bk('gb-done', { status: 'completed', scheduled_at: at(-24 * 5) }),
    bk('gb-old', { status: 'completed', scheduled_at: at(-24 * 40), customer_total: 2950, services: svc('1:1 Career Coaching', 'career', 2500, 45), profiles: HOST2 }),
    bk('gb-cancel', { status: 'cancelled', payment_status: 'refunded', scheduled_at: at(-24 * 12) }),
  ],
  '/memberships/my-subscriptions': {
    // One of each state a member can be in, each with its own host, across the three pass families.
    subscriptions: [
      mem(1, HOST, 'groovy', { member_no: '0042', pass_id: 'PRIYA-INNER-0042', seat_no: 7, tier: { name: 'Inner Circle', type: 'paid', price_inr: 499, max_members: 50, pass_colourway: 'volt', perks: ['Weekly vault', 'Live Q&A', 'Early videos'] } }),
      mem(2, HOST2, 'mascot', { billing_cadence: 'annual', cancel_at_period_end: true, current_period_end: at(24 * 90), tier: { name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990, pass_colourway: 'tara', perks: ['Quarterly call', 'Private channel'] } }),
      mem(3, who('Meera Nair', 'meera'), 'mascot', { scheduled_change: { tier_name: 'Insider', billing_cadence: 'monthly' }, current_period_end: at(24 * 9), tier: { name: 'Studio', type: 'paid', price_inr: 299, pass_colourway: 'rupy', perks: ['Monthly workshop'] } }),
      mem(4, who('Kabir Rao', 'kabir'), 'stamp', { status: 'past_due', current_period_end: at(-24), tier: { name: 'Insider', type: 'paid', price_inr: 99, pass_colourway: 'cobalt', perks: ['Members-only posts'] } }),
      mem(5, who('Aarav Iyer', 'aarav'), 'mascot', { paid: false, current_period_end: null, tier: { name: 'Explorer', type: 'free', pass_colourway: 'ankur', perks: ['Public updates', 'Monthly notes'] } }),
      // On an old price: pays 799, the tier costs 999 today.
      mem(6, who('Sara Khan', 'sara'), 'stamp', { renewal_inr: 799, member_no: '0003', tier: { name: 'Founding Member', type: 'paid', price_inr: 999, pass_colourway: 'emerald', perks: ['Everything, first'] } }),
      mem(7, who('Dev Patel', 'dev'), 'groovy', { billing_cadence: 'annual', current_period_end: at(24 * 200), tier: { name: 'Patron', type: 'paid', price_inr: 1499, price_inr_yearly: 14390, pass_colourway: 'heat', perks: ['Office hours'] } }),
      mem(8, who('Nisha Verma', 'nisha'), 'groovy', { status: 'canceled', current_period_end: at(24 * 12), tier: { name: 'Backstage', type: 'paid', price_inr: 199, pass_colourway: 'bubblegum', perks: ['Behind the scenes'] } }),
    ],
  },
  '/courses/purchased': [
    { id: 'c1', title: 'Yoga for Desk Workers', slug: 'desk-yoga', thumbnail_url: null, profiles: HOST },
    { id: 'c2', title: 'Interview Mastery', slug: 'interviews', thumbnail_url: null, profiles: HOST2 },
  ],
  '/invoices/mine': [
    { id: 'i1', invoice_number: 'MT/25-26/00042', source_type: 'booking', issued_at: at(-24 * 5), total: 1180, access_token: 't' },
    { id: 'i2', invoice_number: 'MT/25-26/00031', source_type: 'subscription', issued_at: at(-24 * 10), total: 499, access_token: 't' },
  ],
  '/reviews/received': { reviews: [{ id: 'r1', rating: 5, comment: 'Always on time and well prepared. A joy to coach.', created_at: at(-24 * 39), profiles: HOST2, bookings: { services: { title: '1:1 Career Coaching' } } }], count: 1, avg: 5 },
  '/reviews/booking/gb-done': null,
  '/reviews/booking/gb-old': { rating: 4, comment: 'Clear, practical advice.' },
});

// …and each membership's own page.
export const guestFixtures = () => {
  const all = fixtures();
  for (const s of all['/memberships/my-subscriptions'].subscriptions) {
    all[`/memberships/my/${s.host.username}`] = { subscription: s, open: s.status !== 'canceled', benefits: [], posts: [], receipts: [] };
  }
  return all;
};
