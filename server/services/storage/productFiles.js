'use strict';

/** Where paid product files live, and which store a saved `file_url` belongs to. */
const supabaseStore = require('./supabaseStore');
const r2Store = require('./r2Store');

const BUCKET = 'products'; // private
const supabase = supabaseStore(BUCKET);

// Stored file_url is a PUBLIC Supabase Storage URL of the form
//   <SUPABASE_URL>/storage/v1/object/public/products/<objectKey>
// <objectKey> is the path relative to the bucket. A stored value that is not a
// URL is already a bare key.
const MARKER = `/object/public/${BUCKET}/`;

// A file in R2 is saved as
//   https://<account>.r2.cloudflarestorage.com/<bucket>/products/<hostId>/<file>
// incoming/ holds uploads that were not checked yet.
const R2_HOST = '.r2.cloudflarestorage.com';
const LIKE_OURS = /^\/[^/]+\/((?:incoming\/)?products\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/[^/]+)$/i;

// { store, key } for our own R2 file, else null. With R2 not set up we cannot tell whose
// bucket it is, so an address shaped like ours comes back with no store: it cannot be
// signed, and the private address is never handed to a buyer as an external link.
const locateR2 = (fileUrl) => {
  let url;
  try { url = new URL(fileUrl); } catch { return null; }
  if (url.protocol !== 'https:' || !url.hostname.endsWith(R2_HOST)) return null;
  const extra = url.search + url.hash; // kept in the key, so such an address is refused as unsafe
  const store = r2Store();
  if (!store) {
    const key = LIKE_OURS.exec(url.pathname)?.[1];
    return key ? { store: null, key: key + extra } : null;
  }
  const ours = new URL(store.urlFor(''));
  if (url.hostname !== ours.hostname || !url.pathname.startsWith(ours.pathname)) return null;
  return { store, key: url.pathname.slice(ours.pathname.length) + extra };
};

// { store, key } for one of our files; null for an external link (e.g. Google Drive).
const locate = (fileUrl) => {
  const inR2 = locateR2(fileUrl);
  if (inR2) return inR2;
  const idx = fileUrl.indexOf(MARKER);
  if (idx !== -1) return { store: supabase, key: fileUrl.slice(idx + MARKER.length) };
  return /^https?:\/\//i.test(fileUrl) ? null : { store: supabase, key: fileUrl };
};

// Every store that can hold product files now.
const stores = () => [supabase, r2Store()].filter(Boolean);

module.exports = { locate, stores, supabase };
