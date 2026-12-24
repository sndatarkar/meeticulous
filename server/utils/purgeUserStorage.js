/**
 * purgeUserStorage.js — remove every Storage object a user owns.
 *
 * WHY: deleting a profile row cascades the user's DB rows via FK, but Supabase
 * Storage is NOT covered by that cascade. Without this, a deleted user's public
 * profile/cover images and their PRIVATE KYC + host documents (PAN/Aadhaar/bank
 * scans) linger in the buckets forever — a data-retention/erasure gap. This
 * closes it as a best-effort sweep that callers run right after the row delete.
 *
 * Best-effort by design: it never throws. The DB row is the index, so an
 * orphaned object is invisible to the app; a failed cleanup must never fail (or
 * roll back) the account deletion. Returns a small summary for the audit log.
 */
const { supabaseAdmin } = require('../config/supabase');

const IMAGES_BUCKET = 'images'; // public — profile/cover photos
const KYC_BUCKET = 'kyc'; // private — KYC submissions + admin host documents
const PRODUCTS_BUCKET = 'products'; // private — paid product files
const SUPPORT_BUCKET = 'support'; // private — support chat screenshots
const PRIVATE_COMMUNITY_BUCKET = 'community-private'; // members-only post photos

// Folders uploadController writes to. Its file names start with "<uploaderId>_".
const IMAGE_FOLDERS = ['profiles', 'covers', 'services', 'branding', 'products', 'push', 'uploads'];
const PAGE = 1000;
const CHUNK = 100; // keeps the .in() filter address short

// A public images-bucket URL → its in-bucket path (e.g.
// 'profiles/abc_1_x.jpg'). Mirrors hostController.imagesBucketPath but accepts
// any object we own. Returns null for empty/external/non-images URLs (Google
// avatars, etc.) so we never try to delete something that isn't ours.
const imagesPathFromUrl = (url) => {
  const s = String(url ?? '').trim();
  if (!s) return null;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname.toLowerCase().endsWith('.supabase.co')) return null;
  const marker = '/storage/v1/object/public/images/';
  const i = u.pathname.indexOf(marker);
  if (i === -1) return null;
  return decodeURIComponent(u.pathname.slice(i + marker.length)) || null;
};

// Full storage keys of every file under a folder, sub-folders included. `startsWith`
// narrows it to names with that start. Never throws; an error returns what was found.
const listKeysUnder = async (bucket, prefix, startsWith = '') => {
  const keys = [];
  try {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabaseAdmin.storage
        .from(bucket).list(prefix, { limit: PAGE, offset, ...(startsWith && { search: startsWith }) });
      if (error || !Array.isArray(data)) return keys;
      for (const o of data) {
        // `search` ignores case and reads "_" as any character, so check the name again.
        if (!o?.name || !o.name.startsWith(startsWith)) continue;
        if (o.id === null) keys.push(...await listKeysUnder(bucket, `${prefix}/${o.name}`)); // a folder
        else keys.push(`${prefix}/${o.name}`);
      }
      if (data.length < PAGE) return keys;
    }
  } catch { return keys; }
};

const removeKeys = async (bucket, keys) => {
  if (!keys.length) return 0;
  try {
    const { data } = await supabaseAdmin.storage.from(bucket).remove(keys);
    return Array.isArray(data) ? data.length : 0;
  } catch (e) {
    console.warn(`purgeUserStorage: ${bucket} remove failed (non-fatal):`, e?.message);
    return 0;
  }
};

// Community posts outlive their author's account, so the post must stop pointing at a
// photo before the photo goes. If that fails, the photo stays.
const purgeCommunityPhotos = async (userId) => {
  const mine = `${userId}_`;
  const publicPrefix = `${process.env.SUPABASE_URL}/storage/v1/object/public/${IMAGES_BUCKET}/`;
  let removed = 0;
  for (const [bucket, urlOf] of [
    [IMAGES_BUCKET, (k) => `${publicPrefix}${k}`],
    [PRIVATE_COMMUNITY_BUCKET, (k) => `private:${k}`],
  ]) {
    const keys = await listKeysUnder(bucket, 'community', mine);
    for (let i = 0; i < keys.length; i += CHUNK) {
      const part = keys.slice(i, i + CHUNK);
      const { error } = await supabaseAdmin.from('community_media').delete().in('url', part.map(urlOf));
      if (error) console.warn('purgeUserStorage: community photos kept (non-fatal):', error.message);
      else removed += await removeKeys(bucket, part);
    }
  }
  return removed;
};

const purgeSupportFiles = async (userId) => {
  const { data } = await supabaseAdmin.from('support_threads').select('id').eq('user_id', userId);
  const keys = [];
  for (const t of data || []) keys.push(...await listKeysUnder(SUPPORT_BUCKET, t.id));
  return removeKeys(SUPPORT_BUCKET, keys);
};

/**
 * file_url of each of this host's products that someone bought. Call it BEFORE the
 * profile row is deleted: that delete cascades to products and their purchases.
 * Same "sold" rule as deleteProduct. null = could not tell, so keep everything.
 */
const soldProductFiles = async (userId) => {
  try {
    const { data: products, error } = await supabaseAdmin
      .from('products').select('id, file_url').eq('host_id', userId);
    if (error) throw error;
    const sold = [];
    for (const p of products || []) {
      const { count, error: soldErr } = await supabaseAdmin.from('product_purchases')
        .select('id', { count: 'exact', head: true })
        .eq('product_id', p.id).in('payment_status', ['paid', 'refunded']);
      if (soldErr) throw soldErr;
      if (count > 0 && p.file_url) sold.push(p.file_url);
    }
    return sold;
  } catch (e) {
    console.warn('soldProductFiles failed, keeping all product files:', e?.message);
    return null;
  }
};

/**
 * Remove all Storage objects belonging to `userId`, except product files people bought.
 * @param {string} userId
 * @param {{profile_image?: string, cover_image?: string}} profile - the row's
 *        image URLs, read BEFORE the delete. Optional; it catches images whose
 *        name does not start with the user's id.
 * @param {string[]|null} soldFiles - from soldProductFiles(); null keeps every product file.
 * @returns {Promise<{images: number, kyc: number, support: number, products: number,
 *        kept_products: string[]}>} removed per bucket, and the product files kept.
 */
const purgeUserStorage = async (userId, profile = {}, soldFiles = null) => {
  const removed = { images: 0, kyc: 0, support: 0, products: 0, kept_products: [] };
  if (!userId) return removed;

  // 1) Public images: the two on the profile row, plus everything the user uploaded.
  const imageKeys = new Set([profile?.profile_image, profile?.cover_image]
    .map(imagesPathFromUrl)
    .filter(Boolean));
  for (const folder of IMAGE_FOLDERS) {
    for (const k of await listKeysUnder(IMAGES_BUCKET, folder, `${userId}_`)) imageKeys.add(k);
  }
  removed.images = await removeKeys(IMAGES_BUCKET, [...imageKeys]);
  try { removed.images += await purgeCommunityPhotos(userId); } catch (e) {
    console.warn('purgeUserStorage: community photos failed (non-fatal):', e?.message);
  }

  // 2) Private KYC bucket: submission docs (kyc/<userId>/*) and admin-uploaded
  //    host documents (kyc/host-docs/<userId>/*). Found by prefix so we catch
  //    every file regardless of what the DB rows referenced.
  const kycKeys = [
    ...(await listKeysUnder(KYC_BUCKET, userId)),
    ...(await listKeysUnder(KYC_BUCKET, `host-docs/${userId}`)),
  ];
  removed.kyc = await removeKeys(KYC_BUCKET, kycKeys);

  // 3) Support chat screenshots.
  try { removed.support = await purgeSupportFiles(userId); } catch (e) {
    console.warn('purgeUserStorage: support files failed (non-fatal):', e?.message);
  }

  // 4) Product files, in both folder forms uploads have used. Sold ones stay and are
  //    returned by name, so the audit log says where a buyer's file is.
  const productKeys = [
    ...(await listKeysUnder(PRODUCTS_BUCKET, `products/${userId}`)),
    ...(await listKeysUnder(PRODUCTS_BUCKET, userId)),
  ];
  const isKept = (key) => !soldFiles || soldFiles.some((u) => u === key || u.endsWith(`/${key}`));
  removed.kept_products = productKeys.filter(isKept);
  removed.products = await removeKeys(PRODUCTS_BUCKET, productKeys.filter((k) => !isKept(k)));

  return removed;
};

module.exports = { purgeUserStorage, soldProductFiles, imagesPathFromUrl };
