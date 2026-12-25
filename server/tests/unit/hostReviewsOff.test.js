'use strict';
/**
 * A host turns guest reviews off: nothing public shows a review, rating, quote or Five Star badge,
 * nobody is asked for a review and no new one is taken. Every row stays, and turning reviews on
 * shows it all again. Real routes and controllers over an in-memory database.
 * PUBLIC_READS is also the guard: a public read that shows a rating belongs in it.
 */
const mockFakeDb = require('../helpers/fakeDb');
const mockDb = { from: null, rpc: async () => ({ data: 1, error: null }) };
jest.mock('../../config/supabase', () => ({ supabaseAdmin: mockDb, supabase: mockDb }));
const mockAs = (req, _res, next) => { const id = req.headers['x-user']; if (id) req.user = { id, email: `${id}@x.in` }; next(); };
jest.mock('../../middleware/authMiddleware', () => ({ optionalProtect: mockAs, requireHost: (_q, _s, n) => n(), protect: mockAs }));
jest.mock('../../middleware/requireFeature', () => ({ requireFeature: () => (_q, _s, n) => n() }));
jest.mock('../../middleware/security', () => new Proxy({}, { get: () => (_q, _s, n) => n() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async () => true }));
jest.mock('../../services/badgeEngine', () => ({ evaluate: jest.fn(async () => ({})) }));
const mockInApp = jest.fn();
jest.mock('../../utils/inAppNotify', () => ({ inAppNotify: mockInApp }));
const mockSend = jest.fn(async () => ({}));
jest.mock('../../services/notificationEngine', () => ({ send: mockSend }));
jest.mock('../../utils/notificationDedupe', () => ({ alreadyNotified: async () => false }));

const request = require('supertest');
const express = require('express');
const hostReviews = require('../../services/hostReviews');
const responseCache = require('../../services/responseCache');

const app = express();
app.use(express.json());
for (const [path, file] of Object.entries({
  '/api/host': 'hostRoutes', '/api/services': 'serviceRoutes', '/api/products': 'productRoutes', '/api/courses': 'courseRoutes',
  '/api/reviews': 'reviewRoutes', '/api/vendors': 'badgePublicRoutes', '/api/lists': 'listRoutes', '/prerender': 'prerenderRoutes',
})) app.use(path, require(`../../routes/${file}`));
app.get('/api/leaderboard', require('../../controllers/karmaController').getLeaderboard);
app.get('/api/badges/:slug', async (req, res) => res.json(await require('../../services/badgeDirectory').getBadgePage(req.params.slug)));
app.get('/api/explore-cards', async (_q, res) => res.json((await require('../../controllers/exploreController').buildCatalog()).map((e) => e.card)));

const NOW = new Date().toISOString();
const WORDS = 'Asha explained everything with great patience and care';
const QUOTE = 'Quote the host pasted herself';
let tables;
const seed = () => {
  const host = (id, username, name) => ({
    id, username, name, role: 'host', is_host: true, is_verified: true, is_banned: false, is_indexable: true,
    onboarding_completed: true, primary_category: 'yoga', plan: 'free', page_closed: false, reviews_enabled: true, created_at: '2026-01-01',
  });
  const asha = host('h1', 'asha', 'Asha'); const ravi = host('h2', 'ravi', 'Ravi');
  const review = (o) => ({ rating: 5, comment: WORDS, created_at: NOW, status: 'visible', direction: 'guest_to_host', host_id: 'h1', reviewer_id: 'old', profiles: { name: 'Old Guest' }, ...o });
  const badge = { id: 'b5', name: 'Five Star Host', slug: 'five-star-host', is_negative: false, status: 'active' };
  const listHost = (h, rank) => ({ rank, name: h.name, username: h.username, rating: 4.9, review_count: 7, quote: WORDS, bookings: 9, karma: 90, badges: [{ slug: 'five-star-host', name: 'Five Star Host' }, { slug: 'early', name: 'Early' }] });
  tables = {
    profiles: [asha, ravi, { id: 'buyer', name: 'B', role: 'guest', phone: '9000000001' }],
    services: [{ id: 's1', host_id: 'h1', title: 'Call', slug: 'call', price: 500, duration: 30, is_active: true, is_indexable: true, rating: 4.9, total_reviews: 7, profiles: asha }],
    availability: [{ host_id: 'h1' }],
    products: [{ id: 'p1', host_id: 'h1', title: 'Guide', slug: 'guide', price: 500, is_active: true, profiles: asha }],
    courses: [{ id: 'c1', host_id: 'h1', title: 'Course', slug: 'course', price: 500, is_active: true, course_lessons: [], profiles: asha }],
    product_purchases: [{ id: 'pp1', product_id: 'p1', buyer_id: 'buyer', host_id: 'h1', payment_status: 'paid', created_at: '1', products: { id: 'p1', title: 'Guide', slug: 'guide', profiles: asha }, reviews: [] }],
    course_purchases: [{ id: 'cp1', course_id: 'c1', buyer_id: 'buyer', host_id: 'h1', payment_status: 'paid', created_at: '1', courses: { id: 'c1', title: 'Course', slug: 'course', profiles: asha }, reviews: [] }],
    bookings: [
      { id: 'bk1', host_id: 'h1', guest_id: 'buyer', service_id: 's1', status: 'completed', completed_at: new Date(Date.now() - 72 * 3600e3).toISOString(), payment_status: 'paid', guest_name: 'B', guest_email: 'b@x.in' },
      ...Array.from({ length: 12 }, (_, i) => ({ id: `x${i}`, host_id: 'h1', guest_id: `g${i}`, status: 'completed', completed_at: NOW })),
    ],
    reviews: [review({ id: 'r1', booking_id: 'x1', service_id: 's1', subject_id: 'h1' }), review({ id: 'r2', product_id: 'p1' }), review({ id: 'r3', course_id: 'c1' })],
    host_testimonials: [{ id: 't1', host_id: 'h1', quote: QUOTE, author_name: 'Client' }],
    badges: [badge], vendor_badges: [{ id: 'vb1', vendor_id: 'h1', badge_id: 'b5', assigned_at: '2026-01-01', revoked_at: null, badges: badge }],
    categories: [{ slug: 'yoga', label: 'Yoga', status: 'active' }],
    list_snapshots: [{ slug: 'best-yoga-in-india', host_count: 6, indexable: true, week_of: '2026-12-20', updated_at: NOW, title: 'T', h1: 'Best Yoga', description: 'D',
      data: { profession: { slug: 'yoga', label: 'Yoga' }, city: null, h2: {}, visit: 'session', stats: { hosts: 6, reviews: 14, avg_rating: 4.9 },
        faqs: [{ q: 'Who?', a: 'Asha, rated 4.9 out of 5 by 7 guests' }], hosts: [listHost(asha, 1), listHost(ravi, 2)] } }],
  };
  mockDb.from = mockFakeDb(tables).from;
};
beforeEach(async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  seed(); hostReviews.clear(); require('../../services/hostPage').clear(); require('../../services/karma/karmaService').invalidate();
  await responseCache.clear(); jest.clearAllMocks();
});
const get = (path, user) => { const r = request(app).get(path); return user ? r.set('x-user', user) : r; };
const post = (path, body, user = 'buyer') => request(app).post(path).set('x-user', user).send(body);
const body = async (path) => { const r = await get(path); expect(r.status).toBe(200); return r.text; };
const PROOF = /great patience|pasted herself|five-star-host|Five Star Host|"rating":[1-5]|"avg(Rating)?":[1-5]|"avgRating":[1-5]|aggregateRating"?:|ratingValue|[1-5](\.\d)? out of 5|"(total_reviews|reviewCount|count)":[1-9]/i;

const PUBLIC_READS = [
  '/api/host/asha', '/api/host/asha/call', '/api/host/asha/testimonials', '/api/reviews/asha', '/api/reviews/asha?page=0',
  '/api/services/public/call', '/api/services/public/asha/call', '/api/products/p/asha/guide', '/api/courses/p/asha/course',
  '/api/vendors/asha/badges', '/api/explore-cards', '/prerender/asha', '/prerender/asha/call',
];

test.each(PUBLIC_READS)('%s: shows proof while on, none while off, all of it again when back on', async (path) => {
  // The real query never selects these two columns; the in-memory database returns whole rows.
  if (path === '/api/host/asha') { delete tables.services[0].rating; delete tables.services[0].total_reviews; }
  expect(await body(path)).toMatch(PROOF); // also fills the server cache
  await hostReviews.setReviewsEnabled('h1', false);
  expect(await body(path)).not.toMatch(PROOF);
  await hostReviews.setReviewsEnabled('h1', true);
  expect(await body(path)).toMatch(PROOF);
  expect(tables.reviews).toHaveLength(3);
  expect(tables.host_testimonials).toHaveLength(1);
});

test('the pages say reviews are off, so the app can drop the section', async () => {
  await hostReviews.setReviewsEnabled('h1', false);
  expect((await get('/api/host/asha')).body.host.reviews_off).toBe(true);
  for (const path of ['/api/reviews/asha', '/api/services/public/asha/call', '/api/products/p/asha/guide', '/api/courses/p/asha/course']) {
    expect((await get(path)).body).toMatchObject({ reviews_off: true, reviews: [] });
  }
});

test('the Five Star badge: gone from its detail and its public page', async () => {
  expect((await get('/api/vendors/asha/badges/b5')).status).toBe(200);
  expect(await body('/api/badges/five-star-host')).toContain('"username":"asha"');
  await hostReviews.setReviewsEnabled('h1', false);
  expect((await get('/api/vendors/asha/badges/b5')).status).toBe(404);
  expect(await body('/api/badges/five-star-host')).not.toContain('"username":"asha"');
});

test('leaderboard: same rank and karma, no rating or Five Star badge', async () => {
  const before = (await get('/api/leaderboard')).body.hosts[0];
  expect(before).toMatchObject({ username: 'asha', rating: 5 });
  await hostReviews.setReviewsEnabled('h1', false);
  const after = (await get('/api/leaderboard')).body.hosts[0];
  expect(after).toMatchObject({ username: 'asha', karma: before.karma, rating: null, reviews_off: true });
  expect(after.badges.map((b) => b.slug)).not.toContain('five-star-host');
});

test('weekly list and its bot page: that host has no rating, the numbers and answers leave it out, the others stay', async () => {
  await hostReviews.setReviewsEnabled('h1', false);
  const list = (await get('/api/lists/best-yoga-in-india')).body;
  const [asha, ravi] = (list.list || list).data.hosts;
  expect(asha).toMatchObject({ rank: 1, rating: null, review_count: 0, quote: null, reviews_off: true });
  expect(asha.badges.map((b) => b.slug)).toEqual(['early']);
  expect(ravi).toMatchObject({ rating: 4.9, review_count: 7, quote: WORDS });
  expect((list.list || list).data.stats.reviews).toBe(7);
  expect(JSON.stringify((list.list || list).data.faqs)).not.toMatch(/rated 4\.9/);
  const html = await body('/prerender/lists/best-yoga-in-india');
  const row = html.split('<li><h3>').find((s) => s.includes('>Asha<'));
  expect(row).not.toMatch(/Ratings|patience/);
});

describe('new reviews', () => {
  const NEW = [['booking', { booking_id: 'bk1' }], ['product', { product_purchase_id: 'pp1' }], ['course', { course_purchase_id: 'cp1' }]];
  test.each(NEW)('%s: taken while on, refused while off', async (_n, target) => {
    await hostReviews.setReviewsEnabled('h1', false);
    const r = await post('/api/reviews', { ...target, rating: 5, comment: 'x' });
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ message: "This host doesn't take reviews.", code: 'HOST_REVIEWS_OFF' });
    expect(tables.reviews).toHaveLength(3);
    await hostReviews.setReviewsEnabled('h1', true);
    expect((await post('/api/reviews', { ...target, rating: 5, comment: 'x' })).status).toBe(201);
  });

  test('while off: a stranger still learns nothing, the host can rate the guest, a guest can edit their own', async () => {
    await hostReviews.setReviewsEnabled('h1', false);
    expect((await post('/api/reviews', { booking_id: 'bk1', rating: 5 }, 'nobody')).body.code).toBeUndefined();
    expect((await post('/api/reviews', { booking_id: 'bk1', rating: 4, direction: 'host_to_guest' }, 'h1')).status).toBe(201);
    const edit = await request(app).put('/api/reviews/booking/x1').set('x-user', 'old').send({ rating: 2 });
    expect(edit.status).toBe(200);
  });

  test('while off: the host still reads past reviews privately', async () => {
    await hostReviews.setReviewsEnabled('h1', false);
    expect((await get('/api/reviews/received', 'h1')).body).toMatchObject({ count: 1, avg: 5 });
  });

  test('the buyer\'s library says which hosts take none', async () => {
    const flags = async () => [
      (await get('/api/products/purchased?view=reviews', 'buyer')).body[0].host_reviews_off,
      (await get('/api/courses/purchased', 'buyer')).body[0].host_reviews_off,
    ];
    expect(await flags()).toEqual([false, false]);
    await hostReviews.setReviewsEnabled('h1', false);
    expect(await flags()).toEqual([true, true]);
  });
});

test('the guest\'s own bookings say which host takes none', async () => {
  delete tables.profiles[2].phone;
  const mine = () => new Promise((ok) => {
    require('../../controllers/bookingController').getGuestBookings({ user: { id: 'buyer' }, query: {} }, { json: ok, status: () => ({ json: ok }) });
  });
  expect((await mine())[0].host_reviews_off).toBeUndefined();
  await hostReviews.setReviewsEnabled('h1', false);
  expect((await mine())[0].host_reviews_off).toBe(true);
});

test('48-hour nudge: sent while on, skipped while off', async () => {
  jest.spyOn(Date.prototype, 'getHours').mockReturnValue(12);
  const { runReviewNudges } = require('../../services/reviewNudges');
  await hostReviews.setReviewsEnabled('h1', false);
  await runReviewNudges();
  expect(mockSend).not.toHaveBeenCalled();
  await hostReviews.setReviewsEnabled('h1', true);
  await runReviewNudges();
  expect(mockSend).toHaveBeenCalledTimes(1);
  Date.prototype.getHours.mockRestore();
});

describe('PUT /api/host/profile', () => {
  const save = (b) => request(app).put('/api/host/profile').set('x-user', 'h1').send(b);
  test('turns reviews off and on; anything but true or false is refused', async () => {
    expect((await save({ reviews_enabled: false })).body.reviews_enabled).toBe(false);
    expect(tables.profiles[0].reviews_enabled).toBe(false);
    expect((await save({ bio: 'New' })).status).toBe(200);
    expect(tables.profiles[0].reviews_enabled).toBe(false); // left out = left alone
    expect((await save({ reviews_enabled: 'no' })).status).toBe(400);
    expect((await save({ reviews_enabled: true })).body.reviews_enabled).toBe(true);
  });

  test('before v3.282: the rest is saved and the answer says the switch is not available', async () => {
    const { from } = mockDb;
    mockDb.from = (t) => {
      const q = from(t); const update = q.update;
      q.update = (p) => ('reviews_enabled' in p
        ? new Proxy({}, { get: (_o, k, me) => (k === 'then' ? (ok) => ok({ data: null, error: { message: "Could not find the 'reviews_enabled' column of 'profiles' in the schema cache" } }) : () => me) })
        : update(p));
      return q;
    };
    const r = await save({ bio: 'Kept', reviews_enabled: false });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('REVIEWS_SETTING_UNAVAILABLE');
    expect(tables.profiles[0].bio).toBe('Kept');
  });
});

describe('completed booking', () => {
  const { resolveTemplate, resolveString } = require('../../services/email/placeholderResolver');
  const tpl = require('../../config/emailTemplates').find((t) => t.event_key === 'BOOKING_COMPLETED_CUSTOMER');
  const complete = async () => {
    const { markBookingCompleted } = require('../../controllers/bookingController');
    await markBookingCompleted({ id: 'bk1', host_id: 'h1', guest_id: 'buyer', guest_name: 'B', guest_email: 'b@x.in', guest_phone: '9', scheduled_at: NOW, payment_status: 'paid', services: { title: 'Call', duration: 30 }, profiles: { name: 'Asha', username: 'asha' } });
    const { data } = mockSend.mock.calls.map(([a]) => a).find((a) => a.event === 'BOOKING_COMPLETED_CUSTOMER');
    const mail = resolveTemplate(tpl, data.emailData, {});
    const text = [mail.subject, mail.html, mail.ctaLabel, mail.ctaUrl, resolveString(tpl.preview_text, data.emailData).text].join(' ');
    return { data, mail, text, inApp: mockInApp.mock.calls.map(([a]) => a).find((a) => a.type === 'BOOKING_COMPLETED') };
  };

  test('on: asks for a review, as before', async () => {
    const { data, mail, inApp } = await complete();
    expect(mail).toMatchObject({ ctaLabel: 'Leave a review' });
    expect(mail.ctaUrl).toMatch(/\/review\/bk1$/);
    expect(mail.html).toContain('A quick review helps them');
    expect(data.phone).toBe('9');
    expect(inApp).toMatchObject({ body: 'Leave a review', link: '/review/bk1' });
  });

  test('off: a plain thank-you by email and in the app, no WhatsApp, not a word about reviews', async () => {
    await hostReviews.setReviewsEnabled('h1', false);
    const { data, mail, text, inApp } = await complete();
    expect(text).not.toMatch(/review|\{\{/i);
    expect(mail.html).toContain('Thank you for booking with Asha.');
    expect(mail.ctaLabel).toBe('Book again');
    expect(mail.ctaUrl).toMatch(/\/asha$/);
    expect(data.phone).toBeUndefined();
    expect(inApp).toMatchObject({ title: 'Session completed', body: 'Thank you for booking with Asha', link: '/user/my-bookings/bk1' });
  });
});
