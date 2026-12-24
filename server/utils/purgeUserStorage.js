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
const supabaseStore = require('../services/storage/supabaseStore');
const { stores: productStores, supabase: supabaseProducts } = require('../services/storage/productFiles');
const { namesOtherOwner } = require('./storageKey');

const IMAGES_BUCKET = 'images'; // public — profile/cover photos
const KYC_BUCKET = 'kyc'; // private — KYC submissions + admin host documents
const SUPPORT_BUCKET = 'support'; // private — support chat screenshots
const PRIVATE_COMMUNITY_BUCKET = 'community-private'; // members-only post photos

// Folders uploadController writes to. Its file names start with "<uploaderId>_".
const IMAGE_FOLDERS = ['profiles', 'covers', 'services', 'branding', 'products', 'push', 'uploads'];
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
    const keys = await supabaseStore(bucket).list('community', mine);
    for (let i = 0; i < keys.length; i += CHUNK) {
      const part = keys.slice(i, i + CHUNK);
      const { error } = await supabaseAdmin.from('community_media').delete().in('url', part.map(urlOf));
      if (error) console.warn('purgeUserStorage: community photos kept (non-fatal):', error.message);
      else removed += await supabaseStore(bucket).remove(part);
    }
  }
  return removed;
};

const purgeSupportFiles = async (userId) => {
  const { data } = await supabaseAdmin.from('support_threads').select('id').eq('user_id', userId);
  const keys = [];
  const store = supabaseStore(SUPPORT_BUCKET);
  for (const t of data || []) keys.push(...await store.list(t.id));
  return store.remove(keys);
};

// Throws when the count is unknown, so an unsure answer never allows a delete.
const anyRow = async (query) => {
  const { count, error } = await query;
  if (error) throw error;
  if (typeof count !== 'number') throw new Error('sales count unavailable');
  return count > 0;
};
const anySold = (purchases) => anyRow(purchases.in('payment_status', ['paid', 'refunded']));

/**
 * Has anyone bought one of this host's products? Deleting the profile cascades to
 * products and their purchases, so a host with sales is not deleted. Same "sold" rule
 * as deleteProduct. Throws when it cannot tell.
 */
const hasSoldProducts = async (userId) => {
  const { data: products, error } = await supabaseAdmin
    .from('products').select('id').eq('host_id', userId);
  if (error) throw error;
  if (!products?.length) return false;
  return anySold(supabaseAdmin.from('product_purchases')
    .select('id', { count: 'exact', head: true })
    .in('product_id', products.map((p) => p.id)));
};

/** The same rule for courses: deleting the profile also deletes them and their purchases. */
const hasSoldCourses = (userId) => anySold(supabaseAdmin.from('course_purchases')
  .select('id', { count: 'exact', head: true })
  .eq('host_id', userId));

/** Members whose Razorpay subscription is still running. Free members do not count. */
const hasPaidMembers = (userId) => anyRow(supabaseAdmin.from('community_membership_subscriptions')
  .select('id', { count: 'exact', head: true })
  .eq('host_id', userId).in('status', ['active', 'past_due'])
  .not('razorpay_subscription_id', 'is', null));

/**
 * Remove all Storage objects belonging to `userId`.
 * @param {string} userId
 * @param {{profile_image?: string, cover_image?: string}} profile - the row's
 *        image URLs, read BEFORE the delete. Optional; it catches images whose
 *        name does not start with the user's id. Only keys in IMAGE_FOLDERS that
 *        name no other account are removed.
 * @returns {Promise<{images: number, kyc: number, support: number, products: number}>}
 *        removed per bucket.
 */
const purgeUserStorage = async (userId, profile = {}) => {
  const removed = { images: 0, kyc: 0, support: 0, products: 0 };
  if (!userId) return removed;

  // 1) Public images: the two on the profile row, plus everything the user uploaded.
  const imageKeys = new Set([profile?.profile_image, profile?.cover_image]
    .map(imagesPathFromUrl)
    .filter((k) => k && IMAGE_FOLDERS.includes(k.split('/')[0]) && !namesOtherOwner(k, userId)));
  const images = supabaseStore(IMAGES_BUCKET);
  for (const folder of IMAGE_FOLDERS) {
    for (const k of await images.list(folder, `${userId}_`)) imageKeys.add(k);
  }
  removed.images = await images.remove([...imageKeys]);
  try { removed.images += await purgeCommunityPhotos(userId); } catch (e) {
    console.warn('purgeUserStorage: community photos failed (non-fatal):', e?.message);
  }

  // 2) Private KYC bucket: submission docs (kyc/<userId>/*) and admin-uploaded
  //    host documents (kyc/host-docs/<userId>/*). Found by prefix so we catch
  //    every file regardless of what the DB rows referenced.
  const kyc = supabaseStore(KYC_BUCKET);
  const kycKeys = [
    ...(await kyc.list(userId)),
    ...(await kyc.list(`host-docs/${userId}`)),
  ];
  removed.kyc = await kyc.remove(kycKeys);

  // 3) Support chat screenshots.
  try { removed.support = await purgeSupportFiles(userId); } catch (e) {
    console.warn('purgeUserStorage: support files failed (non-fatal):', e?.message);
  }

  // 4) Product files. A host with sales is never deleted (hasSoldProducts), so no buyer
  //    needs any of these. Supabase holds both folder forms uploads have used; in R2,
  //    incoming/ holds direct uploads that were never finished.
  for (const store of productStores()) {
    const folders = store === supabaseProducts
      ? [`products/${userId}`, userId]
      : [`products/${userId}`, `incoming/products/${userId}`];
    const keys = await Promise.all(folders.map((folder) => store.list(folder)));
    removed.products += await store.remove(keys.flat());
  }

  return removed;
};

module.exports = { purgeUserStorage, hasSoldProducts, hasSoldCourses, hasPaidMembers, imagesPathFromUrl };
