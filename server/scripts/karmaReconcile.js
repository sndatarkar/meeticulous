// server/scripts/karmaReconcile.js
// Bring the karma ledger up to date NOW, from a laptop — the same code as the
// weekly `karma-reconcile` job in server.js. Free: runs on your machine, uses no
// GitHub Actions minutes and no Render cron (Render's free plan has no Shell).
//
//   cd server
//   node --env-file=.env scripts/karmaReconcile.js --dry-run   # counts only, writes nothing
//   node --env-file=.env scripts/karmaReconcile.js             # writes to the DB in server/.env (prod)
//
// Safe to repeat: every karma row is keyed to its source, so a second run only
// adds what is new and reverses what was undone. Sends no notifications unless
// the `karma` flag is on.
const { run } = require('../services/karma/karmaReconcile');

if (require.main === module) {
  const dryRun = process.argv.includes('--dry-run');
  run({ dryRun })
    .then((r) => { console.log(JSON.stringify(r)); process.exit(0); })
    .catch((e) => { console.error('karma reconcile failed:', e.message); process.exit(1); });
}
