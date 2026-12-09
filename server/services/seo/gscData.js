'use strict';
// gscData.js — read side of Search Console data (seo_gsc_urls / seo_gsc_queries,
// written by gscSync) for the scorers. Two things the raw tables don't give you:
//
//  1. URL matching. GSC reports the URL Google indexed (a sc-domain property can
//     list http://, www. or trailing-slash variants), while the crawler/CLI score
//     https://meeticulous.com/path. A plain Map.get(url) silently misses those, so
//     every page scores as "no Search Console data". gscUrlKey() folds them.
//  2. Pagination. PostgREST caps a select at 1000 rows; seo_gsc_queries holds up
//     to GSC_QUERY_MAX (5000) rows, so an unpaged select drops most of them.
//
// Everything fails soft (missing table / unsynced / no creds → empty maps).

const PAGE = 1000;

// Canonical match key: https, no www., lower-case host, no fragment, no trailing
// slash (root stays "/"). Path case and query string are kept — they can be
// genuinely different pages.
function gscUrlKey(u) {
  if (!u) return '';
  try {
    const x = new URL(String(u).trim());
    const host = x.hostname.toLowerCase().replace(/^www\./, '');
    let path = x.pathname.replace(/\/+$/, '');
    if (!path) path = '/';
    return `https://${host}${path}${x.search}`;
  } catch {
    return String(u).trim().replace(/#.*$/, '').replace(/\/+$/, '').toLowerCase();
  }
}

// Map whose get/has/set normalise the key, so existing `map.get(page.url)` call
// sites (seoAuditService, rules/gsc.js via the crawler ctx) need no change.
class GscUrlMap extends Map {
  get(k) { return super.get(gscUrlKey(k)); }
  has(k) { return super.has(gscUrlKey(k)); }
  set(k, v) { return super.set(gscUrlKey(k), v); }
}

// seo_gsc_urls rows → GscUrlMap. Variants of one URL are merged field-by-field,
// highest-impressions row first (analytics rows carry the GSC URL, inspection rows
// the crawled URL — both describe the same page).
function indexGscRows(rows) {
  const sorted = [...(rows || [])].sort((a, b) => (b.impressions || 0) - (a.impressions || 0));
  const m = new GscUrlMap();
  for (const r of sorted) {
    const cur = m.get(r.url);
    if (!cur) { m.set(r.url, { ...r }); continue; }
    for (const [k, v] of Object.entries(r)) if (cur[k] == null && v != null) cur[k] = v;
  }
  return m;
}

// seo_gsc_queries rows → GscUrlMap of url → [query rows].
function indexQueryRows(rows) {
  const m = new GscUrlMap();
  for (const r of rows || []) {
    if (!m.has(r.url)) m.set(r.url, []);
    m.get(r.url).push(r);
  }
  return m;
}

async function fetchAll(build) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

const dbOrDefault = (db) => db || require('../../config/supabase').supabaseAdmin;

async function loadGscMap(db) {
  try {
    const d = dbOrDefault(db);
    return indexGscRows(await fetchAll(() => d.from('seo_gsc_urls').select('*').order('url')));
  } catch { return new GscUrlMap(); }
}

async function loadQueryMap(db) {
  try {
    const d = dbOrDefault(db);
    return indexQueryRows(await fetchAll(() => d.from('seo_gsc_queries').select('*').order('id')));
  } catch { return new GscUrlMap(); }
}

// One page's GSC context for scorePage(): { gsc, queries } (queries by impressions desc).
async function loadGscForUrl(url, db) {
  const [gscMap, qMap] = await Promise.all([loadGscMap(db), loadQueryMap(db)]);
  return {
    gsc: gscMap.get(url) || null,
    queries: [...(qMap.get(url) || [])].sort((a, b) => (b.impressions || 0) - (a.impressions || 0)),
  };
}

module.exports = { gscUrlKey, GscUrlMap, indexGscRows, indexQueryRows, loadGscMap, loadQueryMap, loadGscForUrl };
