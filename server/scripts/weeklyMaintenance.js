// server/scripts/weeklyMaintenance.js
// Run the Saturday-night batch NOW from a laptop: badges → karma → /lists snapshots →
// sitemap cache. Same code as the `weekly-maintenance` job in server.js. Free: no
// GitHub Actions, no Render cron.
//
//   cd server
//   node --env-file=.env scripts/weeklyMaintenance.js           # only if this week's run is due
//   node --env-file=.env scripts/weeklyMaintenance.js --force   # run regardless
//
// WRITES to the DB in server/.env (prod). Safe to repeat.
const { run } = require('../services/weeklyMaintenance');

if (require.main === module) {
  run({ force: process.argv.includes('--force') })
    .then((r) => { console.log(JSON.stringify(r, null, 2)); process.exit(r.ok === false ? 1 : 0); })
    .catch((e) => { console.error('weekly maintenance failed:', e.message); process.exit(1); });
}
