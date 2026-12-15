'use strict';
/**
 * Blog comments + reactions, public and admin, over the real routers with an
 * in-memory database. Comments are anonymous, so nothing is public until approved.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('./fakeSupabase').makeFakeSupabase() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn().mockResolvedValue({ sent: true }) }));
jest.mock('../../services/auditService', () => ({ audit: jest.fn().mockResolvedValue() }));

const express = require('express');
const request = require('supertest');
const { supabaseAdmin: db } = require('../../config/supabase');
const { adminAlert } = require('../../utils/adminAlert');
const { audit } = require('../../services/auditService');
const responseCache = require('../../services/responseCache');
const { skipWhenOpen } = require('../../middleware/security');
const blogRoutes = require('../../routes/blogRoutes');
const admin = require('../../controllers/blogCommentController');

const app = express();
app.use(express.json());
app.use('/api/blogs', blogRoutes);
app.use((req, _res, next) => { req.admin = { id: 'a1', email: 'mod@x.test' }; next(); });
app.get('/admin/blog-comments', admin.adminList);
app.patch('/admin/blog-comments/:id', admin.adminModerate);

const VISITOR = '11111111-2222-4333-8444-555555555555';
const CID = '99999999-2222-4333-8444-555555555555';
const comment = (o = {}) => ({ name: 'Asha', body: 'Useful, thank you.', ...o });
const post = (body, slug = 'live') => request(app).post(`/api/blogs/${slug}/comments`).send(body);

beforeEach(async () => {
  jest.clearAllMocks();
  process.env.OPEN_ACCESS_UNTIL = String(Date.now() + 3600e3); // limiter off, tested on its own
  await responseCache.clear();
  db._reset({
    blogs: [
      { slug: 'live', title: 'Live post', status: 'published', published_at: '2026-01-01T00:00:00Z', body: [], summary: ['One', 'Two'] },
      { slug: 'draft', title: 'Draft', status: 'draft', published_at: '2026-01-01T00:00:00Z' },
      { slug: 'future', title: 'Future', status: 'published', published_at: '2999-01-01T00:00:00Z' },
    ],
    profiles: [{ id: 'h1', username: 'asha-rao' }],
  });
});
afterAll(() => { delete process.env.OPEN_ACCESS_UNTIL; });

test('the open-access switch really is what turns the limiter off here', () => {
  expect(skipWhenOpen()).toBe(true);
});

describe('posting a comment', () => {
  test('is stored as pending and stays off the public list until approved', async () => {
    const res = await post(comment({ role: 'Coach', handle: '@Asha-Rao' }));
    expect(res.status).toBe(201);
    expect(db._rows('blog_comments')[0]).toMatchObject({ blog_slug: 'live', name: 'Asha', role: 'Coach', handle: 'asha-rao', status: 'pending' });
    expect((await request(app).get('/api/blogs/live/comments')).body).toEqual({ open: true, comments: [] });
    expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'blog_comment_pending' }));
  });

  test.each([
    ['no name', { name: ' ' }], ['no comment', { body: '' }], ['a name that is not text', { name: { a: 1 } }],
    ['a comment that is too long', { body: 'x'.repeat(2001) }], ['a handle nobody has', { handle: 'nobody' }],
  ])('rejects %s', async (_n, over) => {
    const res = await post(comment(over));
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
    expect(db._rows('blog_comments')).toHaveLength(0);
  });

  test.each(['draft', 'future', 'missing'])('404s on a %s post', async (slug) => {
    expect((await post(comment(), slug)).status).toBe(404);
  });

  test('a bot that fills the hidden field is told OK and nothing is stored', async () => {
    const res = await post(comment({ website: 'https://spam.test' }));
    expect(res.status).toBe(201);
    expect(db._rows('blog_comments')).toHaveLength(0);
  });

  test('one address cannot flood the queue', async () => {
    delete process.env.OPEN_ACCESS_UNTIL;
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await post(comment())).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });
});

describe('moderation', () => {
  beforeEach(() => db._rows('blog_comments').push({ id: CID, blog_slug: 'live', name: 'Asha', body: 'Hi', status: 'pending', created_at: '2026-12-15T00:00:00Z' }));

  test('approving publishes it at once, without private fields, and is audited', async () => {
    await request(app).get('/api/blogs/live/comments'); // warm the cache
    expect((await request(app).patch(`/admin/blog-comments/${CID}`).send({ status: 'approved' })).status).toBe(200);
    const { comments } = (await request(app).get('/api/blogs/live/comments')).body;
    expect(comments).toEqual([{ id: CID, name: 'Asha', role: null, handle: null, body: 'Hi', created_at: '2026-12-15T00:00:00Z' }]);
    expect(audit).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: 'blog_comment.approved', resource_id: CID }));
  });

  test('rejecting an approved comment takes it down at once', async () => {
    await request(app).patch(`/admin/blog-comments/${CID}`).send({ status: 'approved' });
    await request(app).get('/api/blogs/live/comments');
    await request(app).patch(`/admin/blog-comments/${CID}`).send({ status: 'rejected' });
    expect((await request(app).get('/api/blogs/live/comments')).body.comments).toEqual([]);
  });

  test('lists by status and refuses unknown statuses and ids', async () => {
    expect((await request(app).get('/admin/blog-comments?status=pending')).body.comments).toHaveLength(1);
    expect((await request(app).get('/admin/blog-comments?status=approved')).body.comments).toHaveLength(0);
    expect((await request(app).patch(`/admin/blog-comments/${CID}`).send({ status: 'nope' })).status).toBe(400);
    expect((await request(app).patch('/admin/blog-comments/not-a-uuid').send({ status: 'approved' })).status).toBe(404);
  });
});

describe('reactions', () => {
  const react = (reaction, visitor_id = VISITOR) => request(app).post('/api/blogs/live/reaction').send({ reaction, visitor_id });

  test('one per visitor: a second pick replaces the first, null clears it', async () => {
    expect((await react('heart')).status).toBe(200);
    await react('idea');
    expect(db._rows('blog_reactions').map((r) => r.reaction)).toEqual(['idea']);
    await react(null);
    expect(db._rows('blog_reactions')).toHaveLength(0);
  });

  test('refuses an unknown reaction or visitor id', async () => {
    expect((await react('explode')).status).toBe(400);
    expect((await react('heart', 'me')).status).toBe(400);
  });
});

describe('before the migration is applied', () => {
  const gone = { code: 'PGRST205', message: "Could not find the table 'public.blog_comments' in the schema cache" };
  let from;
  beforeEach(() => { from = db.from; });
  afterEach(() => { db.from = from; });
  const breakTables = () => {
    db.from = (t) => {
      if (!/^blog_/.test(t)) return from(t);
      const c = new Proxy({}, { get: (_o, k) => (k === 'then' ? (ok) => ok({ data: null, error: gone }) : () => c) });
      return c;
    };
  };

  test('the page is told comments are closed, and writes answer 503', async () => {
    breakTables();
    expect((await request(app).get('/api/blogs/live/comments')).body).toEqual({ open: false, comments: [] });
    expect((await post(comment())).status).toBe(503);
  });

  test('posts still load without the summary column', async () => {
    db._missing('blogs', ['summary']);
    delete db._rows('blogs')[0].summary;
    const res = await request(app).get('/api/blogs/live');
    expect(res.status).toBe(200);
    expect(res.body.post).toMatchObject({ slug: 'live', summary: [] });
  });
});

test('a post carries its written summary', async () => {
  expect((await request(app).get('/api/blogs/live')).body.post.summary).toEqual(['One', 'Two']);
});
