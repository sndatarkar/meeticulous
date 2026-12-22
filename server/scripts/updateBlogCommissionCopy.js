'use strict';
/**
 * updateBlogCommissionCopy.js — one-off rewrite of LIVE blog rows to match the
 * 2026-12-22 copy fix in client/src/data/blogPosts.js: Pro's 0% commission is on
 * appointments (6% on products, courses and memberships), and Starter's WhatsApp
 * reminders run for the first 14 days of bookings, not 60.
 *
 * Only live rows are listed (27 on 2026-12-23); the other posts edited in the file are not live.
 * Never re-seeds a post (live rows differ from the file). Each edit is an exact
 * find/replace on blogs.excerpt or blogs.body, matched by slug; a row where a find
 * is not found exactly once (and its replacement is not already there) is REFUSED.
 * Re-running after --apply is a no-op.
 *
 * Dry run (default): node scripts/updateBlogCommissionCopy.js
 * Write:             node scripts/updateBlogCommissionCopy.js --apply   (founder's OK)
 */
const { applyEdits } = require('./updateProCommissionContent');

const EDITS = [
  { slug: 'paid-appointment-booking-apps-india', edits: [
    ["Yes: every booking on Pro, the first 60 days of bookings on Starter",
     "Yes: every booking on Pro, the first 14 days of bookings on Starter"],
    ["for your first 60 days of bookings on Starter); TDS",
     "for your first 14 days of bookings on Starter); TDS"],
    ["and for your first 60 days of bookings on Starter.",
     "and for your first 14 days of bookings on Starter."],
    ["Paid by UPI before the session, no platform commission on Pro, payout after the session",
     "Paid by UPI before the session, no platform commission on Pro appointments, payout after the session"],
    ["0% platform commission on Pro; WhatsApp",
     "0% platform commission on Pro appointments; WhatsApp"],
  ] },
  // Website facts, 2026-12-23: Meeticulous never invoices the host's own service.
  { slug: 'how-to-become-freelance-personal-trainer', edits: [
    ["Sends the invoice automatically. In India that means a proper GST invoice, not a screenshot.",
     "Records every payment against its booking, so your own GST invoice is quick to raise."],
    ["UPI and Razorpay for money in, auto GST invoices, Google Calendar",
     "UPI and Razorpay for money in, Google Calendar"],
  ] },
];

async function main() {
  require('dotenv').config({ path: process.env.DOTENV_PATH || '.env' });
  const apply = process.argv.includes('--apply');
  const { supabaseAdmin } = require('../config/supabase');
  let changes = 0, refused = 0, done = 0;
  for (const { slug, edits } of EDITS) {
    const { data, error } = await supabaseAdmin.from('blogs').select('id, excerpt, body').eq('slug', slug).maybeSingle();
    if (error || !data) { console.log(`REFUSE ${slug}: row not found ${error ? error.message : ''}`); refused++; continue; }
    const cols = { excerpt: data.excerpt || '', body: JSON.stringify(data.body) };
    const update = {};
    let bad = null;
    for (const edit of edits) {
      const col = ['excerpt', 'body'].find((c) => cols[c].includes(edit[0]) || cols[c].includes(edit[1]));
      if (!col) { bad = `not found: ${edit[0]}`; break; }
      const r = applyEdits(cols[col], [edit]);
      if (r.status === 'refuse') { bad = r.reason; break; }
      if (r.status === 'change') { cols[col] = r.text; update[col] = col === 'body' ? JSON.parse(r.text) : r.text; console.log(`  ${slug}.${col}: ${edit[1]}`); }
    }
    if (bad) { console.log(`REFUSE ${slug}: ${bad}`); refused++; continue; }
    if (!Object.keys(update).length) { console.log(`SKIP   ${slug}: already applied`); done++; continue; }
    console.log(`CHANGE ${slug}`);
    changes++;
    if (apply) {
      const { error: upErr } = await supabaseAdmin.from('blogs').update(update).eq('id', data.id);
      if (upErr) { console.log(`  ! update failed: ${upErr.message}`); process.exitCode = 1; } else console.log('  written');
    }
  }
  console.log(`\n${apply ? 'APPLIED' : 'DRY RUN'}: ${changes} to change, ${done} already applied, ${refused} refused`);
  if (refused) process.exitCode = 1;
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

module.exports = { EDITS };
