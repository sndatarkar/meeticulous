'use strict';
// One-off (audit B11, with v3.239): move support screenshots uploaded before P1b out
// of the PUBLIC `images` bucket into the private `support` bucket, rewrite each
// message to support://<key>, then delete the public copy.
//
//   node scripts/moveSupportAttachments.js            # dry run: lists what would move
//   node scripts/moveSupportAttachments.js --apply    # does it
//
// Run from server/ with .env (Render free plan has no shell). Requires v3.239 applied
// (the bucket must exist). Idempotent: rows already on support:// are not selected.

// Public URL → the key inside `images` and the key it gets in `support`, or null.
// .../storage/v1/object/public/images/support/<thread>/<file> → support/<thread>/<file>, <thread>/<file>
function parsePublicSupportUrl(url) {
  const m = /\/storage\/v1\/object\/public\/images\/(support\/([0-9a-f-]{36})\/([\w.-]+))$/i.exec(String(url || ''));
  if (!m || m[3].includes('..')) return null;
  return { publicKey: m[1], privateKey: `${m[2]}/${m[3]}`, threadId: m[2] };
}

async function run({ apply }) {
  const { supabaseAdmin } = require('../config/supabase');
  const { data: rows, error } = await supabaseAdmin
    .from('support_messages').select('id, thread_id, attachment_url')
    .like('attachment_url', '%/object/public/images/support/%');
  if (error) throw error;
  console.log(`${rows.length} public support attachment(s)${apply ? '' : ' (dry run)'}`);
  let moved = 0;
  for (const r of rows) {
    const p = parsePublicSupportUrl(r.attachment_url);
    if (!p || p.threadId !== r.thread_id) { console.warn('skip (unexpected url)', r.id, r.attachment_url); continue; }
    console.log(`${r.id}: images/${p.publicKey} -> support/${p.privateKey}`);
    if (!apply) continue;
    const { data: blob, error: de } = await supabaseAdmin.storage.from('images').download(p.publicKey);
    if (de) { console.error('download failed', r.id, de.message); continue; }
    const buf = Buffer.from(await blob.arrayBuffer());
    const { error: ue } = await supabaseAdmin.storage.from('support')
      .upload(p.privateKey, buf, { contentType: blob.type || 'image/png', upsert: true });
    if (ue) { console.error('upload failed', r.id, ue.message); continue; }
    const { error: we } = await supabaseAdmin.from('support_messages')
      .update({ attachment_url: `support://${p.privateKey}` }).eq('id', r.id);
    if (we) { console.error('row rewrite failed (public copy kept)', r.id, we.message); continue; }
    const { error: rm } = await supabaseAdmin.storage.from('images').remove([p.publicKey]);
    if (rm) console.error('public copy NOT deleted — remove by hand', p.publicKey, rm.message);
    moved += 1;
  }
  if (apply) console.log(`moved ${moved}/${rows.length}`);
}

if (require.main === module) {
  require('dotenv').config();
  run({ apply: process.argv.includes('--apply') }).then(() => process.exit(0))
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { parsePublicSupportUrl, run };
