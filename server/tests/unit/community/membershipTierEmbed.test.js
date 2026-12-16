'use strict';
// community_membership_subscriptions has TWO foreign keys to community_membership_tiers:
// tier_id, and seat_tier_id (v3.255). A bare embed is ambiguous, so PostgREST rejects the
// whole read (PGRST201). On 2026-12-16 that left every paying member unrecognised on live.
// Mocked Supabase cannot catch it, so this checks the source: name the key.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../../..');
const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile() && e.name.endsWith('.js'))
  .map((e) => path.join(e.parentPath || e.path, e.name));

test('every subscription → tier read names the tier_id foreign key', () => {
  const reads = [];
  for (const f of [...files('controllers'), ...files('services')]) {
    const src = fs.readFileSync(f, 'utf8');
    // .from('community_membership_subscriptions') … .select('… community_membership_tiers…(')
    const re = /community_membership_subscriptions'\)\s*\.select\(\s*(['"`])((?:(?!\1)[\s\S])*community_membership_tiers[^(]*)\(/g;
    for (const m of src.matchAll(re)) reads.push(`${path.relative(ROOT, f)}: ${m[2].slice(m[2].indexOf('community_membership_tiers'))}`);
  }
  expect(reads).not.toHaveLength(0);
  expect(reads.filter((r) => !r.endsWith('community_membership_tiers!community_membership_subscriptions_tier_id_fkey'))).toEqual([]);
});
