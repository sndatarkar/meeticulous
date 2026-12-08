/**
 * resolveKnowledgeGaps.js — close open knowledge_gaps the help docs now answer.
 * See services/bot/gapResolver.js. Writes knowledge_gaps.resolved on the DB in .env.
 *
 * Run:  node scripts/resolveKnowledgeGaps.js            (resolves)
 *       node scripts/resolveKnowledgeGaps.js --dry-run  (reports only, no writes)
 */
'use strict';
require('dotenv').config();
const { resolveCoveredGaps } = require('../services/bot/gapResolver');

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const out = await resolveCoveredGaps({ dryRun });
  if (out.skipped) { console.log('Skipped:', out.skipped, out.error || ''); return; }
  console.log(`${dryRun ? '[dry-run] ' : ''}checked ${out.checked} distinct questions`);
  for (const r of out.resolved) console.log(`  RESOLVED (${r.rows}) ${r.question}  <- ${r.sources.join(', ')}`);
  for (const q of out.stillOpen) console.log(`  open      ${q}`);
}

if (require.main === module) {
  main().then(() => process.exit(0)).catch((e) => { console.error('Gap resolve failed:', e.message); process.exit(1); });
}
