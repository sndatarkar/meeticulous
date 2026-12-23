'use strict';
// Photos on members-only posts. The composer uploads to the public bucket before the audience
// is known, so publishing a gated post moves them: copy to the private bucket, save the post,
// then remove the public copy. The row stores `private:<path>`, never a link; signItems turns
// it into a short-lived one, and only for posts the gate has already opened for this viewer.
const { supabaseAdmin } = require('../../config/supabase');
const { securityLog } = require('../../utils/logger');

const BUCKET = 'community-private';
const PREFIX = 'private:';
const TTL_S = 60 * 60; // long enough to scroll back up a feed left open
const publicPrefix = () => `${process.env.SUPABASE_URL}/storage/v1/object/public/images/`;

const isPrivate = (url) => typeof url === 'string' && url.startsWith(PREFIX);
const pathOf = (url) => (isPrivate(url) ? url.slice(PREFIX.length) : url.slice(publicPrefix().length));
const refuse = (code, message) => Object.assign(new Error(message), { code });

/** Copy `uploaderId`'s own public uploads. Returns the rows with private addresses; throws if any fails. */
async function copyToPrivate(rows, uploaderId) {
  // Filenames start with the uploader's id (uploadController). Anyone else's photo is not
  // theirs to move, and moving it would delete it from the other post.
  if (rows.some((r) => !pathOf(r.url).startsWith(`community/${uploaderId}_`))) throw refuse('MEDIA_NOT_ALLOWED', 'not the uploader');
  const done = await Promise.all(rows.map(async (r) => {
    const path = pathOf(r.url);
    const { error } = await supabaseAdmin.storage.from('images').copy(path, path, { destinationBucket: BUCKET });
    if (error) throw refuse('PRIVATE_MEDIA_UNAVAILABLE', error.message);
    return { ...r, url: `${PREFIX}${path}` };
  }));
  return done;
}

/** Remove the public copies once the post is saved. A leftover is logged: its old link still works. */
async function removePublic(rows) {
  if (!rows.length) return;
  const paths = rows.map((r) => pathOf(r.url));
  const { error } = await supabaseAdmin.storage.from('images').remove(paths).catch((e) => ({ error: e }));
  if (error) securityLog('COMMUNITY_PUBLIC_COPY_LEFT', { paths, error: error.message });
}

/** Swap private addresses for signed links on items the viewer may open. Unsignable = left out. */
async function signItems(items) {
  const paths = [...new Set(items.flatMap((it) => (it.media || []).filter((m) => isPrivate(m.url)).map((m) => pathOf(m.url))))];
  if (!paths.length) return items;
  const { data } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, TTL_S).catch(() => ({ data: null }));
  const link = new Map((data || []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]));
  return items.map((it) => ({
    ...it,
    media: (it.media || []).map((m) => (isPrivate(m.url) ? { ...m, url: link.get(pathOf(m.url)) } : m)).filter((m) => m.url),
  }));
}

module.exports = { copyToPrivate, removePublic, signItems, isPrivate, BUCKET };
