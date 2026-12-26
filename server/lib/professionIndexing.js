/**
 * professionIndexing.js — when a /services/:profession page is worth indexing.
 *
 * FOUNDER DECISION (2026-12-09, audit SEO-002): a profession page is listed in
 * sitemap-professions.xml and indexable ONLY with at least
 * MIN_REAL_HOSTS_TO_INDEX_PROFESSION real hosts. Below it the page still renders
 * (people can browse) but emits noindex — taxonomy rows alone are not supply.
 *
 * "Real host" = a public host (role host, verified, not banned, indexable, has a
 * username — the same rule as the sitemap and the directory host list) that the
 * host_activation view does NOT flag is_test_account (email/name heuristic, v3.161).
 * Not is_internal: since v3.291 that also covers our Supreme team accounts, and the
 * founder decision of 2026-12-26 changed the admin counts only, not this list.
 * ponytail: the heuristic misses team accounts on
 * personal emails; the threshold is what keeps those out today. Upgrade path: a
 * real profiles.is_demo column, read here.
 */
const { supabaseAdmin } = require('../config/supabase');
const { closedHosts } = require('../services/hostPage');

const MIN_REAL_HOSTS_TO_INDEX_PROFESSION = 3;

// Ids of hosts the host_activation view flags as test accounts.
async function fetchInternalHostIds() {
  const flagged = (col) => supabaseAdmin.from('host_activation').select('host_id').eq(col, true);
  let { data, error } = await flagged('is_test_account');
  // Before v3.291 is_internal IS the test-account rule.
  if (error && /is_test_account/.test(error.message || '')) ({ data, error } = await flagged('is_internal'));
  if (error) throw error;
  return new Set((data || []).map((r) => r.host_id));
}

// Map<profession slug, real host count> over every public host.
async function realHostCountsByProfession() {
  const [{ data, error }, internal] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, primary_category')
      .eq('role', 'host').eq('is_verified', true).eq('is_banned', false).eq('is_indexable', true)
      .not('username', 'is', null),
    fetchInternalHostIds(),
  ]);
  if (error) throw error;
  const closed = await closedHosts();
  const counts = new Map();
  for (const p of data || []) {
    if (!p.primary_category || internal.has(p.id) || closed.ids.has(p.id)) continue;
    counts.set(p.primary_category, (counts.get(p.primary_category) || 0) + 1);
  }
  return counts;
}

module.exports = { MIN_REAL_HOSTS_TO_INDEX_PROFESSION, fetchInternalHostIds, realHostCountsByProfession };
