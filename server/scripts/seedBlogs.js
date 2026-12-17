/**
 * seedBlogs.js — seed/sync the `blogs` table from the version-controlled source
 * in client/src/data/blogPosts.js. Idempotent (upsert by slug), so re-running
 * syncs edits. Run once per DB with the matching env:
 *
 *   node -r dotenv/config scripts/seedBlogs.js dotenv_config_path=.env.staging
 *   node -r dotenv/config scripts/seedBlogs.js dotenv_config_path=.env
 *
 * Publish only some posts (the rest stay untouched):
 *   node -r dotenv/config scripts/seedBlogs.js --only=slug-a,slug-b
 *
 * The client file is ESM; we dynamic-import it (client is type:module).
 */
const path = require('path');
const { pathToFileURL } = require('url');
const { supabaseAdmin } = require('../config/supabase');

async function main() {
  const src = pathToFileURL(path.join(__dirname, '../../client/src/data/blogPosts.js')).href;
  const { BLOG_POSTS: ALL = [] } = await import(src);
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? onlyArg.slice(7).split(',').filter(Boolean) : null;
  const missing = only ? only.filter((s) => !ALL.some((p) => p.slug === s)) : [];
  if (missing.length) throw new Error('unknown slug(s): ' + missing.join(', '));
  const BLOG_POSTS = only ? ALL.filter((p) => only.includes(p.slug)) : ALL;

  // client/vercel.json 301s the ~120 removed posts to /blog, and edge redirects run
  // before the SPA: a post seeded on one of those slugs is live in the DB + sitemap but
  // unreachable (6 of the 2026-12-09 batch shipped that way). Refuse until it's unshadowed.
  const vercel = require('../../client/vercel.json');
  const redirected = new Set((vercel.redirects || []).map((r) => r.source));
  const shadowed = BLOG_POSTS.filter((p) => redirected.has(`/blog/${p.slug}`)).map((p) => p.slug);
  if (shadowed.length) throw new Error('client/vercel.json redirects these slugs; remove the redirect first: ' + shadowed.join(', '));

  let ok = 0;
  for (const p of BLOG_POSTS) {
    const publishedAt = p.date ? new Date(p.date) : null;
    const row = {
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt || null,
      body: p.body || [],
      category: p.category || null,
      author: p.author || 'Meeticulous Team',
      icons: p.icons || [],
      read_mins: p.readMins || null,
      status: 'published',
      published_at: publishedAt && !isNaN(publishedAt) ? publishedAt.toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    // Images only when the seed has one, so a full seed never wipes art set elsewhere
    // (post image: setBlogImage.js).
    if (p.image) row.image = p.image;
    if (p.ogImage) row.og_image = p.ogImage;
    if (p.summary) row.summary = p.summary; // needs v3.257
    const { error } = await supabaseAdmin.from('blogs').upsert(row, { onConflict: 'slug' });
    if (error) { console.error('FAIL', p.slug, '-', error.message); process.exitCode = 1; }
    else { ok += 1; console.log('ok  ', p.slug); }
  }
  console.log(`\nseeded ${ok}/${BLOG_POSTS.length} posts`);
}

main().then(() => process.exit(process.exitCode || 0)).catch((e) => { console.error(e); process.exit(1); });
