'use strict';
/**
 * A host closes their public page: the page, its lists and every new sale go, and the people
 * who already paid keep what they have. Real routes and controllers over an in-memory database.
 * The two route tables are also the guard: a route that loses its check fails here.
 */
const mockFakeDb = require('../helpers/fakeDb');
const mockDb = { from: null, rpc: async () => ({ data: 1, error: null }) };
jest.mock('../../config/supabase', () => ({ supabaseAdmin: mockDb, supabase: mockDb }));
const mockAs = (req, _res, next) => { const id = req.headers['x-user']; if (id) req.user = { id, email: `${id}@x.in` }; next(); };
jest.mock('../../middleware/authMiddleware', () => ({
  optionalProtect: mockAs, requireHost: (_q, _s, n) => n(),
  protect: (req, res, next) => mockAs(req, res, () => (req.user ? next() : res.status(401).json({}))),
}));
jest.mock('../../middleware/requireFeature', () => ({ requireFeature: () => (_q, _s, n) => n() }));
jest.mock('../../middleware/security', () => new Proxy({}, { get: () => (_q, _s, n) => n() }));
jest.mock('../../services/featureFlags', () => ({ isFeatureEnabled: async (k) => k !== 'membership_storefront_v2' }));
jest.mock('../../services/couponService', () => ({ validate: jest.fn(async () => ({ ok: true, coupon: { id: 'c1', code: 'ALL' }, discount: 500 })) }));
jest.mock('../../services/payoutEligibility', () => ({
  ...jest.requireActual('../../services/payoutEligibility'),
  sellerReadiness: async () => ({ ready: true }), readySellers: async (ids) => new Set(ids),
}));
const mockOrders = { create: jest.fn(async () => ({ id: 'order_1', amount: 1, currency: 'INR' })) };
jest.mock('../../services/razorpayConfig', () => ({ getClient: async () => ({ orders: mockOrders }), getKeyId: async () => 'k', getKeySecret: async () => 's' }));
const mockStart = jest.fn(async () => ({ id: 'sub_1' }));
jest.mock('../../services/membershipBillingService', () => ({ startPaidSubscription: mockStart, cancelForMember: jest.fn(async () => ({ canceled: true })) }));
const mockChange = jest.fn(async () => ({ subscription: { id: 'sub_2' }, change: { kind: 'restart', dueNowInr: 0, remainingDays: 1 } }));
jest.mock('../../services/membershipPlanChange', () => ({ startPlanChange: mockChange }));
jest.mock('../../services/razorpaySubscriptions', () => ({ mandateAmount: async () => null }));
jest.mock('../../services/community/membershipNotify', () => ({ newMember: jest.fn(), welcome: jest.fn() }));
jest.mock('../../utils/productEmail', () => ({ sendProductDownloadEmail: jest.fn(), notifyProductWhatsApp: jest.fn() }));
const mockBackground = [];
jest.mock('../../utils/background', () => ({ runInBackground: (label, fn) => { mockBackground.push([label, fn]); } }));
const mockTellMembers = jest.fn(async () => {});
jest.mock('../../services/community/suspendedHostEmails', () => ({ run: mockTellMembers }));

const mockAudit = jest.fn(async () => {});
jest.mock('../../services/auditService', () => ({ audit: mockAudit }));
const mockPerms = [];
jest.mock('../../middleware/adminMiddleware', () => ({ requireAdmin: (perm) => (req, _s, n) => { mockPerms.push(perm); n(); } }));

const request = require('supertest');
const express = require('express');
const hostPage = require('../../services/hostPage');
const responseCache = require('../../services/responseCache');

const app = express();
app.use(express.json());
for (const [path, file] of Object.entries({
  '/api/host': 'hostRoutes', '/api/services': 'serviceRoutes', '/api/products': 'productRoutes', '/api/courses': 'courseRoutes',
  '/api/memberships': 'membershipRoutes', '/api/reviews': 'reviewRoutes', '/api/vendors': 'badgePublicRoutes', '/api/username': 'usernameRoutes',
  '/api/bookings': 'bookingRoutes', '/api/payment': 'paymentRoutes', '/api/platform-reviews': 'platformReviewRoutes',
  '/api/lists': 'listRoutes', '/prerender': 'prerenderRoutes',
  '/api/admin/host360': 'host360Routes', '/api/blogs': 'blogRoutes',
  '/api/admin/guest360': 'guest360Routes',
})) app.use(path, require(`../../routes/${file}`));
app.put('/api/admin/users/:id', require('../../controllers/adminController').updateUser);

const LATER = '2099-01-01T00:00:00.000Z';
const PAGE_CLOSED = { message: 'This host has closed their page.', code: 'HOST_PAGE_CLOSED' };
const SUSPENDED = { message: 'This account is suspended for violating Meeticulous policies.', code: 'HOST_SUSPENDED' };
const SALE_CLOSED = { message: "This host isn't taking new bookings or orders.", code: 'HOST_PAGE_CLOSED' };

let tables;
const seed = (state) => { // false | true (closed by the host) | 'suspended'
  const closed = state === true;
  const asha = { id: 'h1', username: 'asha', name: 'Asha', role: 'host', is_host: true, is_verified: true, is_banned: state === 'suspended', is_indexable: true, onboarding_completed: true, primary_category: 'yoga', plan: 'free', page_closed: closed };
  const embed = { profiles: asha };
  const program = { id: 'pr1', host_id: 'h1', name: 'Club', status: 'live' };
  const tier = (id, type, price) => ({ id, program_id: 'pr1', name: id, type, status: 'live', price_inr: price, position: 1, program, benefits: [] });
  const tiers = [tier('t_free', 'free', 0), tier('t_paid', 'paid', 100), tier('t_more', 'paid', 300)];
  tables = {
    profiles: [asha,
      { id: 'h2', username: 'ravi', name: 'Ravi', role: 'host', is_host: true, is_verified: true, is_banned: false, is_indexable: true, onboarding_completed: true, primary_category: 'yoga', page_closed: false },
      { id: 'buyer', username: null, name: 'B', email: 'b@x.in', phone: '9000000001', role: 'guest' }, { id: 'other', role: 'guest' }],
    username_history: [{ username: 'asha-old', user_id: 'h1', is_current: false }, { username: 'asha', user_id: 'h1', is_current: true }],
    services: [{ id: 's1', host_id: 'h1', title: 'Call', slug: 'call', price: 0, duration: 30, is_active: true, is_indexable: true, ...embed }],
    availability: [{ host_id: 'h1' }],
    products: [
      { id: 'p1', host_id: 'h1', title: 'Guide', slug: 'guide', price: 500, is_active: true, file_url: 'f.pdf', ...embed },
      { id: 'p2', host_id: 'h1', title: 'Free', slug: 'free', price: 0, is_active: true, file_url: 'g.pdf', ...embed }],
    product_purchases: [
      { id: 'pp1', product_id: 'p1', buyer_id: 'buyer', payment_status: 'paid', download_token: 'tok1', download_token_expires_at: LATER, download_count: 0, created_at: '1' },
      { id: 'pp2', product_id: 'p2', buyer_id: 'buyer', payment_status: 'paid', download_token: 'tok2', download_token_expires_at: LATER, download_count: 0, created_at: '1', buyer_email: 'had@x.in' },
      { id: 'pp3', product_id: 'p1', buyer_id: 'other', payment_status: 'pending', download_token: 'tok3', download_token_expires_at: LATER, download_count: 0, created_at: '1' }],
    courses: [
      { id: 'c1', host_id: 'h1', title: 'Course', slug: 'course', price: 500, is_active: true, course_lessons: [], ...embed },
      { id: 'c2', host_id: 'h1', title: 'Free course', slug: 'free-course', price: 0, is_active: true, course_lessons: [], ...embed }],
    course_purchases: [
      { id: 'cp1', course_id: 'c1', buyer_id: 'buyer', payment_status: 'paid' },
      { id: 'cp2', course_id: 'c1', buyer_id: 'other', payment_status: 'pending' }],
    community_membership_programs: [{ ...program, tiers }],
    community_membership_tiers: tiers,
    community_membership_subscriptions: [{ id: 'ms1', member_id: 'buyer', host_id: 'h1', tier_id: 't_paid', status: 'active', razorpay_subscription_id: 'sub_0', billing_cadence: 'monthly', current_period_end: LATER, tier: tiers[1] }],
    vendor_badges: [{ id: 'vb1', vendor_id: 'h1', badge_id: 'b1', assigned_at: '2026-01-01', revoked_at: null, badges: { id: 'b1', name: 'B', slug: 'b', is_negative: false, status: 'active' } }],
    badges: [{ id: 'b1', name: 'B', slug: 'b', is_negative: false, status: 'active' }],
    platform_reviews: [{ id: 'r1', user_id: 'h1', reviewer_role: 'host', rating: 5, body: 'x', status: 'approved', consent_public: true }],
    categories: [{ slug: 'yoga', label: 'Yoga', status: 'active' }], reviews: [], bookings: [],
  };
  mockDb.from = mockFakeDb(tables).from;
};

const load = async (closed) => { seed(closed); hostPage.clear(); await responseCache.clear(); jest.clearAllMocks(); };
beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });

const PUBLIC_READS = [
  '/api/host/asha', '/api/host/asha/call', '/api/host/asha/testimonials',
  '/api/services/public/call', '/api/services/public/asha/call', '/api/bookings/service/s1',
  '/api/products/host/asha', '/api/products/p1', '/api/products/p/asha/guide',
  '/api/courses/host/asha', '/api/courses/p/asha/course',
  '/api/memberships/space/asha', '/api/reviews/asha', '/api/vendors/asha/badges', '/api/vendors/asha/badges/b1',
];

describe('public pages', () => {
  test.each(PUBLIC_READS)('%s: 404 while closed, back when reopened', async (path) => {
    await load(false);
    expect((await request(app).get(path)).status).toBe(200); // also fills the server cache
    await hostPage.setHostPageClosed('h1', true);
    const shut = await request(app).get(path);
    expect(shut.status).toBe(404);
    expect(shut.body).toMatchObject(PAGE_CLOSED);
    expect(shut.headers['cache-control']).toBe('no-store');
    await hostPage.setHostPageClosed('h1', false);
    expect((await request(app).get(path)).status).toBe(200);
  });

  test.each(PUBLIC_READS)('%s: 404 with the reason while the host is suspended', async (path) => {
    await load(false);
    expect((await request(app).get(path)).status).toBe(200);
    await load('suspended');
    const shut = await request(app).get(path);
    expect(shut.status).toBe(404);
    expect(shut.body).toMatchObject(SUSPENDED);
    expect(JSON.stringify(shut.body)).not.toMatch(/asha/i);
    expect(shut.headers['cache-control']).toBe('no-store');
  });

  test('the product page answer carries what "get your link again" needs, nothing else', async () => {
    await load(true);
    expect((await request(app).get('/api/products/p/asha/guide')).body).toEqual({ ...PAGE_CLOSED, product_id: 'p1' });
  });

  test('product by id: checked by the host, not by a name that can change, and the host id stays inside', async () => {
    await load(true);
    tables.products[0].profiles = { ...tables.products[0].profiles, username: 'asha-new' };
    expect((await request(app).get('/api/products/p1')).body).toEqual(PAGE_CLOSED);
    await load(false);
    expect((await request(app).get('/api/products/p1')).body).not.toHaveProperty('host_id');
  });

  test.each(['/prerender/asha', '/prerender/asha/call', '/prerender/asha/products', '/prerender/asha/products/guide', '/prerender/asha/courses/course'])(
    '%s: crawlers get 404 and noindex', async (path) => {
      await load(false);
      expect((await request(app).get(path)).status).toBe(200);
      for (const state of [true, 'suspended']) {
        await load(state);
        const r = await request(app).get(path);
        expect(r.status).toBe(404);
        expect(r.headers['x-robots-tag']).toBe('noindex');
        expect(r.text).not.toMatch(/asha/i);
      }
    });

  test.each([true, 'suspended'])('username lookup (%s): the page is not found, an old name still leads buyers to the current one', async (state) => {
    await load(state);
    expect((await request(app).get('/api/username/resolve/asha')).status).toBe(404);
    expect((await request(app).get('/api/username/resolve/asha-old')).body).toMatchObject({ found: true, current: 'asha' });
    expect((await request(app).get('/api/username/resolve/ravi')).status).toBe(200);
  });

  test.each([true, 'suspended'])('a platform review stays, without a link to the closed page (%s)', async (state) => {
    await load(state);
    expect((await request(app).get('/api/platform-reviews')).body.reviews[0]).toMatchObject({ name: 'Asha', username: null });
  });
});

const NEW_SALES = {
  booking: ['/api/bookings', { service_id: 's1', scheduled_at: LATER, guest_name: 'N' }],
  'service coupon preview': ['/api/bookings/coupon/validate', { code: 'ALL', service_id: 's1' }],
  'product coupon preview': ['/api/bookings/coupon/validate', { code: 'ALL', product_id: 'p1' }],
  'product order': ['/api/payment/create-product-order', { product_id: 'p1', buyer_email: 'n@x.in' }],
  'free product claim': ['/api/products/free-download', { product_id: 'p2', buyer_email: 'n@x.in' }],
  'course coupon preview': ['/api/courses/coupon/validate', { course_id: 'c1', code: 'ALL' }],
  'course order': ['/api/courses/create-order', { course_id: 'c1' }],
  'free course': ['/api/courses/enroll-free', { course_id: 'c2' }],
  'course with a 100% code': ['/api/courses/enroll-free', { course_id: 'c1', coupon_code: 'ALL' }],
  'free membership': ['/api/memberships/join', { tier_id: 't_free' }],
  'paid membership': ['/api/memberships/subscribe', { tier_id: 't_paid', cadence: 'monthly' }],
};

describe('new sales', () => {
  test.each(Object.entries(NEW_SALES))('%s is refused before anything is written or charged', async (_n, [path, body]) => {
    await load(true);
    const before = JSON.stringify(tables);
    const rpc = jest.spyOn(mockDb, 'rpc');
    const r = await request(app).post(path).set('x-user', 'newcomer').send(body);
    expect(r.status).toBe(409);
    expect(r.body).toEqual(SALE_CLOSED);
    expect(JSON.stringify(tables)).toBe(before);
    for (const call of [mockOrders.create, mockStart, mockChange, rpc]) expect(call).not.toHaveBeenCalled();
    // The same request on an open page gets past the check.
    await load(false);
    expect((await request(app).post(path).set('x-user', 'newcomer').send(body)).body.code).not.toBe('HOST_PAGE_CLOSED');
  });

  test.each(Object.entries(NEW_SALES))('%s is refused for a suspended host', async (_n, [path, body]) => {
    await load('suspended');
    const before = JSON.stringify(tables);
    const r = await request(app).post(path).set('x-user', 'newcomer').send(body);
    expect([r.status, r.body]).toEqual([409, { ...SALE_CLOSED, code: 'HOST_SUSPENDED' }]);
    expect(JSON.stringify(tables)).toBe(before);
    for (const call of [mockOrders.create, mockStart, mockChange]) expect(call).not.toHaveBeenCalled();
  });

  test.each([[true, 'HOST_PAGE_CLOSED'], ['suspended', 'HOST_SUSPENDED']])('a member (%s) cannot move to another tier, and can still repair or cancel the one they have', async (state, code) => {
    await load(state);
    const as = (path, body) => request(app).post(path).set('x-user', 'buyer').send(body);
    expect((await as('/api/memberships/subscribe', { tier_id: 't_more', cadence: 'monthly' })).body).toEqual({ ...SALE_CLOSED, code });
    expect(mockChange).not.toHaveBeenCalled();
    expect((await as('/api/memberships/renew-mandate', { host_id: 'h1' })).status).toBe(201);
    expect((await as('/api/memberships/cancel', { host_id: 'h1' })).status).toBe(200);
  });

  test('bad input is still answered first', async () => {
    await load(true);
    expect((await request(app).post('/api/bookings').set('x-user', 'n').send({ service_id: 's1', scheduled_at: 'x' })).status).toBe(400);
    expect((await request(app).post('/api/payment/create-product-order').send({ product_id: 'p1', buyer_email: 'x' })).status).toBe(400);
  });
});

describe('people who already bought', () => {
  const product = (q, user) => { const r = request(app).get(`/api/products/p/asha/guide${q}`); return user ? r.set('x-user', user) : r; };
  const course = (user) => { const r = request(app).get('/api/courses/p/asha/course'); return user ? r.set('x-user', user) : r; };

  const STATES = [[true, 'HOST_PAGE_CLOSED'], ['suspended', 'HOST_SUSPENDED']];

  test.each(STATES)('product page (%s) opens for a buyer, by link or signed in, and is never shared', async (state, closed_code) => {
    await load(state);
    for (const r of [await product('?dl=tok1'), await product('', 'buyer')]) {
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ id: 'p1', page_closed: true, closed_code, moreProducts: [] });
      expect(r.headers['cache-control']).toBe('private, no-store');
    }
    expect((await product('')).status).toBe(404); // the buyer's answer was not kept for others
  });

  test.each([
    ["another product's link", '?dl=tok2', undefined], ['an unpaid link', '?dl=tok3', undefined], ['a made-up link', '?dl=zzz', undefined],
    ['a repeated dl', '?dl=tok1&dl=tok1', undefined], ['another user', '', 'newcomer'], ['an unpaid purchase', '', 'other'],
  ])('product page stays shut for %s', async (_n, q, user) => {
    await load(true);
    expect((await product(q, user)).body).toMatchObject(PAGE_CLOSED);
  });

  test.each(STATES)('course page (%s) opens for a paid buyer only, and is never shared', async (state, closed_code) => {
    await load(state);
    const r = await course('buyer');
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ id: 'c1', page_closed: true, closed_code });
    expect(r.headers['cache-control']).toBe('private, no-store');
    for (const who of [undefined, 'newcomer', 'other']) expect((await course(who)).status).toBe(404);
  });

  test('open page: payload has no closed marker and is not made private', async () => {
    await load(false);
    const r = await product('', 'buyer');
    expect(r.body).not.toHaveProperty('page_closed');
    expect(r.headers['cache-control']).toBeUndefined();
  });

  test.each([true, 'suspended'])('downloads, course content, purchased lists, free link again and the member hub keep working (%s)', async (state) => {
    await load(state);
    const as = (p) => request(app).get(p).set('x-user', 'buyer');
    const file = await request(app).get('/api/products/download/tok1');
    expect(file.body.message || '').not.toMatch(/closed|suspended|isn't available/i);
    expect(file.body.code).toBeUndefined();
    expect((await as('/api/courses/c1/content')).status).toBe(200);
    expect((await as('/api/courses/purchased')).status).toBe(200);
    expect((await as('/api/products/purchased')).status).toBe(200);
    expect((await request(app).post('/api/products/free-download').set('x-user', 'buyer').send({ product_id: 'p2', buyer_email: 'had@x.in' })).body)
      .toMatchObject({ download_token: 'tok2', reused: true });
    const hub = await as('/api/memberships/my/asha');
    expect(hub.status).toBe(200);
    expect(hub.body.subscription.host).toMatchObject({ username: 'asha', page_closed: true });
    expect((await as('/api/memberships/my-subscriptions')).body.subscriptions[0].host.page_closed).toBe(true);
  });
});

describe('lists', () => {
  const names = (rows) => JSON.stringify(rows).includes('asha');
  test.each([
    ['explore services', async () => (await require('../../controllers/exploreController').buildCatalog())],
    ['explore courses', async () => require('../../services/exploreGoods').loadCourses()],
    ['explore products', async () => require('../../services/exploreGoods').loadProducts()],
    ['sitemap hosts', async () => require('../../services/sitemapService').fetchHosts()],
    ['sitemap services', async () => require('../../services/sitemapService').fetchServices()],
    ['badge holders', async () => (await require('../../services/badgeDirectory').getBadgePage('b')).holders],
    ['leaderboard', async () => {
      for (let i = 0; i < 12; i += 1) tables.bookings.push({ id: `bk${i}`, host_id: 'h1', status: 'completed', completed_at: new Date().toISOString() });
      const karma = require('../../services/karma/karmaService'); karma.invalidate();
      return (await karma.getLeaderboard()).hosts;
    }],
  ])('%s: listed while open, gone while closed', async (_n, read) => {
    await load(false);
    expect(names(await read())).toBe(true);
    for (const state of [true, 'suspended']) {
      await load(state);
      expect(names(await read())).toBe(false);
    }
  });

  test('profession counts and the directory leave the host out', async () => {
    await load(true);
    expect((await require('../../lib/professionIndexing').realHostCountsByProfession()).get('yoga')).toBe(1); // ravi only
    tables.service_categories = [{ name: 'Class', slug: 'class', primary_category: 'yoga', is_active: true }];
    const directory = express().use('/d', require('../../routes/servicesDirectoryRoutes'));
    expect((await request(directory).get('/d/yoga')).body.hosts.map((h) => h.username)).toEqual(['ravi']);
  });

  test('a stored weekly list is filtered on read: ranks close up, words and numbers match', async () => {
    const hosts = ['asha', 'ravi', 'c', 'd', 'e'].map((username, i) => ({ rank: i + 1, username, name: username === 'asha' ? 'Asha' : `N${i}`, rating: 5, bookings: 3, review_count: 1, from_price: 100 }));
    const row = { slug: 'best-professionals-in-india', host_count: 5, indexable: true, week_of: '2026-12-20', title: 'T', h1: 'H', description: 'D', data: { hosts, faqs: [{ q: 'Who?', a: 'Asha is ranked #1' }], stats: { hosts: 5 }, related: [] } };
    await load(false);
    tables.list_snapshots = [row];
    const { getList, indexableLists } = require('../../services/lists/listSnapshots');
    expect(await getList(row.slug)).toEqual(row);
    expect(await indexableLists()).toHaveLength(1);
    await load(true);
    tables.list_snapshots = [row];
    const list = await getList(row.slug);
    expect(list.data.hosts.map((h) => [h.rank, h.username])).toEqual([[1, 'ravi'], [2, 'c'], [3, 'd'], [4, 'e']]);
    expect(JSON.stringify(list)).not.toMatch(/asha/i);
    expect(list).toMatchObject({ host_count: 4, indexable: false, data: { stats: { hosts: 4 } } });
    expect(await indexableLists()).toHaveLength(0);
  });

  test('list replies are not served stale for more than ten minutes', async () => {
    await load(false);
    tables.list_snapshots = [{ slug: 'best-x-in-india', h1: 'H', title: 'T', description: 'D', host_count: 0, indexable: true, week_of: '2026-12-20', data: { hosts: [], faqs: [] } }];
    for (const path of ['/api/lists', '/api/lists/best-x-in-india', '/prerender/lists', '/prerender/lists/best-x-in-india']) {
      const r = await request(app).get(path);
      expect([path, r.status, r.headers['cache-control']]).toEqual([path, 200, 'public, max-age=600, s-maxage=3600, stale-while-revalidate=600']);
    }
  });

  test('@mention suggestions leave a closed host out', async () => {
    const { searchMentionable } = require('../../services/community/store');
    await load(false);
    expect((await searchMentionable('')).map((m) => m.username).sort()).toEqual(['asha', 'ravi']);
    await load(true);
    expect((await searchMentionable('')).map((m) => m.username)).toEqual(['ravi']);
  });

  test.each([true, 'suspended'])('community posts keep the name and lose the link (%s)', async (state) => {
    await load(state);
    tables.community_posts = [{ id: 'x1', kind: 'post', slug: 'x1', body: 'Hello', status: 'visible', author_id: 'h1', audience: 'public' }];
    tables.community_post_embeds = [{ post_id: 'x1', kind: 'service', position: 0, service_id: 's1' }, { post_id: 'x1', kind: 'slot', position: 1, service_id: 's1', slot_start: LATER }];
    const [item] = await require('../../services/community/store').hydrateItems(tables.community_posts, null);
    expect(item).toMatchObject({ body: 'Hello', author: { display_name: 'Asha', profile_url: null }, service: { booking_url: null } });
    expect(item.slot_drop.slots[0].booked).toBe(true);
    await load(false);
    const [open] = await require('../../services/community/store').hydrateItems([{ id: 'x1', kind: 'post', slug: 'x1', body: 'Hello', status: 'visible', author_id: 'h1' }], null);
    expect(open.author.profile_url).toBe('/asha');
  });
});

describe('changing the setting', () => {
  const HOST = '11111111-1111-4111-8111-111111111111';
  const save = (body) => request(app).put('/api/host/profile').set('x-user', 'h1').send(body);
  const withoutColumn = () => {
    const { from } = mockDb;
    const missing = { data: null, error: { code: 'PGRST204', message: "Could not find the 'page_closed' column of 'profiles' in the schema cache" } };
    mockDb.from = (t) => {
      const q = from(t);
      const { update } = q;
      q.update = (patch) => {
        if (!('page_closed' in patch)) return update(patch);
        const no = new Proxy({}, { get: (_o, k) => (k === 'then' ? (ok) => ok(missing) : () => no) });
        return no;
      };
      return q;
    };
  };

  test('a host closes and reopens their own page; Hidden is left as it was', async () => {
    await load(false);
    tables.profiles[0].is_indexable = false;
    const shut = await save({ page_closed: true, bio: 'New bio' });
    expect(shut.status).toBe(200);
    expect(shut.body).toMatchObject({ page_closed: true, bio: 'New bio' });
    expect(tables.profiles[0]).toMatchObject({ page_closed: true, is_indexable: false });
    expect((await request(app).get('/api/host/asha')).status).toBe(404);
    expect((await save({ page_closed: false })).body.page_closed).toBe(false);
    expect((await request(app).get('/api/host/asha')).status).toBe(200);
  });

  test.each(['true', 1, null])('page_closed: %p is refused and nothing is saved', async (value) => {
    await load(false);
    expect((await save({ page_closed: value, bio: 'x' })).status).toBe(400);
    expect(tables.profiles[0].bio).toBeUndefined();
  });

  test('a save that does not mention it changes nothing', async () => {
    await load(true);
    await save({ bio: 'x' });
    expect(tables.profiles[0].page_closed).toBe(true);
  });

  test('before the migration: a clear answer, and the rest of the profile is saved', async () => {
    await load(false);
    withoutColumn();
    const r = await save({ page_closed: true, bio: 'kept' });
    expect(r.status).toBe(503);
    expect(r.body.code).toBe('PAGE_CLOSE_UNAVAILABLE');
    expect(tables.profiles[0].bio).toBe('kept');
    expect((await save({ page_closed: false, bio: 'again' })).status).toBe(200); // already true
  });

  test('admin: same permission as suspend, audited, strict, shown in list and detail', async () => {
    await load(false);
    tables.profiles[0].id = HOST;
    const act = (closed) => request(app).post(`/api/admin/host360/${HOST}/actions/close-page`).send({ closed });
    expect((await act('yes')).status).toBe(400);
    mockPerms.length = 0;
    expect((await act(true)).body).toEqual({ ok: true, page_closed: true });
    expect(mockPerms).toEqual(['users.suspend']);
    expect(tables.profiles[0].page_closed).toBe(true);
    expect(mockAudit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: 'user.page_close', resource_id: HOST, before: { page_closed: false }, after: { page_closed: true },
    }));
    expect((await request(app).get('/api/admin/host360')).body.hosts.filter((h) => h.page_closed).map((h) => h.username)).toEqual(['asha']);
    expect((await request(app).get(`/api/admin/host360/${HOST}`)).body.host.page_closed).toBe(true);
    expect((await act(false)).body.page_closed).toBe(false);
    expect(mockAudit).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ action: 'user.page_reopen' }));
    withoutColumn();
    expect((await act(true)).status).toBe(503);
  });

  test.each([true, 'suspended'])('a blog comment keeps the name and loses the link (%s)', async (state) => {
    await load(state);
    tables.blog_comments = [{ id: 'bc1', blog_slug: 'post', status: 'approved', name: 'Asha', handle: 'asha', author_kind: 'host', body: 'Hi' }];
    expect((await request(app).get('/api/blogs/post/comments')).body.comments[0]).toMatchObject({ name: 'Asha', handle: null });
  });
});

describe('suspending from admin', () => {
  const HOST = '11111111-1111-4111-8111-111111111111';
  const open = async (over = {}) => {
    await load(false);
    Object.assign(tables.profiles[0], { id: HOST, ...over });
    for (const t of [tables.services, tables.products, tables.courses]) t.forEach((r) => { r.host_id = HOST; });
    tables.bookings = [{ id: 'bk', guest_id: HOST, guest_name: 'Asha', guest_email: 'asha@x.in', created_at: '1' }];
  };
  const PATHS = {
    'Host 360': (on) => request(app).post(`/api/admin/host360/${HOST}/actions/suspend`).send({ suspend: on }),
    'the users list': (on) => request(app).put(`/api/admin/users/${HOST}`).send({ is_banned: on }),
    'Guest 360, for a host who also books': (on) => request(app).post(`/api/admin/guest360/${encodeURIComponent('e:asha@x.in')}/actions/suspend`).send({ suspend: on }),
  };

  test.each(Object.entries(PATHS))('%s: the page closes and comes back at once', async (_n, suspend) => {
    await open();
    expect((await request(app).get('/api/host/asha')).status).toBe(200);
    expect((await suspend(true)).status).toBe(200);
    expect((await request(app).get('/api/host/asha')).body).toMatchObject(SUSPENDED);
    expect((await suspend(false)).status).toBe(200);
    expect((await request(app).get('/api/host/asha')).status).toBe(200);
  });

  test.each(Object.entries(PATHS))('%s: marks when it began, and the members are told after the answer, only on suspending', async (_n, suspend) => {
    await open(); mockBackground.length = 0;
    const tells = () => mockBackground.filter(([label]) => label === 'membership:host-suspended');
    expect((await suspend(true)).status).toBe(200);
    expect(Date.parse(tables.profiles[0].sessions_valid_after)).toBeGreaterThan(Date.now() - 60_000);
    expect(mockTellMembers).not.toHaveBeenCalled();
    expect(tells()).toHaveLength(1);
    await tells()[0][1]();
    expect(mockTellMembers).toHaveBeenCalledWith({ hostIds: [HOST] });
    await suspend(false);
    expect(tells()).toHaveLength(1);
    // What the emails read to tell one suspension from the next.
    expect(mockAudit.mock.calls.map(([, a]) => [a.after.is_banned, a.resource_id === HOST || a.after.profile_ids.includes(HOST)])).toEqual([[true, true], [false, true]]);
  });

  test('lifting a suspension leaves the page closed if the host had closed it', async () => {
    await open({ page_closed: true });
    await PATHS['Host 360'](true);
    expect((await request(app).get('/api/host/asha')).body).toMatchObject(SUSPENDED);
    const listed = (await request(app).get('/api/admin/host360')).body.hosts.find((h) => h.username === 'asha');
    expect(listed).toMatchObject({ is_banned: true, page_closed: true });
    await PATHS['Host 360'](false);
    expect((await request(app).get('/api/host/asha')).body).toMatchObject(PAGE_CLOSED);
  });

  test('the admin list does not call a suspended host\'s page closed by them', async () => {
    await open({ is_banned: true });
    expect((await request(app).get('/api/admin/host360')).body.hosts.find((h) => h.username === 'asha').page_closed).toBe(false);
  });

  test('a suspended guest changes nothing', async () => {
    await load(false);
    const before = (await request(app).get('/api/host/asha')).body;
    tables.bookings = [{ id: 'bk', guest_id: 'buyer', guest_name: 'B', guest_email: 'b@x.in', created_at: '1' }];
    const cleared = jest.spyOn(responseCache, 'bust');
    expect((await request(app).post(`/api/admin/guest360/${encodeURIComponent('e:b@x.in')}/actions/suspend`).send({ suspend: true })).status).toBe(200);
    expect(tables.profiles.find((p) => p.id === 'buyer').is_banned).toBe(true);
    expect(cleared).not.toHaveBeenCalled();
    cleared.mockRestore();
    expect((await hostPage.closedHosts()).ids.size).toBe(0);
    expect((await request(app).get('/api/host/asha')).body).toEqual(before);
  });

  test('every file that writes is_banned tells hostPage', () => {
    const fs = require('fs'); const path = require('path'); const root = path.join(__dirname, '../..');
    const files = ['controllers', 'services', 'routes', 'lib', 'utils', 'jobs'].filter((d) => fs.existsSync(path.join(root, d)))
      .flatMap((d) => fs.readdirSync(path.join(root, d), { recursive: true }).map((f) => path.join(root, d, String(f)))).filter((f) => f.endsWith('.js'));
    const writers = files.filter((f) => /(patch|updates?) = \{ is_banned|updates\.is_banned = |update\(\{[^}]*is_banned/.test(fs.readFileSync(f, 'utf8')));
    expect(writers.map((f) => path.basename(f)).sort()).toEqual(['adminController.js', 'guest360Controller.js', 'host360Controller.js']);
    for (const f of writers) expect(fs.readFileSync(f, 'utf8')).toMatch(/await suspensionChanged\(/);
  });
});

test('money already on its way is never checked: verify, webhook, renewals and paying for a booking', () => {
  const src = (f) => require('fs').readFileSync(require('path').join(__dirname, '../..', f), 'utf8');
  for (const f of ['services/membershipBillingService.js', 'services/membershipPlanChange.js', 'services/bookingCapture.js', 'controllers/manageBookingController.js']) {
    expect(src(f)).not.toMatch(/hostPage/);
  }
  const body = (text, name) => text.slice(text.indexOf(`const ${name} = async`)).split('\n};')[0];
  const pay = src('controllers/paymentController.js');
  for (const fn of ['createOrder', 'verifyPayment', 'verifyProductPayment', 'handleWebhook']) {
    expect(body(pay, fn).length).toBeGreaterThan(200);
    expect(body(pay, fn)).not.toMatch(/refuseClosedSale|isHostPageClosed|closedCode/);
  }
  const courses = src('controllers/courseController.js');
  for (const fn of ['verifyCoursePayment', 'materializeCoursePurchase']) expect(body(courses, fn)).not.toMatch(/refuseClosedSale|isHostPageClosed|closedCode/);
});
