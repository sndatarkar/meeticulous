'use strict';
// What admins hid from Explore (v3.260). Shared by every Explore list, so hiding a
// host takes everything they sell out of search.
const { supabaseAdmin } = require('../config/supabase');

// Before the migration the tables do not exist, and nothing is hidden or pinned. Any
// other error is thrown: a listing someone hid must not come back because a lookup failed.
const MISSING_TABLE = new Set(['42P01', 'PGRST205']);
const controlRows = ({ data, error }) => {
  if (error && !MISSING_TABLE.has(error.code)) throw error;
  return data || [];
};

// Set of `host:<id>` and `service:<id>`.
async function loadHidden() {
  const rows = controlRows(await supabaseAdmin.from('search_hidden').select('item_type, item_id'));
  return new Set(rows.map((r) => `${r.item_type}:${r.item_id}`));
}

// Hosts who are us: they hold the "Team member of Meeticulous" badge (Admin → Badges).
// Our ranking page promises that team picks never go to our own listings. Throws when it
// cannot tell, badge missing included, so callers refuse the pick instead of guessing.
const TEAM_BADGE = 'team-member-of-meeticulous';
async function loadTeamHosts() {
  const badge = await supabaseAdmin.from('badges').select('id').eq('slug', TEAM_BADGE).maybeSingle();
  if (badge.error) throw badge.error;
  if (!badge.data) throw new Error(`badge ${TEAM_BADGE} not found`);
  const { data, error } = await supabaseAdmin.from('vendor_badges').select('vendor_id').eq('badge_id', badge.data.id).is('revoked_at', null);
  if (error) throw error;
  return new Set((data || []).map((r) => r.vendor_id));
}

module.exports = { controlRows, loadHidden, loadTeamHosts };
