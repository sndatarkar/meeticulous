const CACHE_TTL_MS = 60 * 1000;
let _cache = { at: 0, map: null };

async function loadFlags() {
  const now = Date.now();
  if (_cache.map && now - _cache.at < CACHE_TTL_MS) return _cache.map;
  const map = {};
  try {
    // Lazy require: config/supabase throws at load without a service key, so requiring
    // it here (not at module top) keeps featureFlags import-safe wherever it's pulled in
    // (mirrors the lazy-supabase pattern in supportController). Any error → empty map →
    // per-key default (fail-closed for security keys).
    const { supabaseAdmin } = require('../config/supabase');
    const { data, error } = await supabaseAdmin.from('feature_flags').select('key, enabled');
    if (!error) for (const row of data || []) map[row.key] = !!row.enabled;
  } catch (_) { /* fail-open/closed per key below */ }
  _cache = { at: now, map };
  return map;
}

// Security-boundary flags fail CLOSED. For these keys an absent row or a DB
// read error must NOT silently disable the guard, so they default to `false`
// (the safe / more-restrictive state) rather than `true`. A boundary control
// that fails open is not a control. `unified_login` gates the host/guest login
// separation (authController) — if it can't be read, enforce the separation.
// `crm_admin_sends` is the master gate for admin CRM outbound. It fails CLOSED
// so a missing row or a DB read error means NO sends (an outbound control that
// fails open is not a control). It also ships disabled (featureRegistry).
// `host_linkedin_login` is an opt-in login door: it stays closed if its row is missing or the read fails.
// `bot_tool_loop` gates Tithi's agentic account tool-loop on the authenticated support
// thread. It ships OFF and reads/acts on a signed-in user's own account, so a missing
// row or read error must NOT turn it on — fail closed.
// `crm_automation` is the master switch for every CRM background job (server.js
// crmOnly). It ships OFF and must stay off if its row is missing or the read fails.
// `route_sale_payouts` moves host money (Route transfers for sales): a missing row or
// read error must never start transfers.
// `explore_ranker_v2` swaps the order of Explore results: it must never turn itself on.
// `tithi_free_talk` / `_team` spend AI credits on every message: never on by accident.
// `tithi_posts` publishes to the community without anyone approving it: same.
// `host_webhooks` sends host-chosen outbound HTTP requests: a missing row or read error must never start sending.
// `r2_product_files` sends new product uploads to Cloudflare R2: never on by accident.
// The four lifecycle email jobs write to real people: never on by accident.
const FAIL_CLOSED_KEYS = new Set(['dormant_nudges', 'festival_nudges', 'human_moments', 'empathy_track', 'unified_login', 'crm_admin_sends', 'crm_automation','crm_second_touch', 'crm_list_engagement', 'community', 'community_writes', 'community_tithi', 'community_ads', 'community_v2', 'community_memberships', 'membership_storefront_v2', 'host_linkedin_login', 'bot_tool_loop', 'tithi_proactive', 'bot_institutional_memory', 'bot_person_memory', 'bot_gap_digest', 'web_push', 'marketing_push', 'route_sale_payouts', 'host_webhooks', 'explore_ranker_v2', 'tithi_free_talk', 'tithi_free_talk_team', 'tithi_saved_answers', 'tithi_posts', 'r2_product_files']);

// Fail-open (default): unknown / errored feature flags default to enabled so a
// missing migration never bricks a normal feature. Security keys override this
// and fail closed (see FAIL_CLOSED_KEYS).
async function isFeatureEnabled(key) {
  const map = await loadFlags();
  if (key in map) return map[key];
  return FAIL_CLOSED_KEYS.has(key) ? false : true;
}

function clearCache() { _cache = { at: 0, map: null }; }

module.exports = { isFeatureEnabled, loadFlags, clearCache };
