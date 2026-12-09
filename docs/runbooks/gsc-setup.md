# Runbook — connect Google Search Console to the SEO scorer

**Why:** until this is done, every page loses ~5 SEO points (`search_performance`:
"No Search Console performance data yet") and 5–10 GEO points (`answer_coverage`
capped at 0.6, "judged on structure only"). The code path is ready: `gsc-sync`
(nightly cron on Render, `server/services/seo/gscSync.js`) fills `seo_gsc_urls` +
`seo_gsc_queries`; the admin SEO dashboard and `server/scripts/scorePageUrl.mjs`
(page-seo-gate) both read them. Only the credential is missing.

**Who:** the founder. The service-account key is a secret — Claude never creates,
sees or pastes it. ~15 minutes.

## 1. Create the service account (Google Cloud console)

1. <https://console.cloud.google.com/> → pick (or create) a project, e.g. `meeticulous-seo`.
2. **APIs & Services → Library** → search **Google Search Console API** → **Enable**.
3. **IAM & Admin → Service Accounts → Create service account**.
   Name `gsc-reader`. Skip the optional role/grant steps (no GCP roles needed).
4. Open the new account → **Keys → Add key → Create new key → JSON**. A `.json` file downloads.
   Note the account's email: `gsc-reader@<project-id>.iam.gserviceaccount.com`.

   If the org policy blocks key creation (`iam.disableServiceAccountKeyCreation`), allow it
   for this project under **IAM & Admin → Organization policies**, or use a personal project.

## 2. Give it read access to the property (Search Console)

1. <https://search.google.com/search-console> → property **meeticulous.com** (the *Domain* property,
   `sc-domain:meeticulous.com`).
2. **Settings → Users and permissions → Add user** → paste the service-account email →
   permission **Restricted** (read-only is enough; Full also works) → **Add**.

## 3. Put the key on Render

1. Base64 the key so Render can't mangle the newlines in `private_key`
   (raw JSON also works, base64 is safer):
   - PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\key.json")) | Set-Clipboard`
   - macOS/Linux: `base64 -w0 key.json` (macOS: `base64 -i key.json`)
2. Render → **meeticulous-api** → **Environment** → add:
   - `GSC_SA_KEY` = the base64 string
   - `GSC_PROPERTY` = `sc-domain:meeticulous.com` (exactly — not `meeticulous.com`, not `https://…`)
3. **Save, rebuild and deploy** (env changes need a redeploy).
4. Also add the same two lines to your local `server/.env` (for step 4). Then delete the
   downloaded `.json` file. Never commit it.

## 4. First sync (don't wait for the nightly run)

Pick one:

- **Admin dashboard:** `/admin/seo` → **Run crawl + sync** (crawls, then calls
  `POST /api/admin/seo/gsc/sync`; the sync runs on Render in the background).
- **Laptop** (Render free plan has no Shell):
  ```bash
  cd server
  node --env-file=.env scripts/gscSyncOnce.js --check   # creds + property access, writes nothing
  node --env-file=.env scripts/gscSyncOnce.js           # full sync — writes to the live DB
  ```
  `--check` prints the property, the service-account email and whether the API call worked.
  A "permission" error means step 2 wasn't done for that exact email/property.

After that, `gsc-sync` runs once a day on Render by itself (`GSC_SYNC_INTERVAL_MIN`, default 1440;
crons run on Render, and locally only with `CRONS_ENABLED=true`).

Note: GSC only reports pages that got impressions in the last 28 days, and a brand-new
property has ~2–3 days of lag. Zero rows on day one is not an error.

## 5. Verify

SQL (Supabase SQL editor):

```sql
select count(*) filter (where impressions > 0) as with_impressions,
       count(*)                                as total,
       max(last_synced)                        as last_synced
from seo_gsc_urls;

select count(*) as query_rows from seo_gsc_queries;
```

Expect `with_impressions > 0`. Then score a page:

```bash
cd server && node --env-file=.env scripts/scorePageUrl.mjs https://meeticulous.com/pricing
```

The `GSC` line shows impressions/clicks/position, and the fix list no longer mentions
"No Search Console performance data yet". Dashboard SEO/GEO scores read GSC data live; the
`gsc.*` coverage issues (soft 404, crawled-not-indexed…) appear after the next crawl.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `[gsc-sync] not configured … skipping` in Render logs | `GSC_SA_KEY` or `GSC_PROPERTY` not set, or no redeploy after setting them |
| `GSC_SA_KEY is not valid JSON (raw or base64)` | truncated paste; re-copy the base64 string |
| `User does not have sufficient permission for site` | SA email not added in step 2, or `GSC_PROPERTY` doesn't match the property (`sc-domain:` prefix) |
| `Google Search Console API has not been used in project …` | API not enabled in step 1.2 |
| Rows exist but a page still says "no data" | that URL had no impressions in 28 days (normal) |
