'use strict';
// Move photos of existing members-only posts out of the public bucket. Needs v3.272.
//   node scripts/moveGatedMedia.js           what would move (changes nothing)
//   node scripts/moveGatedMedia.js --apply   move them
// Safe to re-run: moved photos are stored as private:... and are skipped.
require('dotenv').config();
const { supabaseAdmin } = require('../config/supabase');
const { copyToPrivate, removePublic, isPrivate } = require('../services/community/privateMedia');

async function main({ apply = process.argv.includes('--apply'), log = console.log } = {}) {
  const out = { moved: 0, failed: 0, found: 0 };
  const { data: posts, error } = await supabaseAdmin.from('community_posts').select('id, slug, author_id').neq('audience', 'public');
  if (error) throw error;
  for (const post of posts || []) {
    const { data: media, error: e } = await supabaseAdmin.from('community_media').select('id, url').eq('post_id', post.id);
    if (e) throw e;
    for (const m of (media || []).filter((x) => !isPrivate(x.url))) {
      out.found += 1;
      log(`${apply ? 'moving' : 'would move'}: ${post.slug}`);
      if (!apply) continue;
      try {
        const [row] = await copyToPrivate([m], post.author_id);
        const { error: upErr } = await supabaseAdmin.from('community_media').update({ url: row.url }).eq('id', m.id);
        if (upErr) throw upErr; // the public copy stays, so the post still shows its photo
        await removePublic([m]);
        out.moved += 1;
      } catch (err) { out.failed += 1; log(`  failed: ${err.message}`); }
    }
  }
  log(`${out.found} public photo(s) on members-only posts, ${out.moved} moved, ${out.failed} failed.${apply ? '' : ' Dry run: nothing changed.'}`);
  return out;
}

if (require.main === module) main().then((r) => process.exit(r.failed ? 1 : 0), (e) => { console.error(e.message); process.exit(1); });
module.exports = { main };
