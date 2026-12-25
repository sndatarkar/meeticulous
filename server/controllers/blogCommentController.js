/**
 * blogCommentController.js — blog comments + reactions (v3.257).
 *
 * Who can comment: a signed-in account (as its host or guest self), or a visitor who
 * enters a one-time code sent to their email. The code proves the address only: it
 * never creates an account or a session. A comment is public at once; one that contains
 * a link waits for an admin. Until v3.257 is applied, reads say { open: false } (the
 * page hides the section) and writes answer 503.
 */
const { supabaseAdmin } = require('../config/supabase');
const responseCache = require('../services/responseCache');
const { setPublicCache } = require('../utils/httpCache');
const { adminAlert } = require('../utils/adminAlert');
const { audit } = require('../services/auditService');
const otpStore = require('../utils/otpStore');
const communicationEngine = require('../services/email/communicationEngine');
const { isPlaceholderEmail } = require('../services/email/placeholderEmail');
const { subscribeEmail } = require('./emailPublicController');
const { closedHosts } = require('../services/hostPage');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const STATUSES = ['pending', 'approved', 'rejected'];
const REACTIONS = ['heart', 'fire', 'idea', 'okay', 'question', 'sad'];
const PAGE = 50;
const CLIENT_URL = process.env.CLIENT_URL || 'https://meeticulous.com';

const cacheKey = (slug) => `blogs:comments:${slug}`;
const isMissingTable = (e) => ['42P01', 'PGRST205'].includes(e?.code);
const text = (v) => (typeof v === 'string' ? v.trim() : '');

const handle = (name, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (isMissingTable(err)) return res.status(503).json({ message: 'Comments are not open yet.' });
    console.error(`[blog.${name}]`, err);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// Same gate as the public post read: published, and not scheduled for later.
const livePost = async (slug) => {
  const { data, error } = await supabaseAdmin.from('blogs').select('slug,title')
    .eq('slug', String(slug || '')).eq('status', 'published').lte('published_at', new Date().toISOString())
    .maybeSingle();
  if (error) throw error;
  return data;
};

// { heart: 12, idea: 3 } for one post. The counts are an extra: a failed read must not hide
// the comments, so it logs and shows none.
const reactionTotals = async (slug) => {
  const { data, error } = await supabaseAdmin.from('blog_reaction_totals').select('reaction,total').eq('blog_slug', slug);
  if (error) {
    console.error('[blog.reactionTotals]', error);
    return {};
  }
  return Object.fromEntries((data || []).map((r) => [r.reaction, r.total]));
};

// GET /api/blogs/:slug/comments — approved only, newest first, plus the reaction totals.
const listComments = handle('comments', async (req, res) => {
  const slug = String(req.params.slug || '').trim();
  const payload = await responseCache.getOrSet(cacheKey(slug), 60 * 1000, async () => {
    const { data, error } = await supabaseAdmin.from('blog_comments')
      .select('id,name,role,handle,author_kind,body,created_at')
      .eq('blog_slug', slug).eq('status', 'approved')
      .order('created_at', { ascending: false }).limit(200);
    if (isMissingTable(error)) return { open: false, comments: [] };
    if (error) throw error;
    const [closed, reactions] = await Promise.all([closedHosts(), reactionTotals(slug)]); // closed: no link to a closed page
    return {
      open: true,
      reactions,
      comments: data.map(publicComment).map((c) => (closed.usernames.has(String(c.handle || '').toLowerCase()) ? { ...c, handle: null } : c)),
    };
  });
  setPublicCache(res, 60);
  res.json(payload);
});

// Comments with a link wait for an admin: it is the one thing spammers need.
const LINK_RE = /https?:|www\.|\b[\w-]+\.(com|net|org|in|io|co|me|ly|xyz|shop|site|online|info|biz)\b/i;
const OTP_TYPE = 'blog_comment'; // codes are per purpose: a login or booking code never works here
const publicComment = (c) => ({
  id: c.id, name: c.name, role: c.role || null, handle: c.handle || null, author_kind: c.author_kind, body: c.body, created_at: c.created_at,
});

const sendCode = async (res, email) => {
  const code = otpStore.generate();
  const stored = await otpStore.set(email, code, OTP_TYPE); // 3 sends an hour per address
  if (!stored.ok) return res.status(429).json({ message: stored.reason });
  const sent = await communicationEngine.send({
    event: 'BOOKING_OTP', to: email, audience: 'all', immediate: true, data: { otp: code },
  }).catch((e) => ({ ok: false, reason: e.message }));
  if (!sent?.ok) {
    console.error('[blog.comment] code not sent:', sent?.reason || sent?.error);
    return res.status(502).json({ message: "We couldn't send the code. Please try again in a minute." });
  }
  return res.status(202).json({ otp_sent: true });
};

// POST /api/blogs/:slug/comments { body, subscribe, as } signed in, or
// { name, email, role, body, subscribe, otp } as a visitor. Without `otp` the visitor is
// sent a code (202) and nothing is stored.
const createComment = handle('comment', async (req, res) => {
  const b = req.body || {};
  if (text(b.website)) return res.status(202).json({ otp_sent: true }); // hidden field: only bots fill it

  let name = text(b.name);
  const role = text(b.role);
  const body = text(b.body);
  let email = text(b.email).toLowerCase();
  let who = { author_kind: 'visitor', user_id: null, handle: null };

  if (req.user) {
    const { data: me, error } = await supabaseAdmin.from('profiles').select('name,username,is_host').eq('id', req.user.id).maybeSingle();
    if (error) throw error;
    const asHost = !!me?.is_host && b.as === 'host';
    name = text(me?.name) || name; // a phone sign-up may have no name yet
    email = text(req.user.email).toLowerCase();
    who = { author_kind: asHost ? 'host' : 'guest', user_id: req.user.id, handle: asHost ? me.username || null : null };
  } else if (!EMAIL_RE.test(email) || email.length > 254 || isPlaceholderEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (!name || name.length > 80) return res.status(400).json({ message: 'Please add your name (up to 80 characters).' });
  if (role.length > 80) return res.status(400).json({ message: 'Please keep your role under 80 characters.' });
  if (!body || body.length > 2000) return res.status(400).json({ message: 'Please write a comment of up to 2,000 characters.' });

  const post = await livePost(req.params.slug);
  if (!post) return res.status(404).json({ message: 'Post not found' });

  if (!req.user) {
    const otp = text(b.otp);
    if (!otp) {
      // Don't email a code for a comment that could not be saved (v3.257 not applied).
      const { error: closed } = await supabaseAdmin.from('blog_comments').select('id').limit(1);
      if (closed) throw closed;
      return sendCode(res, email);
    }
    const check = await otpStore.verify(email, otp, OTP_TYPE);
    if (!check.valid) return res.status(400).json({ message: check.reason, field: 'otp' });
  }

  const held = LINK_RE.test(`${name} ${role} ${body}`);
  const { data: saved, error } = await supabaseAdmin.from('blog_comments').insert({
    blog_slug: post.slug, name, role: role || null, body, status: held ? 'pending' : 'approved', ...who,
  }).select('id,name,role,handle,author_kind,body,created_at').single();
  if (error) throw error;
  if (!held) await responseCache.bust(cacheKey(post.slug));

  // Only with the box ticked, and only to an address the person has shown is theirs.
  if (b.subscribe === true && email && !isPlaceholderEmail(email)) {
    subscribeEmail(email, { source: 'blog_comment', metaReq: req }).catch((e) => console.error('[blog.comment] subscribe failed:', e.message));
  }
  adminAlert({
    key: held ? 'blog_comment_pending' : 'blog_comment_live',
    subject: held ? 'A blog comment with a link needs your approval' : 'New blog comment',
    lines: [`Post: ${post.title}`, `From: ${name}`, body.slice(0, 300)],
    link: `${CLIENT_URL}/admin/content/blogs`,
  });
  return res.status(201).json(held
    ? { held: true, message: 'Thanks! Comments with links appear once we have checked them.' }
    : { held: false, message: 'Your comment is live.', comment: publicComment(saved) });
});

// POST /api/blogs/:slug/reaction { reaction | null, visitor_id } — null clears it.
const setReaction = handle('reaction', async (req, res) => {
  const { reaction = null, visitor_id: visitorId } = req.body || {};
  if (!UUID_RE.test(String(visitorId)) || (reaction !== null && !REACTIONS.includes(reaction))) {
    return res.status(400).json({ message: 'Invalid reaction' });
  }
  const post = await livePost(req.params.slug);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const { error } = reaction === null
    ? await supabaseAdmin.from('blog_reactions').delete().eq('blog_slug', post.slug).eq('visitor_id', visitorId)
    : await supabaseAdmin.from('blog_reactions')
      .upsert({ blog_slug: post.slug, visitor_id: visitorId, reaction }, { onConflict: 'blog_slug,visitor_id' });
  if (error) throw error;
  res.json({ reaction });
});

// GET /api/admin/blog-comments?status=pending&page=1
const adminList = handle('adminComments', async (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : 'pending';
  const from = (Math.max(parseInt(req.query.page, 10) || 1, 1) - 1) * PAGE;
  const [comments, reactions] = await Promise.all([
    supabaseAdmin.from('blog_comments').select('id,blog_slug,name,role,handle,author_kind,body,status,reviewed_at,created_at')
      .eq('status', status).order('created_at', { ascending: false }).range(from, from + PAGE), // one extra = there is a next page
    supabaseAdmin.from('blog_reaction_totals').select('blog_slug,reaction,total').order('total', { ascending: false }).limit(50),
  ]);
  if (comments.error) throw comments.error;
  if (reactions.error) throw reactions.error;
  res.json({ comments: comments.data.slice(0, PAGE), has_more: comments.data.length > PAGE, reactions: reactions.data });
});

// PATCH /api/admin/blog-comments/:id { status }
const adminModerate = handle('adminModerateComment', async (req, res) => {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status' });
  if (!UUID_RE.test(req.params.id)) return res.status(404).json({ message: 'Comment not found' });
  const { data: before, error: readErr } = await supabaseAdmin.from('blog_comments').select('id,blog_slug,status').eq('id', req.params.id).maybeSingle();
  if (readErr) throw readErr;
  if (!before) return res.status(404).json({ message: 'Comment not found' });
  const { error } = await supabaseAdmin.from('blog_comments')
    .update({ status, reviewed_by: req.admin.id, reviewed_at: new Date().toISOString() }).eq('id', before.id);
  if (error) throw error;
  await responseCache.bust(cacheKey(before.blog_slug));
  await audit(req, { action: `blog_comment.${status}`, resource_type: 'blog_comment', resource_id: before.id, before: { status: before.status }, after: { status } });
  res.json({ id: before.id, status });
});

module.exports = { listComments, createComment, setReaction, adminList, adminModerate };
