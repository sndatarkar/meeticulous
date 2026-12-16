'use strict';
// Reads explore_trust_inputs (v3.262) → Map of "type:id" → facts. Trust only orders
// results, so a failed or missing function means neutral trust, never a broken search.
const { supabaseAdmin } = require('../config/supabase');

async function loadTrustInputs() {
  try {
    const { data, error } = await supabaseAdmin.rpc('explore_trust_inputs');
    if (error) throw error;
    return new Map((data || []).map((r) => [`${r.item_type}:${r.item_id}`, r]));
  } catch (err) {
    console.warn('[explore.trust]', err?.message || err);
    return new Map();
  }
}

module.exports = { loadTrustInputs };
