'use strict';
/**
 * Blog comments + reactions, public and admin, over the real routers with an
 * in-memory database. Visitors prove an email with a code; signed-in people don't.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: require('./fakeSupabase').makeFakeSupabase() }));
jest.mock('../../utils/adminAlert', () => ({ adminAlert: jest.fn().mockResolvedValue({ sent: true }) }));
jest.mock('../../services/email/communicationEngine', () => ({ send: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../controllers/emailPublicController', () => ({ subscribeEmail: jest.fn().mockResolvedValue() }));
// A bearer token stands for the account id in these tests.
jest.mock('../../middleware/authMiddleware', () => ({
  optionalProtect: (req, _res, next) => {
    const id = req.headers.authorization?.replace('Bearer ', '');
    if (id) req.user = { id, email: id === 'phone1' ? `p919999999999${require('../../services/email/placeholderEmail').PLACEHOLDER_EMAIL_DOMAIN}` : `${id}@x.test` };
    next();
  },
}));
jest.mock('../../services/auditService', () => ({ audit: jest.fn().mockResolvedValue() }));

const express = require('express');
const request = require('supertest');
const { supabaseAdmin: db } = require('../../config/supabase');
const { adminAlert } = require('../../utils/adminAlert');
const mailer = require('../../services/email/communicationEngine');
const { subscribeEmail } = require('../../controllers/emailPublicController');
const { PLACEHOLDER_EMAIL_DOMAIN } = require('../../services/email/placeholderEmail');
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
const comment = (o = {}) => ({ name: 'Asha', email: 'Asha@Mail.test', body: 'Useful, thank you.', ...o });
const post = (body, slug = 'live', as) => {
  const r = request(app).post(`/api/blogs/${slug}/comments`);
  return (as ? r.set('Authorization', `Bearer ${as}`) : r).send(body);
};
const lastCode = () => mailer.send.mock.calls.at(-1)[0].data.otp;
const publish = async (o) => { await post(comment(o)); return post(comment({ ...o, otp: lastCode() })); };
const list = async () => (await request(app).get('/api/blogs/live/comments')).body.comments;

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
    profiles: [
      { id: 'h1', name: 'Asha Rao', username: 'asha-rao', is_host: true },
      { id: 'g1', name: 'Ravi', username: 'ravi', is_host: false },
      { id: 'phone1', name: null, username: 'user-1', is_host: false },
    ],
  });
});
afterAll(() => { delete process.env.OPEN_ACCESS_UNTIL; });

test('the open-access switch really is what turns the limiter off here', () => {
  expect(skipWhenOpen()).toBe(true);
});

describe('a visitor without an account', () => {
  test('is emailed a code first; the right code publishes the comment at once', async () => {
    await list(); // warm the cache
    const first = await post(comment({ role: 'Coach' }));
    expect(first.status).toBe(202);
    expect(db._rows('blog_comments')).toHaveLength(0);
    expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ event: 'BOOKING_OTP', to: 'asha@mail.test' }));

    const res = await post(comment({ role: 'Coach', otp: lastCode() }));
    expect(res.status).toBe(201);
    expect(res.body.comment).toMatchObject({ name: 'Asha', role: 'Coach', author_kind: 'visitor', handle: null });
    expect(await list()).toEqual([res.body.comment]);
    expect(JSON.stringify(db._rows('blog_comments'))).not.toContain('mail.test'); // the address is not kept
  });

  test('a wrong code, another address, or a used code publishes nothing', async () => {
    await post(comment());
    const code = lastCode();
    const wrong = await post(comment({ otp: code === '111111' ? '222222' : '111111' }));
    expect([wrong.status, wrong.body.field]).toEqual([400, 'otp']); // the page shakes the boxes on this tag alone
    expect((await post(comment({ email: 'other@mail.test', otp: code }))).status).toBe(400);
    expect((await post(comment({ otp: code }))).status).toBe(201);
    expect((await post(comment({ otp: code }))).status).toBe(400);
    expect(db._rows('blog_comments')).toHaveLength(1);
  });

  test('cannot pass as a host or claim a handle', async () => {
    const res = await publish({ handle: 'asha-rao', as: 'host' });
    expect(res.body.comment).toMatchObject({ author_kind: 'visitor', handle: null });
  });

  test.each([
    ['no name', { name: ' ' }], ['no comment', { body: '' }], ['a name that is not text', { name: { a: 1 } }],
    ['a comment that is too long', { body: 'x'.repeat(2001) }], ['no email', { email: '' }], ['a broken email', { email: 'asha@' }],
    ['the internal address of a phone account', { email: `p919999999999${PLACEHOLDER_EMAIL_DOMAIN}` }],
  ])('is refused before any code is sent: %s', async (_n, over) => {
    const res = await post(comment(over));
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
    expect(mailer.send).not.toHaveBeenCalled();
  });

  test('is told when the code could not be sent', async () => {
    mailer.send.mockResolvedValueOnce({ ok: false, reason: 'provider down' });
    expect((await post(comment())).status).toBe(502);
  });

  test.each(['draft', 'future', 'missing'])('gets a 404 and no code on a %s post', async (slug) => {
    expect((await post(comment(), slug)).status).toBe(404);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  test('a bot that fills the hidden field gets a normal answer and nothing happens', async () => {
    expect((await post(comment({ website: 'https://spam.test' }))).status).toBe(202);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  test('one address cannot request codes without end', async () => {
    delete process.env.OPEN_ACCESS_UNTIL;
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await post(comment({ email: `a${i}@mail.test` }))).status);
    expect(codes).toEqual([202, 202, 202, 202, 202, 429]);
  });
});

describe('a signed-in person', () => {
  test('comments with no code, as their host self with a profile link', async () => {
    const res = await post({ body: 'Hello', as: 'host', name: 'Someone Else' }, 'live', 'h1');
    expect(res.status).toBe(201);
    expect(res.body.comment).toMatchObject({ name: 'Asha Rao', handle: 'asha-rao', author_kind: 'host' });
    expect(mailer.send).not.toHaveBeenCalled();
  });

  test('comments as a guest when in guest mode, or when not a host at all', async () => {
    expect((await post({ body: 'Hi', as: 'guest' }, 'live', 'h1')).body.comment).toMatchObject({ handle: null, author_kind: 'guest' });
    expect((await post({ body: 'Hi', as: 'host' }, 'live', 'g1')).body.comment).toMatchObject({ name: 'Ravi', handle: null, author_kind: 'guest' });
  });

  test('a phone account with no name is asked for one', async () => {
    expect((await post({ body: 'Hi' }, 'live', 'phone1')).status).toBe(400);
    expect((await post({ body: 'Hi', name: 'Meera' }, 'live', 'phone1')).body.comment.name).toBe('Meera');
  });

  test('cannot flood a post', async () => {
    delete process.env.OPEN_ACCESS_UNTIL;
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await post({ body: `n${i}` }, 'live', 'g1')).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });
});

describe('links and updates', () => {
  test.each(['see https://spam.test', 'go to www.spam.test', 'cheap at best-pills.shop'])('"%s" waits for approval', async (body) => {
    const res = await publish({ body });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ held: true });
    expect(await list()).toEqual([]);
    expect(adminAlert).toHaveBeenCalledWith(expect.objectContaining({ key: 'blog_comment_pending' }));
  });

  test('an address joins the subscriber list only if the box is ticked, and only once proven', async () => {
    await publish({});
    expect(subscribeEmail).not.toHaveBeenCalled();
    await post(comment({ subscribe: true }));
    expect(subscribeEmail).not.toHaveBeenCalled(); // code not entered yet
    await post(comment({ subscribe: true, otp: lastCode() }));
    expect(subscribeEmail).toHaveBeenCalledWith('asha@mail.test', { source: 'blog_comment', metaReq: expect.anything() });
    subscribeEmail.mockClear();
    await post({ body: 'Hi', name: 'Meera', subscribe: true }, 'live', 'phone1');
    expect(subscribeEmail).not.toHaveBeenCalled(); // phone account: no real address
  });
});

describe('moderation', () => {
  beforeEach(() => db._rows('blog_comments').push({ id: CID, blog_slug: 'live', name: 'Asha', author_kind: 'visitor', body: 'Hi', status: 'pending', created_at: '2026-12-15T00:00:00Z' }));

  test('approving publishes it at once, without private fields, and is audited', async () => {
    await request(app).get('/api/blogs/live/comments'); // warm the cache
    expect((await request(app).patch(`/admin/blog-comments/${CID}`).send({ status: 'approved' })).status).toBe(200);
    const { comments } = (await request(app).get('/api/blogs/live/comments')).body;
    expect(comments).toEqual([{ id: CID, name: 'Asha', role: null, handle: null, author_kind: 'visitor', body: 'Hi', created_at: '2026-12-15T00:00:00Z' }]);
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

  test('readers get the totals of this post only, with the comments', async () => {
    db._rows('blog_reaction_totals').push(
      { blog_slug: 'live', reaction: 'heart', total: 12 },
      { blog_slug: 'live', reaction: 'sad', total: 1 },
      { blog_slug: 'other', reaction: 'heart', total: 99 },
    );
    const { body } = await request(app).get('/api/blogs/live/comments');
    expect(body).toMatchObject({ open: true, reactions: { heart: 12, sad: 1 } });
  });

  test('totals that cannot be read never hide the comments', async () => {
    const { from } = db;
    const c = new Proxy({}, { get: (_o, k) => (k === 'then' ? (ok) => ok({ data: null, error: { code: 'XX000' } }) : () => c) });
    db.from = (t) => (t === 'blog_reaction_totals' ? c : from.call(db, t));
    try {
      const { body } = await request(app).get('/api/blogs/live/comments');
      expect(body).toMatchObject({ open: true, reactions: {}, comments: [] });
    } finally { db.from = from; }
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
    expect((await post({ body: 'Hi' }, 'live', 'g1')).status).toBe(503);
    expect((await post(comment())).status).toBe(503);
    expect(mailer.send).not.toHaveBeenCalled(); // no code for a comment that can't be saved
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
