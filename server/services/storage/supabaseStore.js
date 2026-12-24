'use strict';

/** One Supabase Storage bucket. */
const { supabaseAdmin } = require('../../config/supabase');

const PAGE = 1000;

const supabaseStore = (bucket) => {
  const api = () => supabaseAdmin.storage.from(bucket);

  // Full storage keys of every file under a folder, sub-folders included. `startsWith`
  // narrows it to names with that start. Never throws; an error returns what was found.
  const list = async (prefix, startsWith = '') => {
    const keys = [];
    try {
      for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await api()
          .list(prefix, { limit: PAGE, offset, ...(startsWith && { search: startsWith }) });
        if (error || !Array.isArray(data)) return keys;
        for (const o of data) {
          // `search` ignores case and reads "_" as any character, so check the name again.
          if (!o?.name || !o.name.startsWith(startsWith)) continue;
          if (o.id === null) keys.push(...await list(`${prefix}/${o.name}`)); // a folder
          else keys.push(`${prefix}/${o.name}`);
        }
        if (data.length < PAGE) return keys;
      }
    } catch { return keys; }
  };

  // Returns how many were removed. Never throws.
  const remove = async (keys) => {
    if (!keys.length) return 0;
    try {
      const { data } = await api().remove(keys);
      return Array.isArray(data) ? data.length : 0;
    } catch (e) {
      console.warn(`storage: ${bucket} remove failed (non-fatal):`, e?.message);
      return 0;
    }
  };

  // Always `attachment`, so a file downloads instead of rendering in the browser.
  const put = async (key, buffer) => {
    const { error } = await api().upload(key, buffer, {
      upsert: true,
      contentType: 'application/octet-stream',
      contentDisposition: 'attachment',
    });
    if (error) throw error;
  };

  const signedUrl = async (key, ttlSeconds) => {
    const { data, error } = await api().createSignedUrl(key, ttlSeconds);
    return error || !data?.signedUrl ? null : data.signedUrl;
  };

  const urlFor = (key) => api().getPublicUrl(key).data.publicUrl;

  return { put, signedUrl, list, remove, urlFor };
};

module.exports = supabaseStore;
