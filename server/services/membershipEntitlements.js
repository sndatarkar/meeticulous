'use strict';
// "What can this person use with this host, right now?" The one place later features ask
// (library, events, discounts). Same access rule as members-only posts: entitlement.hasAccessNow.
const { supabaseAdmin } = require('../config/supabase');
const { hasAccessNow } = require('./community/entitlement');
const { entitlementsOf, NO_ENTITLEMENTS, ALL_ENTITLEMENTS } = require('../lib/membershipBenefits');

const rows = async (q) => { const { data, error } = await q; if (error) throw error; return data || []; };

/** Always answers every known key. Fails closed: if it cannot be proved, it is false. */
async function entitlementsFor({ hostId, viewerId }) {
  if (!hostId || !viewerId) return NO_ENTITLEMENTS;
  if (hostId === viewerId) return ALL_ENTITLEMENTS;
  try {
    const [sub] = (await rows(supabaseAdmin.from('community_membership_subscriptions').select('*')
      .eq('member_id', viewerId).eq('host_id', hostId).in('status', ['active', 'past_due']))).filter((s) => hasAccessNow(s));
    if (!sub) return NO_ENTITLEMENTS;
    const [program] = await rows(supabaseAdmin.from('community_membership_programs').select('id').eq('host_id', hostId));
    const tiers = await rows(supabaseAdmin.from('community_membership_tiers').select('*').eq('program_id', program.id));
    return entitlementsOf(tiers, sub.tier_id);
  } catch (e) {
    console.error('[membership] entitlements read failed:', e.message);
    return NO_ENTITLEMENTS;
  }
}

module.exports = { entitlementsFor };
