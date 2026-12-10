// npm postinstall: stamp the deployed commit's date into server/.build-date
// (gitignored) for the sitemap's static <lastmod>. Render's build clones the repo,
// its runtime has no .git — see getDeployDate() in services/sitemapService.js.
// Never fails the install: no git → no stamp, and the sitemap falls back to the
// newest changelog release date.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

try {
  const d = execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 })
    .toString().trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) fs.writeFileSync(path.join(__dirname, '..', '.build-date'), `${d}\n`);
} catch { /* no git here — skip */ }
