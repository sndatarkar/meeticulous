# QR codes & short links: build plan

**Build day:** Wednesday 23 Dec 2026. **Branch:** `feat/qr-short-links` (worktree `../mt-wt-qr`).
**Source:** founder chat 2026-12-19, and the founder's PDF "Meeticulous – Dynamic QR Code &
Short-Link Automation System". This doc wins where the two differ (reasons inline).

## What we're building

Every host gets a short QR link (`<short-domain>/DR7K9P2`) that redirects to their Meeticulous page
and counts every scan. Admins can also make batches of **blank** codes, print them as stickers,
and assign each one to a host later. The printed code never changes; only where it points does.

```
sticker → phone scans <short-domain>/DR7K9P2 → Vercel middleware: look up code, count scan
        → 302 → meeticulous.com/<host>?ref=qr-DR7K9P2 → guest books as normal
```

## Decisions already made (founder, 2026-12-19)

| # | Decision |
|---|---|
| 1 | Two domains: `meeticulous.com` (main, Vercel) + a short domain. Testing on **mtcls.xyz** (Hostinger). The final domain is bought later. **Print nothing until the final domain is live:** the domain is baked into every printed QR. |
| 2 | Pre-printed codes: **admin assigns and reassigns only**. No host self-claim. |
| 3 | Batches: admin picks the count, downloads an **A4 sticker-sheet PDF** (+ SVG per code). |
| 4 | Short links in Community: **meeticulous.com links only** (outside links stay full so the "Leaving Meeticulous" safety check still works). Phase 3. |
| 5 | Build first, print later; the domain is one env var, so switching is config, not code. |

## Changes vs the founder's PDF (and why)

- **No Cloudflare / Nginx.** We don't run our own server: the main site is Vercel, the API is Render.
  Vercel Routing Middleware (`client/middleware.js`, already doing redirects) is the "Nginx" step,
  and Vercel provides HTTPS. Setup = 2 DNS records at Hostinger.
- **Not on the Render API.** Render free sleeps; a cold scan waits 30s+ and burns the 5 GB
  bandwidth cap (see memory: render-bandwidth-suspension). The edge calls Supabase directly.
- **Prefix rule.** Host codes get a profession prefix (`DR7K9P2`). **Blank pre-printed codes get
  `MT`**: a blank sticker has no profession, and a `DR` sticker can't go to a lawyer.
- **Character set.** The PDF bans L, but then uses `LW`/`SL` prefixes. The rule: the prefix can use any letter;
  the 5 random characters use `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0/O/1/I/L). 31^5 = 28.6M per prefix.
- **Prefixes in a table** (admin-editable), not hard-coded: two-letter codes collide
  (Doctor/Dentist, Coach/Consultant). Unknown profession → `MT`.
- **Codes are case-insensitive** on resolve (store uppercase; `upper()` the input).

## Answers to the PDF's §17 open questions

1. Prefix list: `qr_prefixes` table, `MT` fallback (seed below).
2. When: both. Auto at host signup + admin pre-printed batches.
3. Claiming: admin only.
4. Design: maroon `#960D32` modules on white, Meeticulous mark centred at ≤20% of the area,
   error correction **H** (30%), quiet zone ≥4 modules, minimum print size 2 cm.
   **Waiting on the founder's final QR design**: drop the files in `design-system/assets/qr/`.
5. Host dashboard: total scans, bookings from QR, status (active/inactive), download PNG/SVG.
6. Unknown code → `meeticulous.com/`. Inactive or unassigned → `meeticulous.com/qr/<code>`
   ("This QR isn't active yet" page).
7. Domain: env `QR_HOSTS` (comma list, e.g. `mtcls.xyz,www.mtcls.xyz`) + `QR_BASE_URL`.
8. Duplicates: PK on `code` + retry on collision. Unauthorised claim: no anon writes; assign is
   an admin API behind `requireAdmin`. Random, not sequential, so codes can't be guessed.

## Phase 1 — Core (~4–6 h)

### 1.1 Migration `v3.2xx_qr_codes.sql` (take the next free number on the day)
- `qr_prefixes(profession text PK, prefix char(2) UNIQUE CHECK ~ '^[A-Z]{2}$')`. Seed from live
  `select distinct profession from profiles where is_host` on the day, plus `MT`.
- `qr_codes`: `code text PK CHECK ~ '^[A-Z]{2}[2-9A-HJKMNP-Z]{5}$'`, `host_id uuid NULL → profiles`,
  `target_path text NULL CHECK ~ '^/([^/\\]|$)'` (a PATH only, so no open redirect), `active bool
  default true`, `source text` (counter/card/instagram…, Phase 3), `label`, `batch`, `created_at`,
  `updated_at`, `assigned_at`, `assigned_by`, `scan_count int default 0`, `last_scan_at`.
  Partial unique index: one *primary* code per host (`WHERE source IS NULL AND host_id IS NOT NULL`).
- `qr_scans(id bigserial, code → qr_codes ON DELETE CASCADE, scanned_at, country, city, device)`,
  index `(code, scanned_at desc)`.
- RLS on, `REVOKE ALL … FROM anon, authenticated` on tables and sequence.
- `qr_resolve(p_code, p_country, p_city, p_device) RETURNS text` — **SECURITY DEFINER,
  `SET search_path = public, pg_temp`**, `GRANT EXECUTE TO anon` only. Returns NULL (unknown),
  `''` (inactive/unassigned), or the path. Target = `target_path`, else `/<host username>`.
  (Guarded by `server/tests/unit/lockdownAnonRpcMigration.test.js`.)
- Apply on the live DB **only with founder OK**; record it in `docs/database-schema.md` → Migration
  Status Log. Keep the code-side fallback until it's applied.

### 1.2 Redirect (Vercel edge) — `client/middleware.js`
- First check in `route()`: if `Host` ∈ `QR_HOSTS`:
  - `/` → 302 `https://meeticulous.com/?ref=qr-home`
  - `/<code>` → `fetch(SUPABASE_URL/rest/v1/rpc/qr_resolve)` with the **anon** key (env
    `SUPABASE_URL` / `SUPABASE_ANON_KEY`; check they exist on the Vercel project), country/city
    from `x-vercel-ip-country` / `x-vercel-ip-city`, device from the UA (ios/android/desktop).
  - **302** (never 301: phones cache 301s and reassignment breaks), `Cache-Control: no-store`.
  - Append `ref=qr-<code>` to the target query.
  - Supabase down → fail open to `meeticulous.com/` (never an error page on a sticker).
- `config.matcher` already skips dotted paths and `/api/`; codes have neither.
- Add `qr` to `client/src/config/reservedSegments.js` **and** `server/config/reservedNamespaces.js`
  (the sync test pairs them). Checked live 2026-12-19: no username `qr`.
- Tests: extend the edge middleware tests (`client/src/__tests__/edgeMiddleware*.test.js`) to cover
  assigned, unassigned, unknown, Supabase error, non-QR host untouched.

### 1.3 Code generation — server
- `server/services/qrCodes.js`: `newCode(prefix)` with `crypto.randomInt` over the 31-char set,
  insert, retry up to 5× on PK clash. Unit test: format regex, no banned chars, retry path.
- Hook into host onboarding (where `profiles.is_host` becomes true / username is set). Non-fatal,
  like `seedAvailabilityTimezone`.
- Backfill script `server/scripts/backfillQrCodes.js` (`require.main`-guarded; run locally from
  `server/` with `.env`: Render free has no shell). Idempotent.

### 1.4 Host dashboard card
- Live dashboard is `/dashboard/*` with `dashboard_v2` ON. Edit the **V2** pages, not `/host-lab`.
- API `GET /api/vendor/qr` → `{ code, url, scan_count, bookings, active }`.
- Card: QR via `qrcode.react` (already a dependency) with `imageSettings` for the centred logo,
  `level="H"`, maroon fg. Download PNG (canvas) + SVG. Copy-link button.
- Loads `meeticulous-design` + `emil-design-eng` skills (new UI rule in CLAUDE.md).
- Behind a new feature flag `qr_codes` (ships OFF).

## Phase 2 — Pre-printed stickers (~3–5 h)

- Admin page `/admin/qr` (pattern: `AdminInviteLinks.jsx`; routes in `adminRoutes.js` next to
  `/invite-links`, `requireAdmin('qr.manage')`; add the permission to the admin roles).
- "Make N codes" (max 1000 per batch) → `MT` codes with a `batch` label.
- **Sticker PDF:** A4, 24 per page (3×8, 63.5×33.9 mm label stock is common in India; confirm the
  founder's sticker size first), each sticker = QR + `mtcls.xyz/MT4K9P2` text. Generate client-side;
  check whether jsPDF is installed or use the browser's print-to-PDF of an HTML sheet (no new dependency).
- List + search codes; assign a code → host (username search) or any meeticulous path; reassign;
  activate/deactivate; per-code scan count.
- Public page `/qr/:code` ("This QR isn't active yet": brand illustration, link to explore/home).
- Audit: who assigned what, when (`assigned_by`, `assigned_at`; reuse the admin audit log if it fits).

## Phase 3 — Insights (~5–8 h)

- **Conversions:** booking flow reads `ref=qr-<code>` (store it like the existing UTM/attribution
  capture) on the booking row → "250 scans · 45 bookings" per code. Find where attribution is stored
  today before adding a column.
- **Source links:** a host makes extra codes tagged counter/card/poster/instagram; the dashboard
  shows a row per source.
- **Visiting card:** printable card (name, profession, QR, short link) on the Meeticulous card design.
- **Community short links:** when a post is saved, `meeticulous.com/...` links get a short code;
  the visible text shows the short link, and the `href` keeps the full URL (keeps the SEO benefit, safety check intact).

## Founder's homework before Wednesday

- [ ] Final short domain (or confirm mtcls.xyz for testing only).
- [ ] QR design: colours, logo file for the centre (SVG), any frame or "Scan to book" text.
- [ ] Sticker size / label sheet you'll print on (brand + mm), and the first batch count.
- [ ] Prefix list sanity check (I'll generate it from live professions on the day).

## Wednesday setup steps (founder, ~10 min)

1. Vercel → project `meeticulous.com` → Settings → Domains → add `mtcls.xyz` and `www.mtcls.xyz`.
2. Hostinger DNS for mtcls.xyz: `A @ 76.76.21.21` and `CNAME www cname.vercel-dns.com`
   (use the exact values Vercel shows; they can differ). Remove Hostinger's default parking A record.
3. Wait for Vercel to show the domain as Valid (minutes to a few hours).

## Definition of done

- A real phone scans a printed test QR → lands on the right host page in under 1s → the scan count goes up.
- Reassigning a code in admin changes where the next scan lands, with no caching.
- An unknown code goes home; an inactive code goes to `/qr/<code>`.
- Server `npm test` + client vitest (`--maxWorkers=2`) green; `vite build` only (never a local
  prerender build: memory local-build-ip-ban).
- PR to `release/YYYY-MM`; the migration was applied only with the founder's OK; the flag `qr_codes` ships OFF.

## Risks

- Logo QRs can fail on old Android cameras → error correction H, logo ≤20%, test on 3 phones.
- `.xyz` domains get flagged more by spam filters and some scanners → fine for testing, use a
  `.co`/`.in` for print.
- Anyone with the anon key can call `qr_resolve` and inflate counts → acceptable for now; add an
  edge per-IP throttle if counts ever drive money.
