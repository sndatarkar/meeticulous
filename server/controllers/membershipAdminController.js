// Admin view of every host's membership and passes. Read only: no edits, no
// revenue, no member names (founder, 2026-12-23).
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { fetchAll } = require('../lib/fetchAll');

const MISSING_TABLE_RE = /relation .* does not exist|Could not find the table/i;
const IN_CHUNK = 200; // keeps the `in (...)` URL short

const HOLDS_NOW = ['active', 'past_due'];
const ENDED = ['canceled', 'expired'];

const hostsById = async (ids) => {
  const hosts = {};
  for (let i = 0; i < ids.length; i += IN_CHUNK) {
    const { data, error } = await supabaseAdmin.from('profiles')
      .select('id, name, username, profile_image').in('id', ids.slice(i, i + IN_CHUNK));
    if (error) throw error;
    data.forEach((p) => { hosts[p.id] = { id: p.id, name: p.name, username: p.username, avatar_url: p.profile_image || null }; });
  }
  return hosts;
};

// ── GET /api/admin/memberships ────────────────────────────────
const getMemberships = async (req, res) => {
  try {
    const [programs, subs] = await Promise.all([
      fetchAll(() => supabaseAdmin.from('community_membership_programs')
        .select('id, host_id, name, status, pass_family, tiers:community_membership_tiers(id, name, type, status, position, price_inr, price_inr_yearly, pass_colourway, max_members)')
        .order('id')),
      fetchAll(() => supabaseAdmin.from('community_membership_subscriptions').select('tier_id, status').order('id')),
    ]);
    const error = programs.error || subs.error;
    if (error) {
      if (MISSING_TABLE_RE.test(error.message || '')) return res.json({ programs: [] });
      return safeError(res, error);
    }

    const counts = {};
    subs.data.forEach((s) => {
      const c = counts[s.tier_id] || (counts[s.tier_id] = { members: 0, past_members: 0 });
      if (HOLDS_NOW.includes(s.status)) c.members += 1;
      else if (ENDED.includes(s.status)) c.past_members += 1;
    });
    const hosts = await hostsById([...new Set(programs.data.map((p) => p.host_id))]);

    const list = programs.data.map(({ host_id: hostId, tiers, ...p }) => {
      const withCounts = (tiers || [])
        .sort((a, b) => (a.position || 0) - (b.position || 0))
        .map((t) => ({ ...t, ...(counts[t.id] || { members: 0, past_members: 0 }) }));
      return { ...p, host: hosts[hostId] || null, members: withCounts.reduce((n, t) => n + t.members, 0), tiers: withCounts };
    });
    list.sort((a, b) => b.members - a.members || String(a.name).localeCompare(String(b.name)));
    res.json({ programs: list });
  } catch (error) { safeError(res, error); }
};

module.exports = { getMemberships };
