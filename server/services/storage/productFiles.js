'use strict';

/** Where paid product files live, and which store a saved `file_url` belongs to. */
const supabaseStore = require('./supabaseStore');

const BUCKET = 'products'; // private
const supabase = supabaseStore(BUCKET);

// Stored file_url is a PUBLIC Supabase Storage URL of the form
//   <SUPABASE_URL>/storage/v1/object/public/products/<objectKey>
// <objectKey> is the path relative to the bucket. A stored value that is not a
// URL is already a bare key.
const MARKER = `/object/public/${BUCKET}/`;

// { store, key } for one of our files; null for an external link (e.g. Google Drive).
const locate = (fileUrl) => {
  const idx = fileUrl.indexOf(MARKER);
  if (idx !== -1) return { store: supabase, key: fileUrl.slice(idx + MARKER.length) };
  return /^https?:\/\//i.test(fileUrl) ? null : { store: supabase, key: fileUrl };
};

const stores = () => [supabase];

module.exports = { locate, stores };
