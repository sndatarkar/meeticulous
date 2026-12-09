// server/scripts/gscSyncOnce.js
// Run ONE Google Search Console sync now (same code as the nightly `gsc-sync` cron),
// from a laptop. Render's free plan has no Shell, and the nightly job only fires
// once a day, so this is how the first sync / a re-sync is done by hand.
//
//   cd server
//   node --env-file=.env scripts/gscSyncOnce.js --check   # creds + property access only, no DB write
//   node --env-file=.env scripts/gscSyncOnce.js           # full sync → seo_gsc_urls / seo_gsc_queries
//
// Needs GSC_SA_KEY + GSC_PROPERTY in server/.env (the same values as on Render).
// The full sync WRITES to whatever Supabase server/.env points at (prod). It never
// prints the key. See docs/runbooks/gsc-setup.md.
const gscClient = require('../services/seo/gscClient');

const isoDate = (d) => d.toISOString().slice(0, 10);

// Prove the credential can read the property: one tiny Search Analytics call.
// Returns { ok, property, serviceAccount, rows?, error? } — never throws.
async function check(client = gscClient) {
  const property = client.siteUrl() || null;
  let serviceAccount = null;
  try {
    let raw = (process.env.GSC_SA_KEY || '').trim();
    if (raw && raw[0] !== '{') raw = Buffer.from(raw, 'base64').toString('utf8');
    serviceAccount = raw ? JSON.parse(raw).client_email || null : null;
  } catch { /* reported below via getClient() === null */ }

  if (!client.isConfigured()) return { ok: false, property, serviceAccount, error: 'GSC_SA_KEY and/or GSC_PROPERTY not set' };
  const sc = client.getClient();
  if (!sc) return { ok: false, property, serviceAccount, error: 'GSC_SA_KEY is not valid JSON (raw or base64)' };
  if (!/^sc-domain:|^https?:\/\//.test(property)) {
    return { ok: false, property, serviceAccount, error: 'GSC_PROPERTY must be "sc-domain:meeticulous.com" (domain property) or a URL-prefix property like "https://meeticulous.com/"' };
  }
  try {
    const end = new Date();
    const start = new Date(end.getTime() - 28 * 24 * 60 * 60 * 1000);
    const res = await sc.searchanalytics.query({
      siteUrl: property,
      requestBody: { startDate: isoDate(start), endDate: isoDate(end), dimensions: ['page'], rowLimit: 5 },
    });
    return { ok: true, property, serviceAccount, rows: (res?.data?.rows || []).length };
  } catch (err) {
    const hint = /permission|403|not have/i.test(err.message || '')
      ? ' — add the service account email as a user on this property in Search Console'
      : '';
    return { ok: false, property, serviceAccount, error: `${err.message}${hint}` };
  }
}

async function main(argv = process.argv.slice(2)) {
  const c = await check();
  console.log(`[gsc] property=${c.property || '(unset)'} serviceAccount=${c.serviceAccount || '(unknown)'}`);
  if (!c.ok) { console.error(`[gsc] NOT READY: ${c.error}`); return 1; }
  console.log(`[gsc] access OK (${c.rows} sample page rows in the last 28 days)`);
  if (argv.includes('--check')) return 0;

  const summary = await require('../services/seo/gscSync').run();
  console.log('[gsc] sync result', JSON.stringify(summary));
  return summary && !summary.skipped ? 0 : 1;
}

if (require.main === module) {
  main().then((code) => process.exit(code)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { check, main };
