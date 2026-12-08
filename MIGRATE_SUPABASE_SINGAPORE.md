# Migrate prod Supabase: London (eu-west-2) → Singapore (ap-southeast-1)

**Why:** API (Render, Singapore) and users (India) are in Asia; the DB is in London.
Every query pays a ~160–200 ms Singapore↔London round-trip. Co-locating the DB in
Singapore cuts API↔DB RTT to ~1–5 ms — faster live reads/writes **and** it was the
cause of the slow prerender (`/services/*`, `/courses/*` endpoints timing out at 22–27 s
under build concurrency).

**Source project:** `spquowzrefozmrzoszkf` (Meeticulous Dot Com, eu-west-2)
**Target:** new project in `ap-southeast-1` (Singapore), same org `ruoczznftdubvktmdoug`.

Supabase has **no in-place region change** — the path is: new project in the target
region, migrate everything, cut over. Data is small (104 MB), so the work is minutes;
the risk is in *completeness* and *cutover*, not volume.

---

## Inventory snapshot (source, captured this session)

| Item | Value | Notes |
|---|---|---|
| DB size | 104 MB | pg_dump/restore is minutes |
| Public tables | 156 | **Use pg_dump, not a hand `new_project.sql`** |
| DB functions | 375 | captured by pg_dump |
| RLS policies | 28 | captured by pg_dump |
| Extensions | plpgsql, pg_stat_statements, uuid-ossp, pgcrypto, supabase_vault, pg_cron, btree_gist, pg_trgm, vector | enable in new project **before** restore |
| pg_cron jobs | 1 — `recompute-service-scores-weekly` `0 18 * * 5` → `select public.recompute_all_service_scores()` | lives in `cron` schema, recreate by hand |
| Vault secrets | 0 | nothing to migrate |
| auth.users | 21 | use `export_auth_users.sql` (preserves ids + hashes) |
| Storage | 5 buckets / 35 objects | `images` public; `customer-files`, `gst-exports`, `kyc`, `products` private (**PII — handle carefully**) |

**Env to cut over**
- Render (API): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `DATABASE_URL` (pooler)
- Vercel (client): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

---

## Approach decision

- **Chosen: full move, pg_dump/restore.** 156 tables + 375 functions rule out the
  hand-maintained `new_project.sql` kit. Reuse only the kit's `export_auth_users.sql`
  pattern for auth (proven, keeps ids + password hashes).
- **Not the REST copy kit** (`copy-supabase.mjs`) — it covers a table subset and skips
  storage; a whole-DB move wants pg_dump.
- **Alternative if a full move feels too heavy now: a Singapore read replica.** The slow
  endpoints are read-only; a replica co-locates reads with the API with no downtime, no
  session loss, no data migration. Downside: writes (bookings/payments) still cross to the
  London primary (~160 ms), and the app must route reads to the replica endpoint. Full
  move is the better end-state because it fixes writes and user latency too; replica is
  the lower-risk partial. (This runbook covers the full move.)

---

## Pre-flight (do before the window — no downtime)

1. **Confirm no edge functions** in the source project (repo has no `supabase/functions`
   dir; verify in Dashboard → Edge Functions). If any exist, note them to redeploy.
2. **Confirm Razorpay webhooks** point at the Render API (`meeticulous-api.onrender.com`),
   **not** at the Supabase URL. The API host doesn't change, so webhooks are unaffected —
   just verify. If anything calls the Supabase URL directly (DB webhooks, external
   integrations), list it for cutover.
3. **Realtime / direct client use:** the browser uses `VITE_SUPABASE_URL` for auth (and
   storage/realtime if used). Confirm what the client hits directly so you know what the
   `VITE_SUPABASE_URL` flip affects.
4. **Create the new project** in `ap-southeast-1`, same plan tier as source. Record its
   URL, anon key, service/`sb_secret_` key, JWT secret, and DB connection strings
   (direct 5432 + pooler 6543).
5. **Decide JWT secret:** simplest is to let the new project have its own secret and have
   everyone re-login (21 users). To keep sessions alive, set the new project's JWT secret
   to the old one (Dashboard → Settings → API, legacy JWT). Either way, `SUPABASE_JWT_SECRET`
   on Render must match whatever the new project uses.
6. **Dry run** the whole dump→restore into the new (empty) project a day earlier to shake
   out extension/order issues, then reset the new project's DB before the real cutover.

```bash
# connection strings (fill in)
OLD_DB_URL="postgresql://postgres:[OLD_PW]@db.spquowzrefozmrzoszkf.supabase.co:5432/postgres"
NEW_DB_URL="postgresql://postgres:[NEW_PW]@db.[NEW_REF].supabase.co:5432/postgres"
```

---

## Cutover (maintenance window — expect ~15–30 min)

Low traffic window. To avoid losing writes made during the dump, **freeze writes** first.

### 1. Freeze writes
Put the API in maintenance / read-only (or stop the Render service). This is the start of
downtime. Keeps the source DB consistent for the final dump.

### 2. Enable extensions in the new project
In the new project SQL editor (Supabase provisions `plpgsql`, `pg_stat_statements`,
`supabase_vault` by default; add the rest):
```sql
create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;
create extension if not exists pg_cron;
create extension if not exists btree_gist;
create extension if not exists pg_trgm;
create extension if not exists vector;
```

### 3. Dump + restore schema and data (public schema)
```bash
# schema
supabase db dump --db-url "$OLD_DB_URL" -f schema.sql
# data (COPY format, faster)
supabase db dump --db-url "$OLD_DB_URL" --data-only --use-copy -f data.sql

psql "$NEW_DB_URL" -f schema.sql
psql "$NEW_DB_URL" -f data.sql
```
If `supabase db dump` isn't handy, raw pg_dump works too:
`pg_dump "$OLD_DB_URL" --schema=public --no-owner --no-privileges -Fc -f db.dump`
then `pg_restore --no-owner --no-privileges -d "$NEW_DB_URL" db.dump`.

### 4. Auth users
Run `supabase/export_auth_users.sql` (from the portfolio kit — reusable as-is) in the
**source** SQL editor; paste its single output cell into the **new** project's SQL editor.
Preserves user ids (so all FKs line up) and password hashes.

### 5. Storage
Recreate the 5 buckets in the new project with the **same ids and public flags**
(`images` public; `customer-files`, `gst-exports`, `kyc`, `products` private), then copy
the 35 objects. Only 35 objects — the Storage API or `supabase storage cp --recursive`
is enough. **Keep private buckets private end-to-end** (KYC/customer-files/gst-exports
are PII — don't stage them anywhere public).

### 6. pg_cron job
Recreate the one job in the new project:
```sql
select cron.schedule('recompute-service-scores-weekly', '0 18 * * 5',
                     'select public.recompute_all_service_scores()');
```

### 7. Sanity on the new DB (before cutover)
```sql
-- counts match source
select 'tables', count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'
union all select 'functions', count(*) from information_schema.routines where routine_schema='public'
union all select 'policies', count(*) from pg_policies where schemaname='public'
union all select 'auth_users', count(*) from auth.users
union all select 'storage_objects', count(*) from storage.objects;
-- sequences advanced past max(id) on the big tables (bookings, etc.) — spot check a few
```

### 8. Cut over env + redeploy
- **Render:** set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`,
  `SUPABASE_JWT_SECRET`, `DATABASE_URL` to the new project; redeploy.
- **Vercel:** set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; redeploy (this also
  re-bakes the prerender — now fast, since API↔DB is local).
- Unfreeze / bring the API back up. **End of downtime.**

### 9. Smoke test (prod, new DB)
- Sign in as an existing user (confirms auth export + JWT secret).
- Load a host profile, a `/services/*` page, a `/courses/*` page (confirms reads).
- Make a test booking end-to-end + a Razorpay test payment (confirms writes + webhook).
- Open a KYC/customer file (confirms private storage + signed URLs).
- Watch Render logs + Supabase logs for errors.

---

## Rollback

Until step 8, nothing in prod has changed — abort by unfreezing the old API, zero impact.
After cutover, rollback = flip the Render/Vercel env back to `spquowzrefozmrzoszkf` and
redeploy. **Caveat:** any writes made against the new project after cutover won't be in the
old one. Keep the window short and watch the smoke tests; only delete/pause the old project
after a day or two of clean running.

---

## Post-migration

- Pause (don't delete) the old London project for a few days as a safety net.
- Re-check the prerender build time — the `/services/*` and `/courses/*` deferrals should
  be gone; `[prerender] Done` should show much lower p50/p90.
- Optional follow-up (independent of region): parallelize the two sequential reads in
  `getProfession` (`service_categories` + host-list) with `Promise.all` — shaves a round-trip.
- With the DB local, you could likely drop the API back to free tier, but Starter also
  buys no-spin-down; keep Starter unless cost matters.

---

## Open items to confirm before running
- [ ] Source project plan tier (and whether the new project needs the same add-ons)
- [ ] Edge functions: truly none? (Dashboard check)
- [ ] Anything external pointing at the Supabase URL directly (DB webhooks, 3rd parties)
- [ ] JWT secret decision: re-login everyone vs copy old secret
- [ ] Exact maintenance window (lowest-traffic hour, IST)
