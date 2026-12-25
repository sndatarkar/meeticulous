// server/services/catalogSlug.js
// Resolve a public product/course URL key to its row: current slug → id (old
// /:u/product/<uuid> links and emailed ?dl deep links) → legacy_slugs (slugs a
// row used to have, e.g. the stripped `demo-` prefix, v3.229). The caller
// compares the returned row's slug with the key and 301s to the canonical
// /:u/products|courses/<slug> URL when they differ — so a UUID or an old slug
// never stays the public URL.
//
// Schema fallback: before v3.229 is applied the legacy_slugs column does not
// exist; that lookup then errors and is treated as "not found", so this works
// on both sides of the migration.
const { supabaseAdmin } = require('../config/supabase');
const { reviewsOff } = require('./hostReviews');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Only plain slugs reach the array filter (no PostgREST syntax in a URL key).
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,159}$/i;

// table: 'products' | 'courses'. Returns { data, error } like a supabase call;
// `error` is only the slug lookup's (callers keep their missing-table handling).
async function resolveCatalogItem(table, hostId, key, cols) {
  const k = String(key || '').trim();
  const base = () => supabaseAdmin.from(table).select(cols).eq('host_id', hostId).eq('is_active', true);

  const bySlug = await base().eq('slug', k).maybeSingle();
  if (bySlug.error || bySlug.data) return { data: bySlug.data || null, error: bySlug.error || null };

  if (UUID_RE.test(k)) {
    const byId = await base().eq('id', k).maybeSingle();
    if (byId.data) return { data: byId.data, error: null };
  }

  if (SLUG_RE.test(k)) {
    const byLegacy = await base().contains('legacy_slugs', [k.toLowerCase()]).limit(1);
    if (!byLegacy.error && byLegacy.data && byLegacy.data.length) return { data: byLegacy.data[0], error: null };
  }
  return { data: null, error: null };
}

// For the prerendered product page. The reviews filter, limit and average match
// loadProductPublicExtras in productController, so bots see the live page's rating.
async function loadProductSeoExtras(hostId, productId) {
  const out = { reviews: [], avgRating: 0, reviewCount: 0, moreProducts: [] };
  if (!productId) return out;
  try {
    const [revRes, moreRes] = await Promise.all([
      supabaseAdmin
        .from('reviews')
        .select('rating, comment, created_at')
        .eq('product_id', productId)
        .eq('direction', 'guest_to_host')
        .neq('status', 'hidden')
        .order('created_at', { ascending: false })
        .limit(30),
      hostId
        ? supabaseAdmin
            .from('products')
            .select('title, slug, type, price')
            .eq('host_id', hostId)
            .eq('is_active', true)
            .neq('id', productId)
            .not('slug', 'is', null)
            .limit(4)
        : Promise.resolve({ data: [] }),
    ]);
    if (!revRes.error && Array.isArray(revRes.data) && revRes.data.length > 0 && !(await reviewsOff({ id: hostId }))) {
      out.reviews = revRes.data;
      out.reviewCount = revRes.data.length;
      const sum = revRes.data.reduce((s, r) => s + (Number(r.rating) || 0), 0);
      out.avgRating = Number((sum / out.reviewCount).toFixed(2));
    }
    if (!moreRes.error && Array.isArray(moreRes.data)) {
      out.moreProducts = moreRes.data;
    }
  } catch (_) {
    // Fail-soft before v3.256 migration
  }
  return out;
}

module.exports = { resolveCatalogItem, loadProductSeoExtras, UUID_RE };
