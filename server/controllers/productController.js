// Phase 3: Digital Products — CRUD + secure download
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const otpStore = require('../utils/otpStore');
const crypto = require('crypto');
const { round2 } = require('../lib/pricingEngine');
const { sortHostOrder, applyHostOrder } = require('../services/catalogOrder');
const { withGuestPrices } = require('../services/guestPrice');
const platformConfig = require('../services/platformConfig');
const stateService = require('../services/stateService');
const { sendProductDownloadEmail, notifyProductWhatsApp } = require('../utils/productEmail');
const { runInBackground } = require('../utils/background');
const { canActivateMore } = require('../middleware/planMiddleware');
const { resolveCatalogItem } = require('../services/catalogSlug');
const { isPlainKey, namesOtherOwner, inOwnFolder } = require('../utils/storageKey');
const { securityLog } = require('../utils/logger');
const { closedCode, sendPageClosed, refuseClosedSale } = require('../services/hostPage');
const { reviewsOff, reviewsOffHosts } = require('../services/hostReviews');
const { locate } = require('../services/storage/productFiles');


const SIGNED_URL_TTL_SECONDS = 60; // short-lived: link is single-use-ish, expires fast

// A saved link into our bucket must be this host's own upload. External links
// (e.g. Google Drive) are the host's business and are never signed.
const FOREIGN_FILE = 'That file link is not one of your uploads. Please upload the file again.';
const isForeignFile = (fileUrl, hostId) => {
  if (typeof fileUrl !== 'string') return false;
  const value = fileUrl.trim();
  const found = locate(value);
  // A bare key is its own key: only a link is checked here.
  return !!found && found.key !== value && !inOwnFolder(found.key, hostId);
};

// Mint a short-lived signed URL for the product file. Works whether the bucket
// is public or private, so it is safe to ship before flipping the bucket private.
// Returns null on failure (caller maps that to a 404).
// A host may paste an external File URL (e.g. Google Drive) instead of uploading.
// That is not in our bucket, so there is nothing to sign: hand it back as-is
// (the editor already warns hosts that external links can be shared).
//
// The key is checked again here, not only on save: it is signed with the service
// role. Older rows hold keys without a host folder, so only an unsafe key or one
// that names another host is refused.
// `title` names the downloaded file where the store supports it (R2).
const signProductFile = async (fileUrl, hostId, title) => {
  const found = locate(fileUrl);
  if (!found) return fileUrl;
  const { store, key: objectKey } = found;
  if (!isPlainKey(objectKey) || namesOtherOwner(objectKey, hostId)) {
    securityLog('PRODUCT_FILE_KEY_REFUSED', { host_id: hostId });
    return null;
  }
  if (!store) return null; // in R2, but R2 is not set up here
  const ext = `.${objectKey.split('.').pop()}`;
  const filename = title && (title.toLowerCase().endsWith(ext.toLowerCase()) ? title : title + ext);
  return store.signedUrl(objectKey, SIGNED_URL_TTL_SECONDS, filename);
};

// Build a slug that is unique within a host's catalogue, so a product can be
// addressed by /:username/:slug. Two products with the same title under one host
// get -2, -3 … suffixes. Uniqueness is per host (the public route is scoped by
// username), so two different hosts may share a slug.
const slugify = (title) =>
  String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'product';

const uniqueHostSlug = async (hostId, title) => {
  const base = slugify(title);
  const { data: rows } = await supabaseAdmin
    .from('products').select('slug').eq('host_id', hostId).like('slug', `${base}%`);
  const used = new Set((rows || []).map((r) => r.slug));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
};

const isSchemaMissing = (err) =>
  Boolean(err && /Could not find the|column.*does not exist/i.test(err.message || ''));

const HTTP_RE = /^https?:\/\//i;

const cleanStringList = (arr, maxItems = 24, maxLen = 160) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => String(x || '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
};

const cleanPreviewImages = (arr) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => String(x || '').trim())
    .filter((u) => u && HTTP_RE.test(u))
    .slice(0, 4);
};

const cleanFaqs = (arr) => {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((f) => ({
      question: String(f?.question ?? f?.q ?? '').trim().slice(0, 240),
      answer: String(f?.answer ?? f?.a ?? '').trim().slice(0, 2000),
    }))
    .filter((f) => f.question && f.answer)
    .slice(0, 15);
};

// Older schemas may lack optional file metadata. Never discard required product content.
const runWithProductFallbacks = async (payload, exec) => {
  const result = await exec(payload);
  if (!isSchemaMissing(result.error) || !/\b(product_url|file_name|file_size_bytes)\b/i.test(result.error.message || '')) return result;
  const { product_url, file_name, file_size_bytes, ...rest } = payload;
  return exec(rest);
};

const createProduct = async (req, res) => {
  try {
    const {
      title, description, type, price, file_url, thumbnail_url,
      product_url, file_name, file_size_bytes,
      short_description, long_description, included_items, preview_images, faqs, important_note,
    } = req.body;
    if (!title || price == null) return res.status(400).json({ message: 'title and price are required' });
    if (isForeignFile(file_url, req.user.id)) return res.status(400).json({ message: FOREIGN_FILE, field: 'file_url' });

    const slug = await uniqueHostSlug(req.user.id, title);

    const payload = {
      host_id: req.user.id, title, description, type: type || 'pdf', price,
      file_url, thumbnail_url, slug,
      product_url, file_name, file_size_bytes,
      ...(short_description !== undefined && { short_description: String(short_description || '').trim() || null }),
      ...(long_description !== undefined && { long_description: String(long_description || '').trim() || null }),
      ...(included_items !== undefined && { included_items: cleanStringList(included_items) }),
      ...(preview_images !== undefined && { preview_images: cleanPreviewImages(preview_images) }),
      ...(faqs !== undefined && { faqs: cleanFaqs(faqs) }),
      ...(important_note !== undefined && { important_note: String(important_note || '').trim() || null }),
    };

    const result = await runWithProductFallbacks(
      payload,
      (p) => supabaseAdmin.from('products').insert(p).select().single(),
    );

    if (result.error) return safeError(res, result.error);
    res.status(201).json(result.data);
  } catch (error) { safeError(res, error); }
};

// ── GET /api/products/mine ────────────────────────────────────
const getMyProducts = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('products')
      .select('*').eq('host_id', req.user.id).order('created_at', { ascending: false });
    if (error) return safeError(res, error);
    // Kept Catalog: the host's order (v3.227) + what a guest pays (server-computed).
    res.json(await withGuestPrices(sortHostOrder(data || []), 'product', req.user.id));
  } catch (error) { safeError(res, error); }
};

// ── PUT /api/products/:id ─────────────────────────────────────
const updateProduct = async (req, res) => {
  try {
    const {
      title, description, type, price, file_url, thumbnail_url, is_active,
      product_url, file_name, file_size_bytes,
      short_description, long_description, included_items, preview_images, faqs, important_note,
    } = req.body;
    if (isForeignFile(file_url, req.user.id)) {
      // The editor sends the saved link back with every edit; an older one may stay.
      const { data: saved } = await supabaseAdmin
        .from('products').select('file_url').eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
      if (saved?.file_url !== file_url) return res.status(400).json({ message: FOREIGN_FILE, field: 'file_url' });
    }
    // P1-1: activating a product (is_active false→true) must respect the plan's
    // active-product cap. Only gate on a real transition so editing an
    // already-active product (which re-sends is_active:true) isn't blocked.
    if (is_active === true) {
      const { data: current } = await supabaseAdmin
        .from('products').select('is_active').eq('id', req.params.id).eq('host_id', req.user.id).single();
      if (current && current.is_active === false) {
        const gate = await canActivateMore(req.user.id, 'digital_products');
        if (!gate.ok) return res.status(gate.status).json({ message: gate.message, upgrade_required: true });
      }
    }

    const updates = { updated_at: new Date().toISOString() };
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (type !== undefined) updates.type = type;
    if (price !== undefined) updates.price = price;
    if (file_url !== undefined) updates.file_url = file_url;
    if (thumbnail_url !== undefined) updates.thumbnail_url = thumbnail_url;
    if (is_active !== undefined) updates.is_active = is_active;
    if (product_url !== undefined) updates.product_url = product_url;
    if (file_name !== undefined) updates.file_name = file_name;
    if (file_size_bytes !== undefined) updates.file_size_bytes = file_size_bytes;
    if (short_description !== undefined) updates.short_description = String(short_description || '').trim() || null;
    if (long_description !== undefined) updates.long_description = String(long_description || '').trim() || null;
    if (included_items !== undefined) updates.included_items = cleanStringList(included_items);
    if (preview_images !== undefined) updates.preview_images = cleanPreviewImages(preview_images);
    if (faqs !== undefined) updates.faqs = cleanFaqs(faqs);
    if (important_note !== undefined) updates.important_note = String(important_note || '').trim() || null;

    const runUpdate = (u) => supabaseAdmin.from('products')
      .update(u).eq('id', req.params.id).eq('host_id', req.user.id).select().single();

    const result = await runWithProductFallbacks(updates, runUpdate);

    if (result.error) return safeError(res, result.error);
    res.json(result.data);
  } catch (error) { safeError(res, error); }
};

// ── DELETE /api/products/:id ──────────────────────────────────
// A sold product is never deleted: product_purchases is ON DELETE CASCADE, so it
// would take buyer downloads and the sale rows payouts/ledger/withholding read.
const deleteProduct = async (req, res) => {
  try {
    const { count, error: soldErr } = await supabaseAdmin.from('product_purchases')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', req.params.id).in('payment_status', ['paid', 'refunded']);
    if (soldErr) return safeError(res, soldErr); // fail closed: unsure = keep it
    if (count > 0) return res.status(409).json({ message: 'People have bought this. Hide it instead so they keep access.' });
    const { error } = await supabaseAdmin.from('products')
      .delete().eq('id', req.params.id).eq('host_id', req.user.id);
    if (error) return safeError(res, error);
    res.json({ message: 'Product deleted' });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/products/host/:username ─────────────────────────
// Public — returns active products for a vendor's profile page
const getHostProducts = async (req, res) => {
  try {
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id').eq('username', req.params.username).single();
    if (!host) return res.status(404).json({ message: 'Host not found' });

    const richCols = 'id, title, description, short_description, type, price, thumbnail_url, slug, purchase_count, file_size_bytes, created_at, updated_at';
    const coreCols = 'id, title, description, type, price, thumbnail_url, slug, purchase_count, created_at, updated_at';

    let { data, error } = await supabaseAdmin.from('products')
      .select(richCols)
      .eq('host_id', host.id).eq('is_active', true)
      .order('created_at', { ascending: false });
    if (isSchemaMissing(error)) {
      ({ data, error } = await supabaseAdmin.from('products')
        .select(coreCols)
        .eq('host_id', host.id).eq('is_active', true)
        .order('created_at', { ascending: false }));
    }
    if (error) return safeError(res, error);
    // The host's own order (v3.227); falls back to newest-first.
    res.json(await applyHostOrder('products', host.id, data || []));
  } catch (error) { safeError(res, error); }
};

// ── GET /api/products/:id ─────────────────────────────────────
// Public — single product detail
const getProduct = async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('products')
      .select('id, host_id, title, description, type, price, thumbnail_url, slug, purchase_count, profiles!products_host_id_fkey(name, username, profile_image, tagline)')
      .eq('id', req.params.id).eq('is_active', true).single();
    if (error || !data) return res.status(404).json({ message: 'Product not found' });
    const { host_id: hostId, ...product } = data;
    const closed = await closedCode({ id: hostId });
    if (closed) return sendPageClosed(res, closed);
    res.json(product);
  } catch (error) { safeError(res, error); }
};

// A lapsed grant (24 h or 3 downloads) is self-serve: the product checkout page
// has "Already bought it? Get your link again" (resendDownloadLink below).
const LAPSED_LINK_HELP = (why) =>
  `${why} Open the product page and choose "Already bought it? Get your link again" for a fresh link.`;

// ── GET /api/products/download/:token ────────────────────────
// Secure file download — validates token, returns file_url, increments download_count
const downloadProduct = async (req, res) => {
  try {
    const { token } = req.params;
    const { data: purchase, error } = await supabaseAdmin
      .from('product_purchases')
      .select('*, products(file_url, title, host_id)')
      .eq('download_token', token)
      .single();

    if (error || !purchase) return res.status(404).json({ message: 'Download link not found or expired' });
    if (purchase.payment_status !== 'paid') return res.status(403).json({ message: 'Payment not completed' });
    if (new Date(purchase.download_token_expires_at) < new Date())
      return res.status(410).json({ message: LAPSED_LINK_HELP('This download link has expired.') });
    if (purchase.download_count >= 3)
      return res.status(410).json({ message: LAPSED_LINK_HELP('This link has been used 3 times, the limit.') });

    const fileUrl = purchase.products?.file_url;
    if (!fileUrl) return res.status(404).json({ message: 'File not found. Contact the seller.' });

    // Mint a short-lived signed URL instead of leaking the public storage URL.
    const signedUrl = await signProductFile(fileUrl, purchase.products.host_id || purchase.host_id, purchase.products.title);
    if (!signedUrl) return res.status(404).json({ message: 'File not found. Contact the seller.' });

    // Count the download only once there is a file to hand over, so a failed
    // lookup never spends one of the buyer's 3 downloads.
    await supabaseAdmin.from('product_purchases')
      .update({ download_count: purchase.download_count + 1 }).eq('id', purchase.id);

    // Return the signed URL — frontend redirects to it
    res.json({
      file_url: signedUrl,
      title: purchase.products?.title,
      downloads_remaining: 2 - purchase.download_count,
    });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/products/free-download ─────────────────────────
// For free products — OTP verified (or authenticated session, matching ServiceBooking), issue download token
const freeDownload = async (req, res) => {
  try {
    const { product_id, buyer_name, buyer_phone, otp } = req.body;
    // Validate email; never trust a client-supplied buyer_id (derive from auth).
    const buyerEmail = String(req.body.buyer_email || '').toLowerCase().trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(buyerEmail)) {
      return res.status(400).json({ message: 'A valid email is required' });
    }

    const billing = stateService.normalizeBilling({ state: req.body.buyer_state }, { requireState: false });
    if (!billing.ok) return res.status(400).json({ message: billing.error, field: 'buyer_state' });
    const buyerState = billing.billing?.state;

    const buyerId = req.user?.id || null;

    // Identity check: signed-in users skip OTP (matching ServiceBooking bookDirectly);
    // anonymous guests must prove ownership with a verified single-use OTP.
    if (!buyerId) {
      const otpResult = await otpStore.verifyContact({ email: buyerEmail, phone: buyer_phone, otp });
      if (!otpResult.valid) {
        return res.status(400).json({ message: 'Invalid or expired code', field: 'otp' });
      }
    }

    const { data: product } = await supabaseAdmin
      .from('products')
      .select('id, title, price, host_id, file_url, product_url, profiles!products_host_id_fkey(username, name)')
      .eq('id', product_id).single();

    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (product.price !== 0) return res.status(400).json({ message: 'This product requires payment' });
    // Only file_url is ever served (downloadProduct); product_url is a page link,
    // so a product without a file would hand out a token that 404s.
    if (!product.file_url) return res.status(404).json({ message: 'File not available' });

    // Email the secure link (deferred) — same delivery the paid path uses, so the
    // "a copy has been sent to you" promise on the page holds for free products too.
    // The same link on WhatsApp; the host hears about a NEW download only, not a re-send.
    const emailLink = (downloadToken, alertHost = false) => {
      runInBackground('product:free-download-email', () =>
        sendProductDownloadEmail({
          to: buyerEmail, username: product.profiles?.username, productId: product.id,
          productTitle: product.title, hostName: product.profiles?.name, downloadToken, isFree: true,
        }));
      runInBackground('product:whatsapp', () => notifyProductWhatsApp({
        product, buyer: { name: buyer_name, phone: buyer_phone }, downloadToken, isFree: true, alertHost,
      }));
    };

    // Dedupe: reuse a still-valid token for the same product+email instead of
    // spawning a new purchase row on every call (anti-spam / DB-bloat guard).
    const { data: existing } = await supabaseAdmin
      .from('product_purchases')
      .select('id, buyer_id, download_token, download_token_expires_at')
      .eq('product_id', product_id).eq('buyer_email', buyerEmail)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (existing && new Date(existing.download_token_expires_at) > new Date()) {
      if (buyerId && !existing.buyer_id) {
        try {
          await supabaseAdmin.from('product_purchases').update({ buyer_id: buyerId }).eq('id', existing.id);
        } catch (_) { /* best effort link */ }
      }
      emailLink(existing.download_token);
      return res.json({ download_token: existing.download_token, purchase_id: existing.id, reused: true });
    }

    // After the re-send above, so a link that still works is sent again. Once it has expired they
    // use "get your link again" (resendDownloadLink), which a closed page does not stop.
    if (await refuseClosedSale(res, product.host_id)) return;

    const downloadToken = crypto.randomUUID();
    const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const { data: purchase, error } = await supabaseAdmin.from('product_purchases').insert({
      product_id, host_id: product.host_id,
      buyer_id: buyerId, buyer_name, buyer_email: buyerEmail, buyer_phone,
      ...(buyerState && { buyer_state: buyerState }),
      amount_paid: 0, platform_fee: 0, payment_status: 'paid',
      download_token: downloadToken,
      download_token_expires_at: tokenExpires.toISOString(),
    }).select().single();
    if (error) throw error;

    try {
      if (typeof supabaseAdmin.rpc === 'function') {
        await supabaseAdmin.rpc('increment_product_purchase_count', { row_id: product.id });
      }
    } catch (_) { /* non-fatal counter */ }

    emailLink(downloadToken, true);
    res.json({ download_token: downloadToken, purchase_id: purchase?.id || null, purchase });
  } catch (error) { safeError(res, error); }
};

// Public detail columns + the host's theme_color (purchase page accent) and a
// server-computed platform_fee so the client never hardcodes the fee.
const PUBLIC_PRODUCT_COLS_RICH =
  'id, title, description, short_description, long_description, included_items, preview_images, faqs, important_note, ' +
  'type, price, thumbnail_url, product_url, file_name, file_size_bytes, slug, purchase_count, created_at, updated_at, ' +
  'profiles!products_host_id_fkey(id, name, username, profile_image, tagline, bio, location, created_at, theme_color, is_verified, profession, social_links)';

const PUBLIC_PRODUCT_COLS_CORE =
  'id, title, description, type, price, thumbnail_url, slug, purchase_count, created_at, updated_at, ' +
  'profiles!products_host_id_fkey(name, username, profile_image, tagline, theme_color, is_verified, profession, social_links)';

// Fail-soft enrichment for the public product detail page: verified buyer reviews,
// rating breakdown, total host products, and sibling products ("More from host", no service cross-sell).
const loadProductPublicExtras = async (hostId, productId) => {
  const emptyBreakdown = [5, 4, 3, 2, 1].map((star) => ({ star, count: 0 }));
  let reviews = [];
  let moreProducts = [];
  let totalProducts = 0;
  const noReviews = await reviewsOff({ id: hostId });

  await Promise.all([
    (async () => {
      try {
        const { data, error } = await supabaseAdmin
          .from('reviews')
          .select('id, rating, comment, created_at, product_purchase_id, profiles!reviews_reviewer_id_fkey(name, profile_image)')
          .eq('product_id', productId)
          .eq('direction', 'guest_to_host')
          .neq('status', 'hidden')
          .order('created_at', { ascending: false })
          .limit(30);
        if (!error && Array.isArray(data) && !noReviews) reviews = data;
      } catch (_) { /* pre-v3.256 DB or partial test mock -> empty reviews */ }
    })(),
    (async () => {
      try {
        const { data, error } = await supabaseAdmin
          .from('products')
          .select('id, title, slug, type, price, thumbnail_url, file_size_bytes')
          .eq('host_id', hostId)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(6);
        if (!error && Array.isArray(data)) {
          totalProducts = data.length;
          moreProducts = data.filter((p) => p && p.slug && String(p.id) !== String(productId)).slice(0, 4);
        }
      } catch (_) { /* degrade to empty */ }
    })(),
  ]);

  const avgRating = reviews.length
    ? parseFloat((reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length).toFixed(2))
    : 0;
  const ratingBreakdown = reviews.length
    ? [5, 4, 3, 2, 1].map((star) => ({
      star,
      count: reviews.filter((r) => Number(r.rating) === star).length,
    }))
    : emptyBreakdown;

  return { reviews, ...(noReviews && { reviews_off: true }), avgRating, ratingBreakdown, moreProducts, totalProducts };
};

// Did this visitor pay for this product: the emailed link's token (?dl=), or signed in as the
// buyer? A lapsed token still counts: it opens the page only, and downloadProduct keeps its limits.
const hasBoughtProduct = async (productId, req) => {
  const paidWith = async (column, value) => {
    if (!value || typeof value !== 'string') return false;
    const { data, error } = await supabaseAdmin.from('product_purchases').select('id')
      .eq('product_id', productId).eq('payment_status', 'paid').eq(column, value).limit(1).maybeSingle();
    if (error && error.code !== '22P02') throw error; // 22P02 = not a uuid, so not a token of ours
    return !!data;
  };
  return (await paidWith('download_token', req.query?.dl)) || paidWith('buyer_id', req.user?.id);
};

// ── GET /api/products/p/:username/:key ───────────────────────
// Public — resolve a product by host username + slug, then id (old
// /:profileSlug/product/:id links and emailed ?dl deep links), then a legacy
// slug (v3.229). The payload's `slug` is the canonical one: the page redirects
// to /:username/products/<slug> when the key differs.
const getProductPublic = async (req, res) => {
  try {
    const { username, key } = req.params;
    const { data: host } = await supabaseAdmin
      .from('profiles').select('id').eq('username', username).single();
    if (!host) return res.status(404).json({ message: 'Product not found' });

    let resolved = await resolveCatalogItem('products', host.id, key, PUBLIC_PRODUCT_COLS_RICH);
    if (isSchemaMissing(resolved.error)) {
      resolved = await resolveCatalogItem('products', host.id, key, PUBLIC_PRODUCT_COLS_CORE);
    }
    const { data } = resolved;
    const closed = await closedCode({ id: host.id });
    if (!data) return closed ? sendPageClosed(res, closed) : res.status(404).json({ message: 'Product not found' });
    if (closed) {
      // product_id: "get your link again" (resendDownloadLink) asks for it.
      if (!(await hasBoughtProduct(data.id, req))) return sendPageClosed(res, closed, { product_id: data.id });
      res.set('Cache-Control', 'private, no-store'); // this buyer's answer, never anyone else's
    }

    const [cfg, extras] = await Promise.all([
      platformConfig.getConfig(),
      loadProductPublicExtras(host.id, data.id),
    ]);

    // No platform fee on digital goods (pricing v2 §2.1 Change A): the guest fee is a BOOKING fee, appointments only. The guest pays the listed price; fields stay in the payload at 0 so older clients render unchanged.
    res.json({
      ...data,
      ...extras,
      platform_fee: 0,
      platform_fee_gst: 0,
      gst_rate: cfg.gstRate,
      total: round2(Number(data.price) || 0),
      ...(closed && { page_closed: true, closed_code: closed, moreProducts: [] }), // nothing here is for sale
    });
  } catch (error) { safeError(res, error); }
};

// ── GET /api/products/purchased ──────────────────────────────
// Authenticated buyer's Downloads library (/user/downloads). Strict buyer_id match
// (mirrors getPurchasedCourses) so unverified profile email edits can never claim
// another person's purchase. Deduplicates multiple downloads of the same product
// to the most recent row, and attaches the buyer's own review if present.
const getPurchasedProducts = async (req, res) => {
  try {
    // Library reviews are per purchase. Do not return download credentials or
    // collapse separate purchases of the same item in this view.
    if (req.query?.view === 'reviews') {
      const { data: purchases, error } = await supabaseAdmin.from('product_purchases')
        .select('id, created_at, products(id, title, slug, thumbnail_url, profiles!products_host_id_fkey(name, username)), reviews(id, rating, comment, reviewer_id)')
        .eq('buyer_id', req.user.id).eq('payment_status', 'paid')
        .order('created_at', { ascending: false });
      if (error) return safeError(res, error);
      const off = await reviewsOffHosts();
      return res.json(purchases.filter(row => row.products).map(row => ({
        ...row.products,
        purchase_id: row.id,
        purchased_at: row.created_at,
        host_reviews_off: off.usernames.has(String(row.products.profiles?.username || '').toLowerCase()),
        review: [row.reviews].flat().find(review => review?.reviewer_id === req.user.id) || null,
      })));
    }
    const richSelect =
      'id, product_id, amount_paid, payment_status, download_token, download_token_expires_at, download_count, razorpay_payment_id, created_at, ' +
      'products(id, title, slug, type, price, thumbnail_url, product_url, file_name, file_size_bytes, profiles!products_host_id_fkey(id, name, username, profile_image))';
    const coreSelect =
      'id, product_id, amount_paid, payment_status, download_token, download_token_expires_at, download_count, created_at, ' +
      'products(id, title, slug, type, price, thumbnail_url, profiles!products_host_id_fkey(id, name, username, profile_image))';

    let { data, error } = await supabaseAdmin
      .from('product_purchases')
      .select(richSelect)
      .eq('buyer_id', req.user.id)
      .eq('payment_status', 'paid')
      .order('created_at', { ascending: false });

    if (isSchemaMissing(error)) {
      ({ data, error } = await supabaseAdmin
        .from('product_purchases')
        .select(coreSelect)
        .eq('buyer_id', req.user.id)
        .eq('payment_status', 'paid')
        .order('created_at', { ascending: false }));
    }
    if (error) return safeError(res, error);

    const seen = new Set();
    const rows = [];
    for (const r of data || []) {
      if (!r?.products) continue;
      if (seen.has(r.product_id)) continue;
      seen.add(r.product_id);
      rows.push(r);
    }

    // Attach buyer's existing review per purchase (fail-soft pre-v3.256).
    const reviewByPurchase = new Map();
    if (rows.length > 0) {
      try {
        const { data: revs, error: revErr } = await supabaseAdmin
          .from('reviews')
          .select('id, product_purchase_id, rating, comment, created_at')
          .eq('reviewer_id', req.user.id)
          .in('product_purchase_id', rows.map((r) => r.id));
        if (!revErr && Array.isArray(revs)) {
          for (const rv of revs) {
            if (rv.product_purchase_id) reviewByPurchase.set(rv.product_purchase_id, rv);
          }
        }
      } catch (_) { /* pre-v3.256 */ }
    }

    res.json(rows.map((r) => ({
      purchase_id: r.id,
      purchased_at: r.created_at,
      amount_paid: Number(r.amount_paid || 0),
      payment_id: r.razorpay_payment_id || null,
      download_token: r.download_token,
      download_token_expires_at: r.download_token_expires_at,
      download_count: Number(r.download_count || 0),
      review: reviewByPurchase.get(r.id) || null,
      ...r.products,
    })));
  } catch (error) { safeError(res, error); }
};

// ── POST /api/products/purchased/:purchaseId/refresh-token ───
// Authenticated owner 1-click download-token refresh from /user/downloads when the
// 24h / 3-download grant has lapsed — no email OTP needed because the buyer session
// owns the purchase row directly.
const refreshPurchasedProductToken = async (req, res) => {
  try {
    const { data: purchase, error } = await supabaseAdmin
      .from('product_purchases')
      .select('id, buyer_id, product_id, payment_status')
      .eq('id', req.params.purchaseId)
      .maybeSingle();

    if (error || !purchase) return res.status(404).json({ message: 'Purchase not found' });
    if (purchase.buyer_id !== req.user.id) return res.status(403).json({ message: 'Not authorized' });
    if (purchase.payment_status !== 'paid') return res.status(400).json({ message: 'Payment not completed' });

    const downloadToken = crypto.randomUUID();
    const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { error: upErr } = await supabaseAdmin
      .from('product_purchases')
      .update({
        download_token: downloadToken,
        download_token_expires_at: tokenExpires,
        download_count: 0,
      })
      .eq('id', purchase.id);
    if (upErr) return safeError(res, upErr);

    res.json({
      download_token: downloadToken,
      download_token_expires_at: tokenExpires,
      download_count: 0,
    });
  } catch (error) { safeError(res, error); }
};

// ── POST /api/products/resend-link ───────────────────────────
// Public — re-issue a download link for a buyer's existing PAID purchase when
// the 24h / 3-download grant has lapsed. Email ownership is proven by OTP
// (logged-in buyers who own the row skip it). The OTP gate runs BEFORE the
// existence check returns anything distinguishable, so this can't be used to
// probe which emails bought which product.
const resendDownloadLink = async (req, res) => {
  try {
    const { product_id, otp } = req.body;
    const buyerEmail = String(req.body.buyer_email || '').toLowerCase().trim();
    if (!product_id || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(buyerEmail)) {
      return res.status(400).json({ message: 'A valid email and product are required' });
    }

    const { data: purchase } = await supabaseAdmin
      .from('product_purchases')
      .select('id, buyer_id')
      .eq('product_id', product_id).eq('buyer_email', buyerEmail).eq('payment_status', 'paid')
      .order('created_at', { ascending: false }).limit(1).maybeSingle();

    // A logged-in buyer who owns the row skips OTP; everyone else must present a
    // valid code. The OTP check happens regardless of whether a purchase exists,
    // so the response is identical (400 on bad code) either way — no oracle.
    const owns = purchase && req.user?.id && purchase.buyer_id && req.user.id === purchase.buyer_id;
    if (!owns) {
      const otpResult = await otpStore.verify(buyerEmail, otp);
      if (!otpResult.valid) return res.status(400).json({ message: otpResult.reason || 'Invalid or expired code', field: 'otp' });
    }

    const genericOk = { message: 'If a purchase exists for that email, a fresh download link is on its way.' };
    if (!purchase) return res.json(genericOk);

    const { data: product } = await supabaseAdmin
      .from('products')
      .select('id, title, file_url, profiles!products_host_id_fkey(username, name)')
      .eq('id', product_id).single();
    if (!product?.file_url) return res.status(404).json({ message: 'File no longer available. Contact the seller.' });

    const downloadToken = crypto.randomUUID();
    const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await supabaseAdmin.from('product_purchases')
      .update({
        download_token: downloadToken,
        download_token_expires_at: tokenExpires.toISOString(),
        download_count: 0,
      })
      .eq('id', purchase.id);

    runInBackground('product:resend-link-email', () => sendProductDownloadEmail({
      to: buyerEmail, username: product.profiles?.username, productId: product.id,
      productTitle: product.title, hostName: product.profiles?.name, downloadToken, isFree: false,
    }));

    // The caller proved ownership (session or OTP), so it's safe to hand back the
    // token for an immediate in-page download in addition to the email.
    res.json({ ...genericOk, download_token: downloadToken });
  } catch (error) { safeError(res, error); }
};

module.exports = {
  createProduct, getMyProducts, updateProduct, deleteProduct,
  getHostProducts, getProduct, getProductPublic, downloadProduct,
  freeDownload, resendDownloadLink,
  getPurchasedProducts, refreshPurchasedProductToken,
};
