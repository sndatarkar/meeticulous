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

module.exports = { controlRows, loadHidden };
