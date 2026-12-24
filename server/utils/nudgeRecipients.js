const { supabaseAdmin } = require('../config/supabase');
const { isCompedSlug } = require('../services/planService');

/**
 * Who the lifecycle jobs (dormancy, empathy, festival, human moments) may write to.
 * Our own team accounts are the ones on the internal Supreme plan. `is_internal` is
 * NOT a profiles column (it lives on the host_activation view): selecting it fails.
 */
const RECIPIENT_COLS = 'id, name, email, phone, plan, is_banned';
const canNudge = (p) => !!p && !!p.email && !p.is_banned && !isCompedSlug(p.plan);

/** The profile if we may write to them, else null. A failed read is logged, never silent. */
async function nudgeRecipient(id) {
  const { data, error } = await supabaseAdmin.from('profiles').select(RECIPIENT_COLS).eq('id', id).maybeSingle();
  if (error) console.error('Nudge recipient read failed:', error.message);
  return canNudge(data) ? data : null;
}

module.exports = { RECIPIENT_COLS, canNudge, nudgeRecipient };
