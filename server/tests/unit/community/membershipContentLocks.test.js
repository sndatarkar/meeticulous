'use strict';
// A members-only post is locked on EVERY path, not only in the feed: teaser fields, replies,
// likes, saves, votes, profile activity, crawler pages, sitemap, mentions, photos.
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(), storage: { from: jest.fn() } } }));
jest.mock('../../../services/featureFlags', () => ({ isFeatureEnabled: jest.fn(async () => true) }));
jest.mock('../../../utils/inAppNotify', () => ({ inAppNotify: jest.fn() }));
jest.mock('../../../services/notificationEngine', () => ({ send: jest.fn(async () => ({})) }));

const { supabaseAdmin } = require('../../../config/supabase');
const { inAppNotify } = require('../../../utils/inAppNotify');
const fakeDb = require('../../helpers/fakeDb');
const store = require('../../../services/community/store');
const ctrl = require('../../../controllers/communityController');
const { postToTeaser } = require('../../../services/community/entitlement');
const { computeIndexable } = require('../../../services/community/indexable');
const privateMedia = require('../../../services/community/privateMedia');

const id = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const HOST = id(1), MEMBER = id(2), OUTSIDER = id(3), POST = id(10), PUB = id(11), REPLY = id(20), OPT = id(30);
const gated = { id: POST, kind: 'thread', format: 'poll', slug: 'g', author_id: HOST, status: 'visible', audience: 'tier', audience_tier_id: 't1', title: 'Growth numbers', body: 'SECRET BODY that must stay inside', teaser_line: null, like_count: 0, comment_count: 1 };
const pub = { ...gated, id: PUB, slug: 'p', audience: 'public', audience_tier_id: null };
const reply = { id: REPLY, post_id: POST, author_id: MEMBER, body: 'SECRET REPLY', status: 'visible', like_count: 0, created_at: '2026-12-01T00:00:00Z' };

let db;
const res = () => { const r = { code: 200, headers: {} }; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.set = () => r; r.vary = () => r; return r; };
const call = async (fn, uid, { body = {}, params = {}, query = {} } = {}) => { const r = res(); await fn({ user: uid ? { id: uid } : null, body, params, query, communityMember: null }, r); return r; };

beforeEach(() => {
  jest.restoreAllMocks(); inAppNotify.mockClear(); store.resetReadCaches();
  db = fakeDb({
    community_posts: [gated, pub],
    community_membership_tiers: [{ id: 't1', name: 'Pro', type: 'paid', price_inr: 499 }],
    community_membership_subscriptions: [{ member_id: MEMBER, host_id: HOST, status: 'active', current_period_end: new Date(Date.now() + 864e5).toISOString(), tier: { type: 'paid', price_inr: 499 } }],
    community_comments: [reply],
    profiles: [HOST, MEMBER, OUTSIDER].map((x) => ({ id: x, username: `u${x.slice(-1)}`, first_name: 'A', is_host: x === HOST, is_banned: false })),
    community_members: [], community_spaces: [], community_media: [], community_reactions: [], community_saves: [], in_app_notifications: [],
  });
  supabaseAdmin.from.mockImplementation((t) => db.from(t));
  jest.spyOn(store, 'viewContext').mockResolvedValue({ bannedAuthorIds: new Set(), blockedPairs: new Set() });
  jest.spyOn(store, 'bannedAuthorIds').mockResolvedValue(new Set());
});

describe('who a post is open to', () => {
  test.each([['the author', HOST, true], ['a member of the tier', MEMBER, true], ['someone else', OUTSIDER, false], ['a visitor', null, false]])('%s', async (_n, viewer, open) => {
    const s = await store.unlockedPostIds([gated, pub], viewer);
    expect(s.has(POST)).toBe(open);
    expect(s.has(PUB)).toBe(true);
  });
  test('entitlement cannot be read: locked', async () => {
    supabaseAdmin.from.mockImplementation(() => { throw new Error('db down'); });
    expect((await store.unlockedPostIds([gated, pub], MEMBER)).has(POST)).toBe(false);
  });
});

test('a teaser carries the title and tier, and nothing from inside', () => {
  const t = postToTeaser({ ...gated, media: [{ url: 'x' }], poll: { options: [{ label: 'SECRET OPTION' }] }, service: { title: 'SECRET SERVICE' }, slot_drop: { slots: [1] }, collaborators: [], is_indexable: true, author: { id: HOST } }, { requiredTier: { name: 'Pro' } });
  expect(JSON.stringify(t)).not.toContain('SECRET');
  expect(t).toMatchObject({ locked: true, title: 'Growth numbers', teaser: 'Members-only post', poll: null, service: null, slot_drop: null, media: [], is_indexable: false, lock: { tier_name: 'Pro' } });
  expect(postToTeaser({ ...gated }, { teaserLine: 'How we got to 100' }).teaser).toBe('How we got to 100');
});

describe('someone who is not entitled cannot act on it', () => {
  test('reply', async () => {
    const ins = jest.spyOn(store, 'insertComment');
    const r = await call(ctrl.createComment, OUTSIDER, { params: { id: POST }, body: { body: 'hello there' } });
    expect(r.code).toBe(403); expect(r.body.code).toBe('MEMBERS_ONLY');
    expect(ins).not.toHaveBeenCalled();
  });
  test.each([['the post', 'post', POST], ['a reply on it', 'comment', REPLY]])('like %s', async (_n, type, target) => {
    const add = jest.spyOn(store, 'addReaction').mockResolvedValue();
    expect((await call(ctrl.addReaction, OUTSIDER, { body: { target_type: type, target_id: target } })).code).toBe(403);
    expect(add).not.toHaveBeenCalled();
    expect((await call(ctrl.addReaction, MEMBER, { body: { target_type: type, target_id: target } })).code).toBe(200);
  });
  test('vote, or see the results', async () => {
    jest.spyOn(store, 'loadPollsByPost').mockResolvedValue(new Map([[POST, { closes_at: new Date(Date.now() + 1e6).toISOString(), options: [{ id: OPT }] }]]));
    const vote = jest.spyOn(store, 'votePoll').mockResolvedValue({ total_votes: 1 });
    const r = await call(ctrl.votePoll, OUTSIDER, { params: { id: POST }, body: { option_id: OPT } });
    expect(r.code).toBe(403); expect(r.body.poll).toBeUndefined(); expect(vote).not.toHaveBeenCalled();
    expect((await call(ctrl.votePoll, MEMBER, { params: { id: POST }, body: { option_id: OPT } })).code).toBe(200);
  });
  test('vote on a removed post', async () => {
    jest.spyOn(store, 'getPost').mockResolvedValue({ ...pub, status: 'removed' });
    expect((await call(ctrl.votePoll, MEMBER, { params: { id: PUB }, body: { option_id: OPT } })).code).toBe(404);
  });
});

test('profile activity leaves out replies made under a locked post', async () => {
  jest.spyOn(store, 'listAuthorPosts').mockResolvedValue([]);
  jest.spyOn(store, 'listAuthorComments').mockResolvedValue([reply]);
  jest.spyOn(store, 'hydrateItems').mockResolvedValue([]);
  jest.spyOn(store, 'hydrateComments').mockImplementation(async (rows) => rows);
  expect(JSON.stringify((await call(ctrl.authorActivity, null, { params: { id: MEMBER } })).body)).not.toContain('SECRET');
  expect((await call(ctrl.authorActivity, HOST, { params: { id: MEMBER } })).body.comments).toHaveLength(1);
});

test('a crawler page for a locked post has no replies and is not indexed', async () => {
  const { resolveCommunityItem } = require('../../../controllers/prerenderCommunity');
  jest.spyOn(store, 'getPostBySlug').mockResolvedValue({ ...gated, is_indexable: true });
  jest.spyOn(store, 'listCommentRows').mockResolvedValue([reply]);
  jest.spyOn(store, 'loadPollsByPost').mockResolvedValue(new Map());
  const { hydrateItems } = store;
  jest.spyOn(store, 'hydrateItems').mockImplementation(async (rows) => { try { return await hydrateItems(rows, null); } catch { return rows.map((x) => postToTeaser({ ...x, url: '/community/t/g', media: [], author: { id: HOST, display_name: 'H' } })); } });
  jest.spyOn(store, 'hydrateComments').mockImplementation(async (rows) => rows.map((c) => ({ ...c, author: { display_name: 'M' } })));
  const out = await resolveCommunityItem('t', 'g');
  expect(JSON.stringify(out)).not.toContain('SECRET');
  expect(out.buildHtmlArgs.robots).toBe('noindex,follow');
});

test('a gated post never goes in the sitemap', () => {
  const long = { status: 'visible', kind: 'thread', body: 'x'.repeat(500) };
  expect(computeIndexable({ ...long, audience: 'public' })).toBe(true);
  expect(computeIndexable({ ...long, audience: 'tier' })).toBe(false);
  expect(computeIndexable({ ...long, audience: 'free_subscribers' })).toBe(false);
});

test('a mention inside a gated post only reaches people who can open it', async () => {
  const notify = require('../../../services/community/notify');
  await notify.onMentions({ item: gated, comment: null, usernames: ['u2', 'u3'], actorId: HOST });
  expect(inAppNotify.mock.calls.map((c) => c[0].userId)).toEqual([MEMBER]);
});

describe('photos on a members-only post', () => {
  const PUBLIC = 'https://db.test/storage/v1/object/public/images/community/';
  let bucket;
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://db.test';
    bucket = {
      copy: jest.fn(async () => ({ error: null })), remove: jest.fn(async () => ({ error: null })),
      createSignedUrls: jest.fn(async (paths) => ({ data: paths.map((p) => ({ path: p, signedUrl: `signed:${p}` })), error: null })),
    };
    supabaseAdmin.storage.from.mockReturnValue(bucket);
  });
  test('are copied to the private bucket; the stored address is not a link', async () => {
    const rows = await privateMedia.copyToPrivate([{ url: `${PUBLIC}${HOST}_1.jpg`, alt: 'a' }], HOST);
    expect(rows).toEqual([{ url: `private:community/${HOST}_1.jpg`, alt: 'a' }]);
    expect(bucket.copy).toHaveBeenCalledWith(`community/${HOST}_1.jpg`, `community/${HOST}_1.jpg`, { destinationBucket: 'community-private' });
  });
  test('only the uploader’s own photo can be moved', async () => {
    await expect(privateMedia.copyToPrivate([{ url: `${PUBLIC}${OUTSIDER}_1.jpg` }], HOST)).rejects.toMatchObject({ code: 'MEDIA_NOT_ALLOWED' });
    expect(bucket.copy).not.toHaveBeenCalled();
  });
  test('if the copy fails the post is refused, not published with a public photo', async () => {
    bucket.copy.mockResolvedValue({ error: { message: 'Bucket not found' } });
    await expect(privateMedia.copyToPrivate([{ url: `${PUBLIC}${HOST}_1.jpg` }], HOST)).rejects.toMatchObject({ code: 'PRIVATE_MEDIA_UNAVAILABLE' });
  });
  test('a copy made by an earlier try is reused, so a retry can finish', async () => {
    bucket.copy.mockResolvedValue({ error: { message: 'The resource already exists', statusCode: '409' } });
    expect(await privateMedia.copyToPrivate([{ url: `${PUBLIC}${HOST}_1.jpg` }], HOST)).toHaveLength(1);
  });
  test('a photo also used in a public post is not taken from it', async () => {
    db.tables.community_media = [{ id: 'm', post_id: PUB, url: `${PUBLIC}${HOST}_1.jpg` }];
    await privateMedia.removePublic([{ url: `${PUBLIC}${HOST}_1.jpg` }, { url: `${PUBLIC}${HOST}_2.jpg` }]);
    expect(bucket.remove).toHaveBeenCalledWith([`community/${HOST}_2.jpg`]);
  });
  test('open posts get a signed link; a link that cannot be signed is dropped', async () => {
    const items = () => [{ media: [{ url: 'private:community/a.jpg', alt: 'a' }, { url: 'https://x/pub.jpg' }] }, { media: [] }];
    expect((await privateMedia.signItems(items()))[0].media.map((m) => m.url)).toEqual(['signed:community/a.jpg', 'https://x/pub.jpg']);
    bucket.createSignedUrls.mockResolvedValue({ data: null, error: { message: 'x' } });
    expect((await privateMedia.signItems(items()))[0].media.map((m) => m.url)).toEqual(['https://x/pub.jpg']);
  });
});

describe('moving photos of posts that were already gated', () => {
  const { main } = require('../../../scripts/moveGatedMedia');
  const url = `https://db.test/storage/v1/object/public/images/community/${HOST}_1.jpg`;
  let bucket;
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://db.test';
    db.tables.community_media = [{ id: 'm1', post_id: POST, url }, { id: 'm2', post_id: PUB, url }, { id: 'm3', post_id: POST, url: 'private:community/done.jpg' }];
    bucket = { copy: jest.fn(async () => ({ error: null })), remove: jest.fn(async () => ({ error: null })) };
    supabaseAdmin.storage.from.mockReturnValue(bucket);
  });
  test('a dry run changes nothing', async () => {
    expect(await main({ apply: false, log: () => {} })).toMatchObject({ found: 1, moved: 0 });
    expect(bucket.copy).not.toHaveBeenCalled();
  });
  test('apply moves only the public photos of gated posts', async () => {
    expect(await main({ apply: true, log: () => {} })).toMatchObject({ found: 1, moved: 1, failed: 0 });
    expect(db.tables.community_media.map((m) => m.url)).toEqual([`private:community/${HOST}_1.jpg`, url, 'private:community/done.jpg']);
    expect(bucket.remove).not.toHaveBeenCalled(); // the public post still uses that file
  });
  test('a failed copy leaves the photo where it was', async () => {
    bucket.copy.mockResolvedValue({ error: { message: 'no bucket' } });
    expect((await main({ apply: true, log: () => {} })).failed).toBe(1);
    expect(bucket.remove).not.toHaveBeenCalled();
    expect(db.tables.community_media[0].url).toBe(url);
  });
});
