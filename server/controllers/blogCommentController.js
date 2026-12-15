/**
 * blogCommentController.js — blog comments + reactions (v3.257).
 *
 * Anyone can comment without an account, so a comment is stored 'pending' and is
 * public only once an admin approves it. No email or IP is stored. Until v3.257 is
 * applied, reads say { open: false } (the page hides the section) and writes answer 503.
 */
const { supabaseAdmin } = require('../config/supabase');
const responseCache = require('../services/responseCache');
const { setPublicCache } = require('../utils/httpCache');
const { adminAlert } = require('../utils/adminAlert');
const { audit } = require('../services/auditService');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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

// GET /api/blogs/:slug/comments — approved only, newest first.
const listComments = handle('comments', async (req, res) => {
  const slug = String(req.params.slug || '').trim();
  const payload = await responseCache.getOrSet(cacheKey(slug), 60 * 1000, async () => {
    const { data, error } = await supabaseAdmin.from('blog_comments')
      .select('id,name,role,handle,body,created_at')
      .eq('blog_slug', slug).eq('status', 'approved')
      .order('created_at', { ascending: false }).limit(200);
    if (isMissingTable(error)) return { open: false, comments: [] };
    if (error) throw error;
    return {
      open: true,
      comments: data.map((c) => ({ id: c.id, name: c.name, role: c.role || null, handle: c.handle || null, body: c.body, created_at: c.created_at })),
    };
  });
  setPublicCache(res, 60);
  res.json(payload);
});

// POST /api/blogs/:slug/comments
const createComment = handle('comment', async (req, res) => {
  const b = req.body || {};
  const thanks = () => res.status(201).json({ message: 'Thanks! Your comment will appear once we have checked it.' });
  if (text(b.website)) return thanks(); // hidden field: only bots fill it

  const name = text(b.name);
  const role = text(b.role);
  const body = text(b.body);
  const username = text(b.handle).replace(/^@/, '').toLowerCase();
  if (!name || name.length > 80) return res.status(400).json({ message: 'Please add your name (up to 80 characters).' });
  if (role.length > 80) return res.status(400).json({ message: 'Please keep your role under 80 characters.' });
  if (!body || body.length > 2000) return res.status(400).json({ message: 'Please write a comment of up to 2,000 characters.' });

  const post = await livePost(req.params.slug);
  if (!post) return res.status(404).json({ message: 'Post not found' });

  if (username) {
    const { data: profile, error } = await supabaseAdmin.from('profiles').select('username').eq('username', username).maybeSingle();
    if (error) throw error;
    if (!profile) return res.status(400).json({ message: 'We could not find that Meeticulous handle. Check it, or leave it empty.' });
  }

  const { error } = await supabaseAdmin.from('blog_comments').insert({
    blog_slug: post.slug, name, role: role || null, handle: username || null, body, status: 'pending',
  });
  if (error) throw error;
  adminAlert({
    key: 'blog_comment_pending',
    subject: 'New blog comment to review',
    lines: [`Post: ${post.title}`, `From: ${name}`, body.slice(0, 300)],
    link: `${CLIENT_URL}/admin/content/blogs`,
  });
  thanks();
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
    supabaseAdmin.from('blog_comments').select('id,blog_slug,name,role,handle,body,status,reviewed_at,created_at')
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
