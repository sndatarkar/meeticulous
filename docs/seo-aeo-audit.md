# Meeticulous — Technical SEO + AEO/GEO Audit

> ## Full live audit — 2026-12-09 (post release/2026-12 → main, merge `d6694469`)
>
> **Supersedes the 2026-11-14 delta below.** First audit run with live egress: every claim below is a
> prod observation (fetched as Googlebot) or a `file:line`. Read-only: nothing was fixed.

### 0. Method

- **Pages:** every URL in the 6 live child sitemaps (`sitemap-pages` 156, `-hosts-1` 32, `-services-1` 21,
  `-professions` 1, `-blog` 23, `-community` 197). All were scored except community, where 12 of 197 were
  sampled, plus 3 Q&A threads. On top of that, 25 public `App.jsx` routes that are **not** in the sitemap.
  **270 URLs total.**
- **Fetch:** `curl`/`fetch` with the Googlebot UA, redirects not followed. The "unbaked shell" test was
  a 5,783-byte response titled *"Meeticulous — the calm way to sell your time"*.
- **Scorer:** the live v2 scorer (`server/scripts/scorePageUrl.mjs` → `scorePage`). Gate = **SEO ≥ 90
  and GEO ≥ 90**. Batch harness: `scorePageUrl.mjs`'s `scoreUrl()` run over the list. Community was
  re-scored with `SEO_CRAWLER_UA=Googlebot`, because the default browser UA gets the SPA shell there
  (`client/middleware.js:150-160` only server-renders community for crawlers).
- **Host and service pages were scored from live HTML** (`--type static`). See T-1: the `host`/`service`
  modes under-read GEO by 13–16 points.
- **DB:** read-only aggregates on `spquowzrefozmrzoszkf` via the Management API. No PII was pulled.

| Platform scale (live DB, 2026-12-09) | |
|---|---|
| Hosts (role=host) / verified | 7 / 5. All 5 indexable hosts are team accounts (`sndatarkar`, `aastha-nikhare`, `mohinidaf5-p6zi`, `tithi`, `team`) |
| Services | 22 (14 of the 21 sitemapped ones are `demo-*` or team demo/setup calls) |
| Bookings | 68 completed, 12 cancelled |
| Reviews | 18 (avg 4.56), all 18 tied to a booking. Rating schema on host/service pages matches DB ✅ |
| Blog posts | 23 published (22 seeded 2026-12-09 with back-dated `published_at`) |
| Community threads | 177 indexable threads, 167 of them the QA seed. **10 `demo-*` threads also indexable** |
| GSC rows with impressions (`seo_gsc_urls`) | **0**. Search Console has never been synced into the scorer (see T-2) |

### 1. Scorecard summary — where we lag

**25 of 245 sitemapped URLs pass the 90/90 gate. 126 clear SEO ≥ 90 but only 38 clear GEO ≥ 90.**
**GEO is the lagging axis almost everywhere.** About 11 points of every page's gap is measurement (T-2),
not content.

| Page type | URLs | Pass | Avg SEO | Avg GEO | Main thing holding it back |
|---|---|---|---|---|---|
| Marketing core (/, /pricing, /about, tools…) | 21 | 0 | 85 | 72 | No byline/date/citations; `/support` "Coming soon"; `/become-a-host` 111 words |
| /features/* | 10 | 0 | **94** | 84 | No named author + no visible updated date (−7 GEO) |
| /compare/* | 8 | 0 | **94** | 83 | Same; comparisons with no "as of" date or sources |
| /for/* | 36 | 0 | 90 | 83 | Same, plus 33/36 have titles > 65 / descriptions 200–306 chars |
| /glossary/* | 30 | 0 | 92 | 84 | No author, no date (DefinedTerm is fine) |
| /changelog | 12 | 0 | 86 | **65** | No date in markup, no sections, no entity |
| Legal | 6 | 0 | 91 | 71 | No schema (acceptable, low priority) |
| Help centre | 28 | 3 | 91 | 85 | No visible "updated" date on Article pages |
| Blog (17 live posts) | 23 | 14 | 93* | 92* | **6 of 23 sitemapped posts 301 to /blog** (P0-1) |
| Host profiles | 5 | 0 | 86 | **92** | Thin (~300 words); broken "is an I Started This" template (P0-4) |
| Service pages | 21 | 1 | 88 | 89 | Templated, duplicated descriptions; demo services |
| Products / courses / membership | 28 | 7 | 89 | 88 | Close. Courses pass; product pages short on evidence |
| Community (sample) | 12 | 0 | 66 | **59** | Thin space pages, release notes still indexed, demo threads |
| Not in sitemap (App.jsx routes) | 25 | 0 | 65 | 45 | 19 of 25 are unbaked SPA shells |

\* live posts only. The 6 redirecting posts score 79/73 as redirects.

Full per-page table: **§7**.

### 2. Tooling findings — read these before trusting any score

**T-1 · `scorePageUrl.mjs --type host|service` under-scores GEO by 13–16 points (measurement bug).**
- **Evidence:** the same URL scores very differently in meta-only mode vs a live fetch.
  `/aastha-nikhare` gets 94/77 in host mode and 87/93 from live HTML. `/sndatarkar/seo-consultation` gets
  89/72 in service mode and 92/90 live. The meta-only path (`server/services/seo/seoCrawler.js:47-84`,
  `crawlPrerendered`) reports *"no Organization/Person/Service schema, no sameAs"*. The live HTML carries
  a full `@graph` with ProfilePage, Person, Service, FAQPage, BreadcrumbList and Org `sameAs`.
- **Fix:** make the entity signals walk `@graph` in the meta-only path, or have `page-seo-gate` always
  score host/service pages with `--type static` against prod.
- **Impact:** H, because the admin SEO dashboard shows every host/service page ~15 GEO points worse than
  it is. **Effort:** S.

**T-2 · No Search Console data in the scorer, so every page loses ~5 SEO and 5–10 GEO points.**
- **Evidence:** `seo_gsc_urls` has 0 rows with impressions. On every scored page `search_performance`
  shows "No Search Console performance data yet" (−5/−6 SEO). `answer_coverage` is capped at 0.6,
  "judged on structure only" (−6 GEO on content pages, −10 on community). See
  `server/services/seo/scoring/geoScore.js:46-54`.
- **Fix:** wire and run the GSC sync. **NEEDS YOU:** grant the service account access to the
  `sc-domain:meeticulous.com` property.
- **Impact:** H on measurement; it changes nothing for Google itself. **Effort:** S–M.

### 3. Findings by page type (Gap → Evidence → Fix → Impact / Effort)

#### Site-wide / technical

**S-1 · Six of the 23 new blog posts are unreachable. P0.**
- **Evidence:** `client/vercel.json:179,239,279,364,379,409` hold legacy 301s → `/blog`. They came from
  the Nov-4 cleanup of 123 removed posts (commit `0d22608a`). The new posts reused those slugs:
  `how-to-become-freelance-personal-trainer`, `how-to-start-online-yoga-classes`,
  `how-to-sell-digital-products-online`, `seo-marketing-for-law-firms`, `digital-marketing-for-architects`
  and `content-marketing-for-financial-advisors`. Live, they return `301 → /blog` and are still listed in
  `sitemap-blog.xml`. That is 26% of the new blog content invisible, and a sitemap that lists redirects.
- **Fix:** delete those 6 redirect entries. Add a CI check that no `vercel.json` redirect `source`
  matches a published blog slug (the `blogs` table or the seed files).
- **Impact:** H. **Effort:** S.

**S-2 · GSC read `sitemap-blog.xml` on 1 Dec, when it held 1 post. P0 (founder action).**
- **Evidence:** GSC screenshot shows "Discovered pages: 1, last read 01/12/2026". The live
  `sitemap-blog.xml` has 23 `<loc>` (2026-12-09). The 22 posts were inserted 2026-12-09 with back-dated
  `published_at` (17 Nov – 8 Dec).
- **Fix:** resubmit `sitemap-blog.xml` in GSC **after S-1 ships**, so Google doesn't re-learn the
  6 redirects. Request indexing for the top 5 posts.
- **Impact:** H. **Effort:** S.

**S-3 · `/support` is an indexed "Coming soon" page and is in the sitemap. P0.**
- **Evidence:** `client/src/pages/Support.jsx:23` renders `<h1>Coming soon</h1>`.
  `server/services/sitemapService.js:106` lists it, `client/scripts/prerender.mjs:175` bakes it, and
  live it is 200 + `index,follow`. Scores 60/56.
- **Fix:** 301 `/support` → `/help` in `vercel.json`, and drop it from STATIC_ROUTES and prerender.
- **Impact:** M (a soft-404 signal on a trust page). **Effort:** S.

**S-4 · Moments drift: the sitemap lists a moment that no longer exists, and is missing the one that does. P0.**
- **Evidence:** `server/services/sitemapService.js:82` has `MOMENT_SLUGS = ['fifa-2026-winners-spain']`.
  But `client/src/data/moments.js:29` has only `diwali-2026` (the FIFA moment was replaced by Diwali in
  commit `85847ef2`, 13 Nov). Live, `/moments/fifa-2026-winners-spain` returns 200 with the unbaked shell,
  a soft 404. `/moments/diwali-2026` is baked (151 KB) but not in the sitemap. This is the
  hand-mirrored-list drift the skill warns about.
- **Fix:** set `MOMENT_SLUGS` to `['diwali-2026']` and 301 the FIFA URL → `/moments`. Better: one shared
  JSON both sides import, or a unit test that diffs the two lists (like the `/for` one).
- **Impact:** M. **Effort:** S.

**S-5 · www → apex is a 307 (temporary) live, not the 308 in `vercel.json`. P1.**
- **Evidence:** `curl -I https://www.meeticulous.com/` returns `307 → https://meeticulous.com/`.
  `client/vercel.json:7-17` declares 308. The Vercel **domain-level** redirect fires first.
- **Fix:** in Vercel → Domains → `www.meeticulous.com`, set the redirect to apex with **308**.
  **NEEDS YOU:** dashboard setting.
- **Impact:** M (link equity from www backlinks). **Effort:** S.

**S-6 · AI crawlers get a thinner page than Googlebot on host and service URLs. P2.**
- **Evidence:** `client/middleware.js:65` lists GPTBot, ClaudeBot and PerplexityBot in `BOT_UA_RE`, and
  `:214` sends them the server meta-shell. Live, GPTBot/ClaudeBot/PerplexityBot get a 7.2 KB
  `X-Prerender` shell for `/sndatarkar`. Googlebot, bingbot and OAI-SearchBot get the 146 KB baked page
  with reviews and about text. The baked pages postdate this middleware rule.
- **Fix:** for AI bots, serve the baked HTML when the route is prerendered, and fall back to the shell
  only for hosts not baked yet.
- **Impact:** M for GEO. **Effort:** S–M.

**S-7 · Unbaked or unsitemapped public routes. P1.**
- **Evidence:** 19 of the 25 non-sitemap routes return the 5.8 KB shell with the generic title, for example
  `/agents`, `/agent-tithi`, `/reviews`, `/loyalty`, `/presentation`, `/get-in-touch`, `/features`, `/for`,
  `/community/team`, `/community/tithi` and `/sndatarkar/badges`. `/how-it-works` is baked
  (`prerender.mjs:153`) and indexable with 503 words and FAQPage, but is **not in the sitemap and has no
  H1**. `/inaugurators` (177 words) and `/opening` (49 words) are indexable and thin.
- **Fix, per route (NEEDS YOU for the keep/kill call):**
  - `/agents` (the territory page, PR #473) and `/how-it-works`: bake, sitemap, add an H1.
  - `/features` and `/for` hubs don't exist. Either build hubs, since breadcrumbs and URL-hacking users hit
    them, or 301 to `/solutions` and `/appointment-booking-software`.
  - Promo and one-off pages (`/opening`, `/inaugurators`, `/presentation`, `/loyalty`): `noindex`.
- **Impact:** M. **Effort:** S per route.

**S-8 · `llms.txt` is good, but `llms-full.txt` is a soft 404, and llms.txt lists no blog posts. P2.**
- **Evidence:** `/llms.txt` is 200 `text/plain`, 9.3 KB, with a solid structure, key facts and community
  Q&A links. `/llms-full.txt` is 200 `text/html`: the SPA shell. llms.txt links `/blog` only, no posts,
  help docs or glossary terms.
- **Fix:** either publish a real `llms-full.txt` (pricing, plans, policies, top help docs as markdown) or
  let it 404. Add the 17 live posts and the top 10 help docs to llms.txt.
- **Impact:** M for GEO. **Effort:** S.

**S-9 · robots.txt is correct, but its AI group is incomplete. P2.**
- **Evidence:** the `GPTBot … Google-Extended` group repeats the private Disallows correctly. Newer agents
  (`Claude-SearchBot`, `Claude-User`, `Perplexity-User`, `Applebot-Extended`, `meta-externalagent`) fall
  through to `*`, which has the same rules, so **nothing is blocked**. No Cloudflare 403s were seen for any
  AI UA on 2026-12-09.
- **Fix:** add them to the stacked group, for explicitness only.
- **Impact:** L. **Effort:** S.

**S-10 · `sitemap-pages.xml` has no `<lastmod>` on any of its 156 URLs. P2.**
- **Evidence:** live, 0 lastmod, while the blog, hosts and services sitemaps do have them.
- **Fix:** emit `lastmod` from the build date, or per-page `dateModified`, in `sitemapService.js`.
- **Impact:** L–M. **Effort:** S.

#### Marketing pages

**M-1 · The systemic GEO gap is no named author and no visible updated date on any marketing page. P1, the biggest lever.**
- **Evidence:** scorer breakdown for `/compare/calendly-alternative` (95/84) and `/for/lawyers` (89/86):
  - entity_clarity −4 "no named author/provider"
  - freshness −3 "No visible published or updated date"
  - answer_coverage −6 (T-2)

  The same two misses repeat across all 10 `/features`, 8 `/compare`, 36 `/for` and 30 `/glossary` pages.
- **Fix:** one shared byline strip, *"Reviewed by Shubham Datarkar, Founder · Updated 9 Dec 2026"*, on
  those templates. Add a `Person` node with LinkedIn `sameAs`, plus `author`/`reviewedBy` and
  `dateModified` on the WebPage node. That is real E-E-A-T, not score-gaming: comparison and pricing
  claims go stale, and a dated, accountable byline is exactly what AI answers look for. The arithmetic says
  this alone adds about +7 GEO, which takes most of those 84 pages to ≥ 90 (glossary pages at 80 reach ~87). Compare and features already clear SEO.
- **Impact:** H. **Effort:** S–M (one component plus `seo.js`).

**M-2 · Compare pages have no "as of" date and no source links for competitor claims. P1.**
- **Evidence:** the evidence dimension shows "no quotations" (−3). Competitor pricing is asserted with no
  date or source URL.
- **Fix:** add a per-row "Pricing checked 9 Dec 2026 · source" link to each competitor's pricing page. AI
  engines prefer citable, dated comparisons.
- **Impact:** M–H (these are the money-keyword pages). **Effort:** S.

**M-3 · `/for/*` metadata is too long on 33 of 36 pages. P1.**
- **Evidence:** titles run up to 81 chars (e.g. `client/src/pages/for/Pediatricians.jsx:223`, *"Appointment Booking Software
  for Pediatricians & Child-Care Clinics | Meeticulous"*). Descriptions run 200–306 chars against a
  70–165 target. The scorer gives SEO metadata −6.
- **Fix:** trim the titles to ≤ 60 and descriptions to ≤ 160 in each `pages/for/*.jsx` / `solutionProfessions.js`.
- **Impact:** M. **Effort:** S (copy only).

**M-4 · `/become-a-host`, the host-acquisition page, is a sign-in card: 111 words, no schema, 60/55. P1.**
- **Evidence:** live H1 "Become a host". The body is `AuthBrandPanel` copy plus Google/LinkedIn buttons.
  `client/src/components/auth/AuthBrandPanel.jsx:6,10` says **"0% commission"** with no plan qualifier.
  Starter is 9%, and the standing rule is "0% Meeticulous platform commission **on Pro**". "Paid instantly"
  is also strong for settlement-based payouts.
- **Fix:**
  - Qualify the claim to "0% platform commission on Pro" (brand/legal).
  - Add below-fold content: who it's for, Starter vs Pro, 4–6 FAQs (FAQPage) and proof. Or point the
    "become a host" intent at `/appointment-booking-software` and keep this page as the form.
- **Impact:** H (conversion page plus claim accuracy). **Effort:** S for the claim, M for the content.

**M-5 · The homepage is 370 KB of HTML, and its description is 253 chars. P2.**
- **Evidence:** live, the `/` response is 369,641 bytes. The meta description is 253 chars and the title
  68. Scores 89/77, with no byline or date (M-1).
- **Fix:**
  - Trim the description to ~155 chars.
  - Check why the baked HTML is that heavy (inlined data or SVGs?) **[VERIFY LIVE: Lighthouse LCP/INP]**.
  - NEEDS YOU: "Pros & Bros" in the H1 and title is a brand call, but it spends title characters on a
    non-search term.
- **Impact:** M. **Effort:** S–M.

**M-6 · `/changelog` pages score GEO 64–68. P2.**
- **Evidence:** all 12 have no date in markup or a visible date the parser reads, ≤ 3 headings, and no
  entity.
- **Fix:** add `datePublished` and a `<time>` per release, and an H2 per change group.
- **Impact:** L–M. **Effort:** S.

**M-7 · `/solutions` and `/explore` promise supply that doesn't exist. P1, NEEDS YOU.**
- **Evidence:** `client/src/pages/Solutions.jsx:26` reads "verified professionals across industries —
  lawyers, doctors, consultants, salons…". The DB has 0 lawyer, doctor or salon hosts, and all 5
  indexable hosts are team accounts.
- **Fix:** reword to what's bookable today, or noindex `/solutions` until there is real supply. The
  `/services/:profession` noindex work in #550 handled the same issue for profession hubs.
- **Impact:** M (trust, doorway risk). **Effort:** S.

#### Blog

**B-1 · See S-1 and S-2 for the six redirecting posts and the stale GSC read.**

**B-2 · The 17 live posts are strong: 14 pass, average 93/92.** Remaining gaps:
- `how-to-ask-customers-for-reviews` (93/88), `digital-products` (93/86) and
  `introducing-free-ai-appointment-booking-app` (90/86, no FAQPage) are short on stats, citations or
  quotes.
- The author entity is split. DB `blogs.author` has 22 rows "Shubham N Datarkar" and 1 row "Shubham
  Datarkar". Pick one and match it to the Person `sameAs`.
- **Impact:** M. **Effort:** S.

#### Guest-facing pages

**G-1 · The host-profile template produces broken English when the profession field holds a headline. P0.**
- **Evidence:** live `/sndatarkar` has the title *"Shubham Datarkar — I Started This in Nagpur"*, the
  description *"Shubham Datarkar is an I Started This in Nagpur"*, an FAQ answer *"is a I Started This"*, and
  `Person.jobTitle: "I Started This"`. The source is `client/src/utils/seo.js:205-212` (`profileMeta`) plus
  the server prerender mirror, fed by DB `profiles.profession = 'I Started This'`.
- **Fix:** prefer the category label (`primary_category` → "Digital Marketer") for the role, and treat
  `profession` as a role only if it reads as a noun phrase. Same guard in both the client and server
  builders (bas-seo-schema two-path rule). Also: "4 services from ₹999" ignores the 2 free services; say
  "from free".
- **Impact:** H (it's the founder's own public page, and AI engines quote this description verbatim).
  **Effort:** S.

**G-2 · Host pages score 86 SEO / 92 GEO from live HTML: thin, ~300 words. P1.**
- **Evidence:** content dimension −8 SEO. `/tithi` and `/mohinidaf5-p6zi` have 19–24 char titles. Host
  OG image is the generic `/og-image.png`.
- **Fix:**
  - Render the host bio and about section and review text in the baked HTML.
  - Use the per-host OG card.
  - Prompt hosts in onboarding for a 100+ word bio.
- **Impact:** M. **Effort:** M.

**G-3 · Service pages sit at 87–92 / 89–90, one passes, and descriptions are templated and duplicated. P1.**
- **Evidence:** live descriptions such as *"Book a 30-min online Code review with Aastha Nikhare for free. Code
  review."* and *"…Seo culsantancy. Seo culsantancy."* (the DB title typo shows up in the URL
  `/mohinidaf5-p6zi/seo-culsantancy`).
- **Fix:**
  - Drop the short description from the template when it equals the title.
  - Add "more from this host" plus profession-hub links (internal_linking).
  - Fix the typo slug with a 301.
- **Impact:** M. **Effort:** S.

**G-4 · Demo and persona content is indexed as real supply. P1, NEEDS YOU.**
- **Evidence:**
  - 14 of the 21 sitemapped services are `demo-*` or team demo/setup calls.
  - The 5 indexable hosts are all team accounts.
  - 10 `demo-*` community threads are indexable.
  - `/tithi`, the support persona, is indexed with paid "Personal training session ₹100" offers.
- **Fix:** decide which of these should be public. Options: noindex `demo-*` services and threads (one
  rule in `computeIndexable` and the service indexability flag), or keep them as showcase pages labelled
  "Example". Google's quality guidelines treat fabricated or placeholder offers as low-quality or doorway.
- **Impact:** H (site-quality signal at this small a scale). **Effort:** S once decided.

**G-5 · Products, courses and membership are close to the gate. P2.**
- **Evidence:** courses pass at 92/91. Product pages sit at 87/86 (evidence −, ~320 words). List pages sit
  at 87/91 (SEO content).
- **Fix:** add specs (format, pages, what's inside) and a short "who it's for" block to product pages.
- **Impact:** L–M. **Effort:** S.

**G-6 · Community pages are thin, release notes are still indexed, and demo threads are indexed. P0 for the backfill.**
- **Evidence:**
  - DB: **9 release-note posts are still `is_indexable = true`**, against 298 false. PR #554 changed
    `computeIndexable` (`server/services/community/indexable.js:12`), but `refreshIndexable`
    (`server/services/community/store.js:273`) only re-runs on events, and no backfill shipped. Live
    `/community/p/shipped-pr-556` is `index,follow` and in `sitemap-community.xml`.
  - `/community/s/general` and `/community/s/updates` are indexable with 21 words. `/community/guidelines`
    has 77 words.
  - Sampled Q&A threads score 60/63–72: ~100-word answers, DiscussionForumPosting, no author `sameAs`.
- **Fix:**
  - One-off recompute of `refreshIndexable` over the release-note slugs. **NEEDS YOU:** it's a prod DB
    write.
  - noindex spaces with fewer than 3 indexable threads.
  - Grow the seed answers past ~200 words with a sourced line.
- **Impact:** M–H (Search Console already flagged these as duplicates and soft 404s). **Effort:** S.

#### Host-facing public pages

**H-1 · `/login-as-vendor`, `/signup`, `/login`, `/vendor-register` and `/register` are robots-disallowed SPA shells.**
This is correct and intended (`client/public/robots.txt`). `/register` isn't in robots.txt; add it for
consistency (L). The only indexable host-acquisition page is `/become-a-host`, which is weak (M-4).

### 4. Priorities

**P0 — this week**
1. Delete the 6 conflicting blog redirects (`client/vercel.json`), then resubmit `sitemap-blog.xml` in GSC (S-1, S-2).
2. Fix the host-profile "is an I Started This" template, client and server builders (G-1).
3. 301 `/support` → `/help` and drop it from the sitemap (S-3).
4. Sync `MOMENT_SLUGS` and 301 the FIFA moment (S-4).
5. Backfill `is_indexable` on the 9 release-note posts (G-6). **NEEDS YOU:** DB write.

**P1 — this month**
6. Byline and updated-date component with Person `sameAs` on `/features`, `/compare`, `/for`, `/glossary` and `/help` (M-1). Takes most of those 84 pages over GEO 90.
7. Dated, sourced competitor claims on `/compare/*` (M-2).
8. Trim `/for/*` titles and descriptions (M-3).
9. Qualify the "0% commission" claim and build out `/become-a-host` (M-4).
10. Decide demo/persona indexing (G-4) and the `/solutions` supply claims (M-7). **NEEDS YOU.**
11. Fix scorer T-1 (`@graph` in meta-only mode) and connect GSC (T-2), so the dashboard tells the truth.
12. Set www → apex to 308 in Vercel Domains (S-5).
13. Bake and sitemap `/agents` and `/how-it-works` (add its H1). Noindex or redirect the rest (S-7).
14. Clean up service descriptions and add internal links (G-3). Thicken host profiles (G-2).

**P2 — backlog**
15. Serve baked HTML to AI bots on host/service pages (S-6).
16. Real `llms-full.txt` or a 404; add blog posts and help docs to llms.txt (S-8).
17. `lastmod` in `sitemap-pages.xml` (S-10). Complete the AI-bot group in robots.txt (S-9).
18. Changelog dates and headings (M-6). Homepage weight and description (M-5). Blog author name (B-2). Product-page specs (G-5).

### 5. What's already good (don't break it)
- No unbaked shells among sitemapped marketing, blog or guest pages, except the stale FIFA moment.
  Prerender works.
- Every scored page has one H1, a self-referencing canonical and a sane title, except the exceptions noted
  above.
- 0 invalid JSON-LD blocks across 270 URLs.
- Rating schema matches real, booking-linked reviews.
- robots.txt is well-formed, with an explicit AI-crawler group. All AI UAs get 200.
- `llms.txt` is rich and current.
- Branded 404 returns a real 404 + noindex.
- `/pricing/` canonicalises to `/pricing`.
- The 17 live blog posts and the courses are at or above the gate.

### 6. Access I don't have — for the founder
- **GSC:** Pages → "Crawled – currently not indexed" and "Duplicate without user-selected canonical".
  Check them for `/for/*`, `/community/p/*` and the 6 blog URLs after S-1. Resubmit `sitemap-blog.xml`
  (S-2).
- **Lighthouse / CrUX** on `/` (370 KB HTML), `/pricing` and one `/for` page: LCP and INP.
- **Vercel Domains:** the www redirect code (S-5).
- **Backlinks** (Ahrefs or GSC Links): no off-site data was checked in this audit.

### 7. Per-page scorecard (live, 2026-12-09; gate SEO ≥ 90 and GEO ≥ 90)
Host and service rows are scored from live HTML. "scorer meta-mode" shows what `--type host/service`
reports (T-1).

#### Marketing — core & tools — 0/21 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/become-a-host` | 200 | 60 | 55 | ❌ | 111 words |
| `/pricing` | 200 | 92 | 81 | ❌ |  |
| `/` | 200 | 89 | 77 | ❌ |  |
| `/explore` | 200 | 92 | 75 | ❌ |  |
| `/enterprise` | 200 | 89 | 80 | ❌ |  |
| `/about` | 200 | 92 | 80 | ❌ |  |
| `/solutions` | 200 | 89 | 75 | ❌ |  |
| `/appointment-booking-software` | 200 | 89 | 81 | ❌ |  |
| `/support` | 200 | 60 | 56 | ❌ | 147 words |
| `/contact` | 200 | 84 | 72 | ❌ |  |
| `/earnings-calculator` | 200 | 89 | 71 | ❌ |  |
| `/tools` | 200 | 87 | 71 | ❌ |  |
| `/templates` | 200 | 92 | 71 | ❌ |  |
| `/tools/no-show-cost-calculator` | 200 | 92 | 84 | ❌ |  |
| `/glossary` | 200 | 92 | 75 | ❌ |  |
| `/tools/gst-calculator` | 200 | 89 | 84 | ❌ |  |
| `/press` | 200 | 87 | 84 | ❌ |  |
| `/stats` | 200 | 87 | 68 | ❌ |  |
| `/moments/fifa-2026-winners-spain` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/wall-of-love` | 200 | 92 | 69 | ❌ |  |
| `/moments` | 200 | 81 | 60 | ❌ |  |

#### Marketing — /features/* — 0/10 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/features/payments` | 200 | 95 | 84 | ❌ |  |
| `/features/online-scheduling` | 200 | 92 | 86 | ❌ |  |
| `/features/google-calendar` | 200 | 92 | 80 | ❌ |  |
| `/features/notifications` | 200 | 95 | 84 | ❌ |  |
| `/features/booking-pages` | 200 | 92 | 84 | ❌ |  |
| `/features/digital-products` | 200 | 95 | 84 | ❌ |  |
| `/features/reviews` | 200 | 95 | 80 | ❌ |  |
| `/features/availability` | 200 | 92 | 86 | ❌ |  |
| `/features/analytics` | 200 | 92 | 84 | ❌ |  |
| `/features/client-management` | 200 | 95 | 86 | ❌ |  |

#### Marketing — /compare/* — 0/8 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/compare` | 200 | 89 | 75 | ❌ |  |
| `/compare/topmate-alternative` | 200 | 95 | 86 | ❌ |  |
| `/compare/bookasloth-vs-meeticulous` | 200 | 95 | 86 | ❌ |  |
| `/compare/setmore-alternative` | 200 | 95 | 84 | ❌ |  |
| `/compare/acuity-alternative` | 200 | 95 | 84 | ❌ |  |
| `/compare/calendly-alternative` | 200 | 95 | 84 | ❌ |  |
| `/compare/simplybook-alternative` | 200 | 95 | 84 | ❌ |  |
| `/compare/zoho-bookings-alternative` | 200 | 95 | 84 | ❌ |  |

#### Marketing — /for/* (profession landings) — 0/36 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/for/astrologers` | 200 | 92 | 84 | ❌ |  |
| `/for/architects` | 200 | 89 | 86 | ❌ |  |
| `/for/dentists` | 200 | 92 | 86 | ❌ |  |
| `/for/sports-turf` | 200 | 95 | 86 | ❌ |  |
| `/for/chartered-accountants` | 200 | 89 | 86 | ❌ |  |
| `/for/doctors` | 200 | 92 | 86 | ❌ |  |
| `/for/lawyers` | 200 | 89 | 86 | ❌ |  |
| `/for/therapists` | 200 | 95 | 83 | ❌ |  |
| `/for/yoga-instructors` | 200 | 95 | 83 | ❌ |  |
| `/for/business-consultant` | 200 | 89 | 84 | ❌ |  |
| `/for/pediatricians` | 200 | 86 | 86 | ❌ |  |
| `/for/gynecologists` | 200 | 89 | 84 | ❌ |  |
| `/for/dermatologists` | 200 | 86 | 86 | ❌ |  |
| `/for/physiotherapists` | 200 | 89 | 84 | ❌ |  |
| `/for/ent-specialists` | 200 | 89 | 86 | ❌ |  |
| `/for/ophthalmologists` | 200 | 89 | 86 | ❌ |  |
| `/for/nutritionists` | 200 | 89 | 84 | ❌ |  |
| `/for/life-coaches` | 200 | 89 | 84 | ❌ |  |
| `/for/spa` | 200 | 89 | 84 | ❌ |  |
| `/for/veterinarians` | 200 | 89 | 84 | ❌ |  |
| `/for/salon` | 200 | 89 | 84 | ❌ |  |
| `/for/freelancers` | 200 | 92 | 77 | ❌ |  |
| `/for/fitness` | 200 | 89 | 83 | ❌ |  |
| `/for/tutors` | 200 | 89 | 83 | ❌ |  |
| `/for/photographers` | 200 | 89 | 83 | ❌ |  |
| `/for/events` | 200 | 89 | 83 | ❌ |  |
| `/for/agencies` | 200 | 89 | 83 | ❌ |  |
| `/for/coworking-spaces` | 200 | 92 | 81 | ❌ |  |
| `/for/driving-schools` | 200 | 92 | 83 | ❌ |  |
| `/for/conference-halls` | 200 | 92 | 83 | ❌ |  |
| `/for/photo-studios` | 200 | 92 | 81 | ❌ |  |
| `/for/coaches` | 200 | 92 | 77 | ❌ |  |
| `/for/content-creators` | 200 | 92 | 81 | ❌ |  |
| `/for/musicians` | 200 | 92 | 79 | ❌ |  |
| `/for/language-teachers` | 200 | 92 | 83 | ❌ |  |
| `/for/educators` | 200 | 92 | 83 | ❌ |  |

#### Marketing — /glossary/* — 0/30 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/glossary/booking-page` | 200 | 92 | 86 | ❌ |  |
| `/glossary/booking-link` | 200 | 92 | 82 | ❌ |  |
| `/glossary/no-show` | 200 | 92 | 84 | ❌ |  |
| `/glossary/availability` | 200 | 92 | 84 | ❌ |  |
| `/glossary/advance-payment` | 200 | 92 | 84 | ❌ |  |
| `/glossary/double-booking` | 200 | 92 | 80 | ❌ |  |
| `/glossary/buffer-time` | 200 | 92 | 84 | ❌ |  |
| `/glossary/cancellation-policy` | 200 | 92 | 86 | ❌ |  |
| `/glossary/lead-time` | 200 | 92 | 86 | ❌ |  |
| `/glossary/reschedule` | 200 | 92 | 80 | ❌ |  |
| `/glossary/reminder` | 200 | 92 | 84 | ❌ |  |
| `/glossary/whatsapp-reminder` | 200 | 92 | 86 | ❌ |  |
| `/glossary/upi` | 200 | 92 | 84 | ❌ |  |
| `/glossary/gst-invoice` | 200 | 92 | 84 | ❌ |  |
| `/glossary/payment-gateway` | 200 | 92 | 84 | ❌ |  |
| `/glossary/payout` | 200 | 92 | 84 | ❌ |  |
| `/glossary/commission` | 200 | 92 | 84 | ❌ |  |
| `/glossary/platform-fee` | 200 | 92 | 84 | ❌ |  |
| `/glossary/google-calendar-sync` | 200 | 92 | 80 | ❌ |  |
| `/glossary/round-robin` | 200 | 92 | 80 | ❌ |  |
| `/glossary/intake-form` | 200 | 92 | 86 | ❌ |  |
| `/glossary/digital-product` | 200 | 92 | 84 | ❌ |  |
| `/glossary/meeting-link` | 200 | 92 | 86 | ❌ |  |
| `/glossary/placeholder-meeting` | 200 | 92 | 82 | ❌ |  |
| `/glossary/recurring-meeting` | 200 | 92 | 80 | ❌ |  |
| `/glossary/soft-booking` | 200 | 92 | 86 | ❌ |  |
| `/glossary/direct-booking` | 200 | 92 | 80 | ❌ |  |
| `/glossary/preferred-time` | 200 | 92 | 86 | ❌ |  |
| `/glossary/availability-24-7` | 200 | 92 | 84 | ❌ |  |
| `/glossary/time-slot` | 200 | 92 | 86 | ❌ |  |

#### Marketing — /careers — 0/4 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/careers` | 200 | 87 | 75 | ❌ |  |
| `/careers/digital-marketeer` | 200 | 92 | 71 | ❌ |  |
| `/careers/mern-stack-developer` | 200 | 92 | 75 | ❌ |  |
| `/careers/sales-associate` | 200 | 92 | 71 | ❌ |  |

#### Marketing — /changelog — 0/12 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/changelog` | 200 | 87 | 68 | ❌ |  |
| `/changelog/2.1.0` | 200 | 84 | 68 | ❌ |  |
| `/changelog/2.0.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.7.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.6.0` | 200 | 84 | 64 | ❌ |  |
| `/changelog/1.5.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.4.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.3.0` | 200 | 81 | 64 | ❌ |  |
| `/changelog/1.2.1` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.2.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.0.0` | 200 | 87 | 64 | ❌ |  |
| `/changelog/1.1.0` | 200 | 87 | 64 | ❌ |  |

#### Legal — 0/6 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/privacy` | 200 | 92 | 73 | ❌ |  |
| `/terms` | 200 | 92 | 73 | ❌ |  |
| `/refund` | 200 | 92 | 71 | ❌ |  |
| `/host-agreement` | 200 | 89 | 67 | ❌ |  |
| `/guest-terms` | 200 | 89 | 71 | ❌ |  |
| `/host-fees` | 200 | 92 | 71 | ❌ |  |

#### Help centre — 3/28 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/help` | 200 | 87 | 75 | ❌ |  |
| `/help/docs` | 200 | 92 | 67 | ❌ |  |
| `/help/docs/booking-a-service` | 200 | 95 | 84 | ❌ |  |
| `/help/docs/signing-in-with-your-phone` | 200 | 92 | 86 | ❌ |  |
| `/help/docs/otp-problems` | 200 | 92 | 90 | ✅ |  |
| `/help/docs/is-my-booking-confirmed` | 200 | 84 | 84 | ❌ |  |
| `/help/docs/reschedule-or-cancel` | 200 | 92 | 90 | ✅ |  |
| `/help/docs/refunds-and-failed-payments` | 200 | 89 | 88 | ❌ |  |
| `/help/docs/leaving-a-review` | 200 | 92 | 84 | ❌ |  |
| `/help/docs/buying-digital-products` | 200 | 92 | 86 | ❌ |  |
| `/help/docs/becoming-a-host` | 200 | 92 | 88 | ❌ |  |
| `/help/docs/your-profile-and-email-preferences` | 200 | 95 | 84 | ❌ |  |
| `/help/docs/creating-and-managing-services` | 200 | 95 | 88 | ❌ |  |
| `/help/docs/availability-and-google-calendar` | 200 | 92 | 84 | ❌ |  |
| `/help/docs/getting-paid` | 200 | 89 | 88 | ❌ |  |
| `/help/docs/plans-and-upgrading` | 200 | 95 | 88 | ❌ |  |
| `/help/docs/why-am-i-not-getting-bookings` | 200 | 87 | 84 | ❌ |  |
| `/help/docs/your-username-and-booking-link` | 200 | 87 | 86 | ❌ |  |
| `/help/docs/branding-and-theme-colours` | 200 | 95 | 90 | ✅ |  |
| `/help/docs/selling-digital-products` | 200 | 95 | 88 | ❌ |  |
| `/help/docs/reminders-notifications-and-badges` | 200 | 89 | 88 | ❌ |  |
| `/help/docs/kyc-and-verification` | 200 | 95 | 84 | ❌ |  |
| `/help/docs/what-is-meeticulous` | 200 | 92 | 84 | ❌ |  |
| `/help/docs/pricing-and-commission` | 200 | 92 | 88 | ❌ |  |
| `/help/docs/is-my-payment-and-data-safe` | 200 | 89 | 84 | ❌ |  |
| `/help/docs/whats-not-supported-yet` | 200 | 92 | 84 | ❌ |  |
| `/help/docs/troubleshooting-and-errors` | 200 | 95 | 86 | ❌ |  |
| `/help/docs/contact-support` | 200 | 84 | 84 | ❌ |  |

#### Blog — 14/24 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/blog` | 200 | 92 | 75 | ❌ |  |
| `/blog/how-to-become-freelance-personal-trainer` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/how-to-start-online-yoga-classes` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/content-marketing-for-financial-advisors` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/digital-marketing-for-architects` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/seo-marketing-for-law-firms` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/how-to-thank-customers-for-feedback` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-ask-customers-for-reviews` | 200 | 93 | 88 | ❌ |  |
| `/blog/how-to-get-interior-design-clients` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-ask-clients-for-feedback` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-international-clients` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-coaching-clients` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-clients-for-ca-firm` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-clients-for-web-development` | 200 | 93 | 91 | ✅ |  |
| `/blog/how-to-get-clients-for-digital-marketing` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-clients` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-get-clients-as-a-freelancer` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-market-digital-products` | 200 | 93 | 92 | ✅ |  |
| `/blog/digital-product-ideas-india` | 200 | 93 | 92 | ✅ |  |
| `/blog/how-to-create-digital-products` | 200 | 93 | 92 | ✅ |  |
| `/blog/best-platform-to-sell-digital-products-india` | 200 | 93 | 91 | ✅ |  |
| `/blog/how-to-sell-digital-products-online` | 301 | 79 | 73 | ❌ | 301 → /blog |
| `/blog/digital-products` | 200 | 93 | 86 | ❌ |  |
| `/blog/introducing-free-ai-appointment-booking-app` | 200 | 90 | 86 | ❌ |  |

#### Guest — host profiles — 0/5 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/sndatarkar` | 200 | 87 | 93 | ❌ | scorer meta-mode: 94/77 |
| `/aastha-nikhare` | 200 | 87 | 93 | ❌ | scorer meta-mode: 94/77 |
| `/mohinidaf5-p6zi` | 200 | 84 | 93 | ❌ | scorer meta-mode: 90/77 |
| `/tithi` | 200 | 84 | 91 | ❌ | scorer meta-mode: 90/71 |
| `/team` | 200 | 87 | 91 | ❌ | scorer meta-mode: 94/71 |

#### Guest — service pages — 1/21 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/team/book-a-demo-for-meeticulous` | 200 | 92 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/mohinidaf5-p6zi/seo-culsantancy` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/sndatarkar/seo-consultation` | 200 | 92 | 90 | ✅ | scorer meta-mode: 89/72 |
| `/mohinidaf5-p6zi/demo-instagram-audit` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/72 |
| `/aastha-nikhare/mock-interview` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/aastha-nikhare/career-guidance-session-30-min` | 200 | 92 | 89 | ❌ | scorer meta-mode: 89/76 |
| `/aastha-nikhare/demo-system-design-session` | 200 | 87 | 89 | ❌ | scorer meta-mode: 81/65 |
| `/sndatarkar/demo-funnel-teardown` | 200 | 87 | 89 | ❌ | scorer meta-mode: 81/65 |
| `/sndatarkar/demo-growth-sprint-workshop` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/72 |
| `/aastha-nikhare/demo-resume-portfolio-review` | 200 | 87 | 90 | ❌ | scorer meta-mode: 85/68 |
| `/mohinidaf5-p6zi/demo-creator-office-hours` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/mohinidaf5-p6zi/demo-content-calendar-build` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/72 |
| `/mohinidaf5-p6zi/growth-strategy-call` | 200 | 87 | 90 | ❌ | scorer meta-mode: 89/72 |
| `/tithi/ask-me-anything` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/sndatarkar/meeticulous-demo` | 200 | 92 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/tithi/booking-setup-help` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/tithi/creator-strategy-session` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/tithi/community-welcome-call` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/team/onboarding-setup-session` | 200 | 87 | 89 | ❌ | scorer meta-mode: 89/72 |
| `/aastha-nikhare/code-review` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |
| `/tithi/personal-training-session` | 200 | 87 | 89 | ❌ | scorer meta-mode: 85/68 |

#### Guest — /products, /courses, /membership lists + /services hub — 2/9 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/sndatarkar/products` | 200 | 87 | 91 | ❌ |  |
| `/aastha-nikhare/products` | 200 | 87 | 91 | ❌ |  |
| `/mohinidaf5-p6zi/products` | 200 | 87 | 91 | ❌ |  |
| `/sndatarkar/courses` | 200 | 87 | 91 | ❌ |  |
| `/aastha-nikhare/courses` | 200 | 87 | 91 | ❌ |  |
| `/aastha-nikhare/membership` | 200 | 92 | 91 | ✅ |  |
| `/mohinidaf5-p6zi/courses` | 200 | 87 | 91 | ❌ |  |
| `/mohinidaf5-p6zi/membership` | 200 | 92 | 91 | ✅ |  |
| `/services` | 200 | 87 | 71 | ❌ |  |

#### Guest — product & course pages — 5/19 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/sndatarkar/products/booking-funnel-playbook` | 200 | 87 | 86 | ❌ |  |
| `/aastha-nikhare/products/system-design-notes` | 200 | 87 | 86 | ❌ |  |
| `/aastha-nikhare/products/ui-component-kit` | 200 | 87 | 86 | ❌ |  |
| `/sndatarkar/products/landing-page-pack` | 200 | 87 | 86 | ❌ |  |
| `/mohinidaf5-p6zi/products/30-hooks-that-worked` | 200 | 87 | 86 | ❌ |  |
| `/aastha-nikhare/products/resume-template-ats` | 200 | 87 | 86 | ❌ |  |
| `/mohinidaf5-p6zi/products/reels-script-templates` | 200 | 87 | 86 | ❌ |  |
| `/sndatarkar/products/ad-copy-prompt-pack` | 200 | 87 | 86 | ❌ |  |
| `/aastha-nikhare/products/switching-to-backend` | 200 | 87 | 86 | ❌ |  |
| `/mohinidaf5-p6zi/products/caption-prompt-pack` | 200 | 87 | 86 | ❌ |  |
| `/sndatarkar/products/creator-metrics-sheet` | 200 | 87 | 86 | ❌ |  |
| `/mohinidaf5-p6zi/products/content-calendar-notion` | 200 | 87 | 86 | ❌ |  |
| `/aastha-nikhare/products/dsa-tracker` | 200 | 87 | 86 | ❌ |  |
| `/sndatarkar/courses/booked-out-60-days` | 200 | 92 | 91 | ✅ |  |
| `/aastha-nikhare/courses/system-design-from-scratch` | 200 | 92 | 91 | ✅ |  |
| `/sndatarkar/courses/seo-for-service-businesses` | 200 | 92 | 91 | ✅ |  |
| `/mohinidaf5-p6zi/courses/content-that-compounds` | 200 | 92 | 91 | ✅ |  |
| `/mohinidaf5-p6zi/courses/reels-without-burnout` | 200 | 92 | 87 | ❌ |  |
| `/aastha-nikhare/courses/crack-backend-interview` | 200 | 92 | 91 | ✅ |  |

#### Guest — community (sample of 12 of 197) — 0/12 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/community/guidelines` | 200 | 60 | 55 | ❌ | 77 words |
| `/community` | 200 | 84 | 63 | ❌ |  |
| `/community/s/help` | 200 | 84 | 59 | ❌ |  |
| `/community/s/host-corner` | 200 | 84 | 59 | ❌ |  |
| `/community/s/ideas` | 200 | 60 | 59 | ❌ | 49 words |
| `/community/s/updates` | 200 | 60 | 47 | ❌ | 21 words |
| `/community/s/general` | 200 | 60 | 47 | ❌ | 21 words |
| `/community/p/ee-app-icon-for-tab-home-screen-and-push-alerts-pr-544` | 200 | 60 | 66 | ❌ | 82 words |
| `/community/p/shipped-pr-556` | 200 | 60 | 50 | ❌ | 36 words |
| `/community/p/big-image-up-to-2-action-buttons-pr-545` | 200 | 60 | 66 | ❌ | 77 words |
| `/community/p/per-session-turn-on-booking-alerts-prompt-for-host-pr-553` | 200 | 60 | 66 | ❌ | 108 words |
| `/community/p/low-contrast-text-on-public-pages-to-aa-ratchet-br-pr-548` | 200 | 60 | 66 | ❌ | 77 words |

#### Not in sitemap — App.jsx public routes — 0/25 pass

| Page | HTTP | SEO | GEO | Gate | Note |
|---|---|---|---|---|---|
| `/agents` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/agent-tithi` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/reviews` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/how-it-works` | 200 | 88 | 75 | ❌ | no H1 |
| `/presentation` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/inaugurators` | 200 | 80 | 56 | ❌ |  |
| `/opening` | 200 | 60 | 51 | ❌ | 49 words |
| `/loyalty` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/get-in-touch` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/search` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/login-as-vendor` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/vendor-register` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/signup` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/login` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/register` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/features` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/for` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/lp/calendly-alternative` | 301 | 89 | 84 | ❌ | 301 → /compare/calendly-alternative |
| `/blogs` | 301 | 86 | 75 | ❌ | 301 → /blog |
| `/services/consultants` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/services/coach` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/community/team` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/community/tithi` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |
| `/explore` | 200 | 92 | 75 | ❌ |  |
| `/sndatarkar/badges` | 200 | 59 | 37 | ❌ | unbaked SPA shell (5.8 KB, generic title) |

---

# Previous audits (kept for history)


> ## Weekly re-audit — 2026-11-14 (VANI, ASH-114)
>
> _Delta pass over the 2026-10-04 baseline below. Egress still blocked (curl not on the tool
> allowlist); live claims tagged **[VERIFY LIVE]**. Supabase MCP not available this run — platform-scale
> DB figures NOT re-pulled (use baseline numbers with caution; the host-supply / review-count checks
> that need the DB are flagged below as NEEDS DB)._
>
> **Baseline P0/P1 — status re-verified against CURRENT code (repo was brand-scrubbed, so trust code not the old report):**
> - **0-A logo 404** → ✅ fixed. `seo.js:466,542` point at `web-app-manifest-512x512.png` (exists, real 512px).
> - **0-C homepage `reviewCount:176` vs real reviews** → ✅ fixed. `Home.jsx:105` removed `aggregateRating` entirely with a comment explaining why. No fabricated count remains.
> - **3-B Organization legalName/contactPoint** → ✅ shipped. `seo.js:436` `ORG_LEGAL_NAME='Rajmudra Media LLP'`, `contactPoint` set. Postal address deliberately kept OUT of the Org node (owner call 2026-10-31, `seo.js:433-435`) — only `/contact` map uses it. Not a finding.
> - **P1 content gaps** → ✅ mostly shipped: `/tools/no-show-cost-calculator`, `/tools/gst-calculator`, `/glossary` + 30 term pages, `/press`, `/stats` all exist (`App.jsx:580-585`), prerendered AND sitemapped (`prerender.mjs:104-163`, `sitemapService.js:116-121`). Big progress since Oct.
> - **0-D/2-A `/lp/*` pages emit no schema** → N/A now: `/lp/*Alternative` routes were migrated to `/compare/*-alternative` (6 pages, prerender↔sitemap in sync). Re-verify these emit FAQ/SoftwareApplication JSON-LD → **NEW task ASH-114-b**.
>
> **NEW finding this week — the classic drift bug re-emerged:**
> - **W-1 (P0, FIXED THIS PR) · 9 live, prerendered `/for` pages missing from the sitemap.**
>   `prerender.mjs` bakes 36 `/for` pages (incl. bespoke skins: coworking-spaces, driving-schools,
>   conference-halls, photo-studios, content-creators, language-teachers; + coaches/educators/musicians),
>   but `sitemapService.js` STATIC_ROUTES declared only 27. The 9 extra were crawlable only via internal
>   links, not declared. **Evidence:** `prerender.mjs:110-145` vs `sitemapService.js:136-162`; routes resolve
>   via the `/for/:profession` catch-all (`App.jsx:823`) with real skin content. **Fix:** added the 9 to
>   STATIC_ROUTES (this branch) + a comment to keep the two lists mirrored. Impact M, Effort S.
> - **W-2 (NEEDS DB) · host-supply vs `/for` targeting** — baseline finding 1-A unresolved and not re-checkable
>   without Supabase MCP. Several `/for` verticals (healthcare/salon) may still render near-empty host lists
>   (doorway risk). Re-run the §2 supply query next time MCP is available.
>
> **Still-open from baseline (carried):** 0-E BreadcrumbList in bot-prerender shells (P2); 1-A supply realignment
> (P1, needs DB); 3-A more linkable tools — partially addressed (2 calculators shipped), consider QR generator / templates;
> 3-D off-site profile claims (no code, founder action); 4-B data-PR thresholds (hold until volume).
>
> **[VERIFY LIVE] for the founder:** confirm the 9 newly-sitemapped `/for` pages return 200 with `X-Prerender`;
> run Lighthouse + pull GSC coverage (which `/for`/`/services` are "Crawled – not indexed"). See §7.

---

_Audited: 2026-10-04 · Auditor: automated senior technical-SEO/AEO pass over the codebase + prod config · Branch: `claude/seo-aeo-audit-9a2qny`_

---

## 0. Scope, assumptions & method

**Product (inferred from `README.md:3`, `docs/ai-context.md`, routes):** Meeticulous is a multi-tenant appointment-booking SaaS for India — hosts (creators/professionals) publish services, guests book via phone-OTP or account and pay over UPI through Razorpay. Positioning line: _"the calm way to sell your time"_ (`client/index.html:15`).

**Prod URL:** `https://meeticulous.com` (apex; `www` → apex 308, `client/vercel.json:5-10`).

**Stack — correction to the brief.** The template assumed **Next.js + Supabase**. The real stack is a **React 18 + Vite client-rendered SPA** (hosted on Vercel) + a separate **Express API** (Render, `meeticulous-api.onrender.com`) + Supabase (Postgres/Auth/Storage). This is material: a Vite SPA has **no SSR** — indexable HTML for non-JS crawlers and social scrapers comes from a **build-time Puppeteer prerender** (`client/scripts/prerender.mjs`) and a **server-side bot-prerender endpoint** (`server/controllers/prerenderController.js` via `client/middleware.js`). Most of Pillar 0 hinges on that prerender path, not on a framework's Metadata API.

**Money keywords (template blank → inferred** from `docs/seo-aeo-geo-plan.md:68`, pricing copy, and `/lp` + `/for` targeting):
1. `appointment booking software` / `appointment scheduling software` (India)
2. `online booking software with UPI / online payments` (India)
3. `Calendly alternative` (+ `Topmate` / `Setmore` / `Acuity` / `SimplyBook` / `Zoho Bookings` alternative)
4. `booking software for <profession>` (consultants, coaches, doctors, salons, tutors…)
5. `booking page / booking link` (brand-adjacent transactional)

### Method & evidence rules
- Every finding cites a **file:line** or a **prod/DB observation**.
- **Live prod HTML / Lighthouse could NOT be fetched.** This environment's egress policy blocks all outbound web (verified: `meeticulous.com` and even `google.com` return HTTP 000 / proxy `403 connect_rejected`). So "what crawlers see" is derived from the **prerender source that generates that exact HTML** (`prerender.mjs`, `prerenderController.js`, `index.html`, `vercel.json`), which is authoritative for the markup but **cannot confirm live status codes, render timing, or Core Web Vitals**. Items needing live verification are tagged **[VERIFY LIVE]** and listed in §7.
- **Supabase: read-only aggregates only, no PII.** Figures below are counts/averages against prod (`PROD_PROJECT_REF`).

### Platform scale (prod DB, 2026-10-04)
| Metric | Value |
|---|---|
| Hosts (role=host) | 82 total · 76 verified · **73 indexable** |
| Services | 72 total · **51 indexable** |
| Bookings (all-time) | **49** (35 completed · 12 cancelled · 2 no-show) |
| Reviews | **6** (avg rating **5.00**) |
| Published blog posts | **84** (DB) · 72 in seed `client/src/data/blogPosts.js` |
| Distinct host professions | 35 — top: **business-consultant 14, software-engineer 14**, content-creator 4, marketing-strategist 3 |
| Hosts with no location set | **64 / 82** (≈78% online-only) |

Two numbers drive several findings below: the platform is **very early** (49 lifetime bookings, 6 reviews), and **actual host supply (tech / consulting / creator) does not match the professions the SEO program targets (healthcare / salon / legal).**

---

## 1. Scorecard

| Pillar | Score /10 | Biggest gap | Top fix |
|---|---|---|---|
| **0 — Technical baseline** | **8** | `Organization.logo` points to a nonexistent file (404) on every `/for` + article page; 5 live `/for` pages absent from sitemap | Repoint logo to an on-domain 512px asset; add the 5 `/for` routes to the sitemap |
| **1 — Topical authority** | **6** | SEO targets professions with ~0 real supply (doctors/dentists/salons) while the actual supply (consultants, engineers, creators, career coaches) has **no `/for` page** | Build `/for` + `/services` pages for the professions that actually onboard; de-prioritise empty verticals |
| **2 — Query fan-out (AEO)** | **7** | 5 `/lp/*` competitor pages render FAQs/pricing but emit **zero JSON-LD**; no standalone `Review` markup | Add `FAQPage` + `SoftwareApplication` to the `/lp` pages; keep answer-first prerender bodies |
| **3 — Backlink-worthiness** | **4** | Only one linkable tool (earnings calculator); no org postal address/phone in schema despite a real registered office | Ship 2–3 genuinely linkable tools/datasets; add `legalName`+`PostalAddress` to Organization schema |
| **4 — Digital PR readiness** | **3** | No press/data page, no dataset, no embeddable chart — and the dataset (49 bookings) is too small for a credible data story today | Create a `/press` + lightweight stats page now; hold data-journalism angles until volume crosses the thresholds in §5 |
| **5 — SEO automation (skills)** | **6** | Strong "write" automation (blog skills) but no **audit / plan / measure** skills to close the loop | Added 2 skills (`seo-aeo-audit`, `seo-topical-map`); add a GSC-backed `seo-measure` next |

**Overall:** the **technical + AEO foundation is genuinely strong and well above typical for a startup** (full prerender of ~77 static routes + every DB-driven host/service/blog/profession page, a rich cross-referenced `@graph`, DB-driven sitemap with correct indexability cascade, bot-prerender with real body prose + FAQ, llms.txt, security headers, performance hygiene). The weak pillars are **off-page** (3, 4) and **strategic alignment** (1). The single most urgent item is a **truthfulness risk**, not a technical one — see P0-1.

---

## 2. Pillar 0 — Technical baseline

### What's already strong (verified in code)
- **Prerender covers all indexable routes.** `prerender.mjs:58-136` prerenders ~77 static routes; `blogRoutes()` (`:171`) + `hostServiceRoutes()` (`:223`) additionally bake every published blog post and every sitemap-listed host/service/profession page to static HTML with `<Seo>`-injected title/description/canonical/OG/JSON-LD. A failed render **fails the build** rather than shipping an empty shell (`:550`).
- **SPA fallback is a bare shell, not the homepage.** `prerender.mjs:34` copies the bare `index.html` to `spa-shell.html`; `vercel.json:17,32-34` rewrites non-file routes to it and stamps it `X-Robots-Tag: noindex`. This fixed a prior bug where every unrendered route shipped `canonical=/` + homepage JSON-LD (documented `index.html:18-22`).
- **Bot prerender for dynamic pages.** `middleware.js:73,127` detects social scrapers + non-JS crawlers (deliberately **excludes Googlebot**, `:71-73`) and proxies to `/prerender` which returns full `<head>` + **real visible body** (h1, service list, FAQ Q&A, reviews, internal links — `prerenderController.js:113-170`). This is excellent AEO hygiene.
- **Per-route metadata** via `<Seo>` (`Seo.jsx`) — title, description, canonical, robots, OG/Twitter, JSON-LD, with on-unmount restore for SPA nav. Canonical is always derived from the live URL (`seo.js:74,154`), so aliases/301s can't split equity.
- **Sitemap** is DB-driven (`sitemapService.js`) with the correct visibility cascade (verified + not-banned + `is_indexable` host; a noindexed host drops its services, `:221-227`) and a schema-missing fallback (`:172`). Served via `vercel.json:15-16` rewrite to the API.
- **robots.txt** (`client/public/robots.txt`) blocks app/auth/admin + the booking funnel (`/*/booking/`, a duplicate of the canonical service page) and **explicitly welcomes GPTBot/ClaudeBot/PerplexityBot/Google-Extended** (`:27-37`) — good GEO posture.
- **404 hygiene:** unknown usernames return a real **404 + noindex** branded page at the edge (`middleware.js:154-162`), killing the soft-404-forever problem; old usernames 301 to current (`:165-167`).
- **Schema breadth** (see Pillar 2): Organization, WebSite+SearchAction, SoftwareApplication, Product, Service, ProfilePage/Person, BreadcrumbList, FAQPage, HowTo, Article/BlogPosting, JobPosting, ContactPage, CollectionPage — mostly via one cross-referenced `@graph` per page (`seo.js:373,491`).
- **Perf hygiene (static):** preconnect to the 4 critical origins, preload of 2 above-the-fold fonts + hero image, consent-gated analytics, Razorpay loaded on demand (`index.html:39-71`). Security headers + CSP in `vercel.json:19-29`.

### Findings

**0-A · `Organization.logo` is a dead link (404) on every `/for` + article/blog page.** → **Evidence:** `seo.js:278` (`organizationJsonLd`) and `seo.js:344` (`orgNode`, used by `articleGraphJsonLd` + `professionGraphJsonLd`) emit `logo: ${site}/logo-512.png`. No `logo-512.png` exists in `client/public/` (`find client/public -iname 'logo-512*'` → empty; only `web-app-manifest-512x512.png` exists). The homepage uses a different, working logo (`Home.jsx:77` → `company-assets.meeticulous.in/images/brand/logo.png`), so the brand's logo is **both broken and inconsistent** across page types. → **Fix (shipped, P0):** point `seo.js` logo to the on-domain `web-app-manifest-512x512.png` (exists, genuinely 512×512 so the `width/height:512` claim stays truthful). → **Impact:** M (Organization logo is what Google uses for the knowledge panel / brand SERP; a 404 is silently dropped). → **Effort:** S.

**0-B · 5 live, prerendered `/for` pages are missing from the sitemap.** → **Evidence:** `prerender.mjs:103-108` prerenders `/for/astrologers`, `/for/architects`, `/for/dentists`, `/for/sports-turf`, `/for/chartered-accountants`; all are real routes (`App.jsx:664-668`). None appear in `sitemapService.js` STATIC_ROUTES `/for/*` block (`:106-126`). They are therefore crawlable only via internal links, not declared. → **Fix (shipped, P0):** add the 5 entries to STATIC_ROUTES. → **Impact:** M. → **Effort:** S.

**0-C · Homepage `aggregateRating` claims `reviewCount: 176` (5★) but the DB has 6 reviews.** → **Evidence:** `Home.jsx:95-100` hardcodes `ratingValue "5" / reviewCount "176"`; the code's own comment (`:92-94`) says _"reviewCount must reflect real 5★ user reviews/testimonials shown on the site — don't inflate."_ Prod `reviews` table: **6 rows, avg 5.00**. Even counting `/wall-of-love` testimonials, 176 is unlikely to be substantiated. → **Risk:** this is **self-serving markup on fabricated volume** — exactly what Google's structured-data policy penalises, and it undercuts the brand with AI engines that cross-check. → **Fix (NEEDS YOU — not auto-changed):** set `reviewCount` to the real number of displayed 5★ reviews/testimonials (the count rendered on `/wall-of-love`), or remove `aggregateRating` from the homepage SoftwareApplication until there's a defensible count. I did not guess a number. → **Impact:** **H** (manual action, penalty + trust risk). → **Effort:** S.

**0-D · `/lp/*` competitor pages render FAQ/pricing/comparison content but emit no structured data.** (Also an AEO finding — see 2-A.) → **Evidence:** `SetmoreAlternative.jsx:636-646` renders a visible `#faq` with no `jsonLd=`/`@type`; same across all 5 `*Alternative` pages (not `TopmateVsMeeticulous`, which is also missing). These are high-commercial-intent pages. → **Fix (P1):** add `faqJsonLd` + the `professionGraphJsonLd`/`SoftwareApplication` builder (already in `seo.js`) from each page's existing FAQ/pricing arrays. → **Impact:** M. → **Effort:** M (per-page wiring; not a one-liner, hence not auto-shipped).

**0-E · Client↔server schema divergence on host/service pages.** → **Evidence:** the SPA emits `ProfilePage` + `BreadcrumbList` + `FAQPage` for a host page (`HostProfile.jsx:478-507`), but the bot-prerender shell emits only `ProfilePage` + `FAQPage` (no `BreadcrumbList`, `prerenderController.js:252-312`). Non-JS crawlers/scrapers get the subset. → **Fix (P2):** add a `BreadcrumbList` node to the prerender shells to match. The repo's own `bas-seo-schema` skill already mandates two-path sync. → **Impact:** L. → **Effort:** S.

**0-F · Heading structure — two pages need a verify.** → **Evidence:** `Home.jsx` and `Pricing.jsx` have exactly one `<h1>` (good); `About.jsx` and `HowItWorks.jsx` have **no literal `<h1>`** (may resolve to one via a shared Hero component). → **Fix (P2):** confirm each renders exactly one h1. → **Impact:** L. → **Effort:** S. **[VERIFY LIVE]**

**0-G · Entity/logo inconsistency within schema (see 0-A) + contact-email split.** `contactPageJsonLd` + footer use `bolt@meeticulous.in` (`seo.js:594`, `Footer.jsx:4`), while legal pages use `team@timewheel.co.in` (`Privacy.jsx:5`). Pick one canonical support address for schema consistency. → **Impact:** L. → **Effort:** S.

> **Non-finding (corrected):** the 6 legal pages (`Privacy/Terms/Refund/GuestTerms/HostAgreement/HostFees`) **do** get correct title/description/canonical — they render `<Seo>` via the shared `LegalLayout.jsx:53-57`. An earlier pass flagged them as gaps by grepping only the page files; verified false.

> **Non-finding:** homepage `WebSite.SearchAction` targets `/search?q=` which **is** a real route (`App.jsx:438`, `Search.jsx`) — valid.

---

## 3. Pillar 1 — Topical authority

### Ideal topical map (core topic: "appointment booking & scheduling for solo professionals in India")

```
HUB: Appointment booking software (India)  → /appointment-booking-software  [EXISTS]
├─ Supporting / commercial
│  ├─ Pricing / commission                  → /pricing                       [EXISTS]
│  ├─ Calendly/Setmore/Acuity/SimplyBook/   → /lp/*-alternative              [EXISTS ×6]
│  │  Zoho/Topmate alternatives
│  ├─ Comparison hub                         → /compare                       [EXISTS]
│  └─ Solutions / discovery hub              → /solutions                     [EXISTS]
├─ Feature cluster (one page per capability)
│  └─ scheduling, payments, calendar,        → /features/:slug                [EXISTS ×10]
│     notifications, booking-pages, products,
│     reviews, availability, analytics, CRM
├─ Industry cluster (one landing per profession)
│  └─ /for/<profession>                       → [EXISTS ×27 bespoke+data]
│     ⚠ targets healthcare/legal/salon; MISSING the professions that actually sign up
├─ Directory cluster (host-listing per profession)
│  └─ /services/:profession                   → [EXISTS, 6 rich + generated]
├─ Definitional / "what is"
│  ├─ What is a booking page/link?            → MISSING (only inside /help)
│  ├─ Glossary of booking/scheduling terms    → MISSING
│  └─ UPI/advance-payment for bookings        → partial (blog + /features/payments)
└─ Question / educational (blog)              → /blog/:slug                   [EXISTS ×84]
```

**Coverage ratio:** the map is **largely built** — hub, commercial, feature, industry, directory and question tiers all exist. The weak tier is **definitional/glossary** (0 dedicated pages; only help-desk articles).

### Findings

**1-A · The industry cluster targets the wrong professions.** → **Evidence:** 27 prerendered `/for` pages target astrologers, dentists, gynecologists, dermatologists, ENT, ophthalmologists, pediatricians, vets, salons, spa, lawyers, physios (`prerender.mjs:103-128`). But actual indexable host supply is **business-consultant (14), software-engineer (14), content-creator (4), marketing-strategist (3), career-coach, product-manager, UX-designer, startup-advisor** (prod `profiles`). There is **no `/for` page for software engineers, startup/career advisors, content creators, product/UX/designers, marketing strategists** — the people who actually onboard. Conversely, healthcare/salon `/for` pages and their `/services/:profession` directories will render **empty or near-empty host lists**, i.e. thin "doorway"-shaped pages Google may decline to index. → **Fix (P1):** build `/for` + `/services` pages for the real supply (see §6), and either enrich the empty-vertical pages with genuinely useful profession content or drop them from the sitemap until supply exists. → **Impact:** H. → **Effort:** M.

**1-B · `/services/:profession` content is thin vs `/for`.** → **Evidence:** `professionSeoContent.js` covers only **6 professions** with one intro paragraph + 5 FAQs each (`:5`), vs the rich bespoke `/for` pages. Generated professions get a generic template. → **Fix (P2):** expand the hand-tuned OVERRIDES for the professions with real supply; leave the generic generator for the long tail. → **Impact:** M. → **Effort:** M.

**1-C · No definitional/glossary tier.** → **Evidence:** content inventory found **no glossary, no "what is a booking page" hub page** outside `/help/docs`. These are the pages that win "what is…" and feed AI definitions. → **Fix (P1):** add a glossary + 3–4 definitional pages (see §6). → **Impact:** M. → **Effort:** M.

**1-D · Orphan/anchor-text checks need a live crawl.** → The internal-link graph uses discovery hubs (`/solutions`, `/compare`) that are prerendered so links land in static HTML (`prerender.mjs:79-82`) — good. But "pages >3 clicks from home", true orphans, and weak anchors ("click here"/"learn more") can only be confirmed on the live rendered graph. **[VERIFY LIVE]** — run Screaming Frog / Sitebulb against `https://meeticulous.com` and the sitemap. → **Impact:** M. → **Effort:** S (once a crawl is available).

---

## 4. Pillar 2 — Query fan-out (AI search)

For each money keyword, the sub-questions an AI engine researches before answering, mapped to a page/section (✅ = covered, ⚠ = partial, ❌ = missing).

### KW1 — "appointment booking software (India)"
| Sub-question | Mapped to |
|---|---|
| What is appointment booking software? | ✅ `/appointment-booking-software` (SoftwareApplication+FAQ, `:95,122`) |
| How much does it cost in India? | ✅ `/pricing` (Product+3 Offers, `Pricing.jsx:49`) |
| Does it support UPI / Indian payments? | ✅ `/features/payments` + llms.txt |
| Is there a free plan / commission? | ✅ `/pricing`, `/host-fees` |
| How do clients book without an app? | ✅ host/service prerender body + `/features/booking-pages` |
| Does it send WhatsApp reminders? | ✅ `/features/notifications` |
| Can I take payments before the appointment? | ⚠ blog + `/features/payments` (no single answer page) |
| Best appointment software for <profession>? | ⚠ `/for/*` (only for targeted verticals; see 1-A) |
| How is it different from Calendly? | ✅ `/lp/calendly-alternative`, `/compare` |

### KW2 — "Calendly alternative (India)"
| Sub-question | Mapped to |
|---|---|
| What's the best Calendly alternative in India? | ✅ `/lp/calendly-alternative` |
| Calendly alternative with payments/UPI? | ✅ `/lp/calendly-alternative` + `/features/payments` |
| Cheaper than Calendly? | ✅ `/pricing` |
| Calendly vs Meeticulous feature table? | ⚠ page exists but **no comparison/FAQ JSON-LD** (0-D/2-A) |
| Free Calendly alternative? | ✅ `/pricing` (Starter) |
| Calendly alternative for coaches/consultants? | ⚠ `/for/business-consultant` (not linked from the `/lp` page) |
| Does it integrate Google Calendar? | ✅ `/features/google-calendar` |
| Alternatives to Setmore/Acuity/Zoho/Topmate? | ✅ `/lp/*-alternative` ×5 |

### KW3 — "booking software for <profession>"
Covered for 27 verticals via `/for/*`, but **answer quality is high only where host supply exists**; for empty verticals the AI answer would cite a page with no real providers (see 1-A).

### Findings

**2-A · The 5 `/lp/*Alternative` pages are the best-targeted commercial pages and emit no schema.** (Same as 0-D.) These should carry `FAQPage` (they already show FAQs) and `SoftwareApplication`+`Offer`. → **Impact:** M · **Effort:** M · **P1**.

**2-B · Answer-first formatting is strong where prerendered.** → **Evidence:** bot-prerender bodies open with `<h1>` + a self-contained summary line and a visible FAQ section (`prerenderController.js:117-137,97-103`); `/for` pages emit `speakable` on `h1`+`#faq` (`seo.js:532`). This is textbook AEO. No fix. **Keep it.**

**2-C · No standalone `Review` structured data.** → **Evidence:** reviews appear as visible `<blockquote>` in the prerender body (`prerenderController.js:105-111`) and feed `aggregateRating`, but there is no `@type: Review` anywhere (schema agent, `seo.js`). With only 6 real reviews this is low-priority, but worth adding to host/service pages once review volume grows. → **Impact:** L · **Effort:** S · **P2**.

**2-D · "Collect payment before appointment" has no single answer page.** A high-intent AEO query with only scattered coverage. Candidate for a new page (see §6). → **P1**.

---

## 5. Pillar 3 — Backlink-worthiness & Pillar 4 — Digital PR

### Pillar 3 — "Would anyone link here if search engines didn't exist?"

**Linkable-asset inventory:**
- ✅ **Earnings calculator** — `/earnings-calculator` (`EarningsCalculator.jsx` + `lib/earningsCalc.js`). The one genuinely linkable interactive tool.
- ✅ `/wall-of-love`, `/moments`, `/changelog`, `/explore` (directory) — mild link magnets.
- ❌ **Missing:** glossary, free templates/downloads (e.g. "appointment reminder templates", "cancellation policy template"), other calculators (no-show cost, GST, pricing), generators (invoice, booking-link QR), original data/benchmark reports.

**Findings**

**3-A · Only one linkable tool.** → For an SEO strategy that depends on organic links (and the plan explicitly does, `seo-aeo-geo-plan.md`), a single calculator is thin. → **Fix (P1):** ship 2–3 tools that professionals share: **no-show cost calculator**, **GST-on-services calculator** (India-specific, high link value), **free cancellation-policy / reminder-message templates**, **booking-link QR generator**. → **Impact:** H (links + topical breadth) · **Effort:** M.

**3-B · Organization schema has no postal address / phone / legalName despite a real registered office.** → **Evidence:** the legal entity and NAP exist in prose — **Timewheel Internet Private Limited**, CIN `U62012OD2026PTC052654`, GSTIN `21AAMCT8270C1ZF`, registered office _Ground Floor, Holding No-55, Ward No-19, Natapada, Jajpur Road, Byasanagar, District Jajpur, Odisha – 755019, India_ (`Privacy.jsx:28-31,204`). But `organizationJsonLd`/`orgNode` (`seo.js:271-353`) and the homepage Organization (`Home.jsx:102-116`) carry only name/url/logo/sameAs — no `legalName`, `address`, or `contactPoint`. → **Fix (shipped, P1):** add `legalName` + `PostalAddress` + a support `contactPoint` to the central Organization schema (truthful — the company's own published details). → **Impact:** M (entity disambiguation, local/India trust, GEO) · **Effort:** S.

**3-C · Entity consistency is otherwise good.** sameAs (LinkedIn/Instagram/Facebook/X) is identical across `seo.js:262-267` and `Footer.jsx:29-35`. Author E-E-A-T is modelled (blog author → on-site host profile + external sameAs, `blogPosts.js:36-50`). No fix.

**3-D · Off-site profiles to claim (no code; action list for you).** Non-negotiable, India-weighted:
- Global: **Google Business Profile**, **Bing Places**, **LinkedIn Company** (exists), **Crunchbase**, **Product Hunt**, **G2**, **Capterra**, **GetApp/Software Advice**, **Trustpilot**.
- India-specific: **MCA/company listing** (already a real entity — leverage it), **IndiaMART**, **Justdial**, **Sulekha**, **YourStory / Inc42 / Entrackr startup directories**, **SaaSworthy**, **Techjockey** (India SaaS marketplace), **AppSumo** (if a deal fits). These are both citations and backlinks; claim + NAP-consistent with 3-B.

### Pillar 4 — Digital PR readiness

**4-A · No press/data page, no dataset, no embeddable chart.** → **Evidence:** content inventory found none. → **Fix (P1):** add a `/press` page (logo pack, boilerplate, founder bios, contact) and a lightweight public `/stats` page. → **Impact:** M · **Effort:** M.

**4-B · The dataset is too small for a credible data story — today.** → **Evidence:** 49 lifetime bookings (35 completed / 12 cancelled / 2 no-show), 6 reviews, 82 hosts. A "24% of appointments get cancelled" headline off 49 bookings is statistically meaningless and reputationally risky — **do not pitch it.** → **Honest recommendation:** instrument now, pitch later. Proposed angles + the exact query, each gated on a volume threshold:

| # | Headline (when data supports it) | Query (already runnable, re-run at threshold) | Outlet types | Threshold |
|---|---|---|---|---|
| 1 | _"The hidden cost of no-shows: what India's solo professionals lose every month"_ | `select count(*) filter (where status='no_show')::float/count(*) as no_show_rate, sum(vendor_amount) filter (where status='no_show') as lost_value from bookings` | India business/SMB press (YourStory, Inc42), finance verticals | ≥2,000 bookings |
| 2 | _"Which professions in India are fastest to get booked?"_ (time-to-first-booking by category) | `select primary_category, avg(first_booking_at - created_at) from profiles … group by 1` (requires a first-booking timestamp) | Creator-economy, freelancing press | ≥500 hosts across ≥10 categories |
| 3 | _"UPI vs cards: how India actually pays for appointments"_ (payment-method split, advance vs on-arrival) | aggregate `payments` by method + advance flag | Fintech press (Entrackr, Medianama), Razorpay co-marketing | ≥5,000 payments |

Until thresholds are met, the credible PR is **build-in-public** (already seeded: `docs/build-in-public-blog-series.md`, `blog-autopost` recap mode) — ship that, not data journalism.

---

## 6. Pillar 5 — SEO automation (Claude skills)

**Existing skills (strong "write" leg):** `blog-seo-optimizer` (optimise+score+PR a post), `blog-autopost` (unattended daily publish), `bas-seo-schema` (the AEO schema layer). The loop is missing **audit → plan → measure**.

**Proposed chain:**
```
seo-aeo-audit   → seo-topical-map   → blog-seo-optimizer   → seo-measure
 (this audit,       (keyword →          (EXISTS: write +        (GSC/Bing pull →
  repeatable)        topical map +       score + PR)             rank/CTR deltas →
                     fan-out → briefs)                          feed next cycle)
```

**Written in full (this PR):**
1. **`.claude/skills/seo-aeo-audit/SKILL.md`** — codifies this exact 6-pillar audit as a repeatable, evidence-gated pass (incl. the "derive crawler HTML from the prerender source when egress is blocked" technique and the real-reviews honesty check that caught P0-1).
2. **`.claude/skills/seo-topical-map/SKILL.md`** — takes a money keyword, builds the ideal topical map + per-keyword query fan-out, maps existing pages onto it, and emits ready-to-write page briefs (slug / role / target query / 5-line brief), reconciling targeting against **actual host supply** (the DB check that surfaced finding 1-A).

**Next (not written, by instruction — write 3rd/4th later):** `seo-measure` (GSC + Bing Webmaster API → impressions/CTR/position deltas per cluster → auto-open a "decay" issue), and optionally `seo-internal-link` (orphan + weak-anchor fixer from a crawl).

---

## 7. Access I don't have — what you must pull manually

- **Live rendered prod HTML & status codes** — egress is blocked here. Run: `curl -sL -A "Googlebot" https://meeticulous.com/` and a host/service URL; confirm the prerender shells actually serve (header `X-Prerender: true`), legal-page canonicals, and that the 5 newly-sitemapped `/for` pages return 200.
- **Core Web Vitals / Lighthouse** — `npx lighthouse https://meeticulous.com --preset=desktop` and mobile; the static hints (`index.html`) look good but LCP/INP/CLS need real measurement. **[VERIFY LIVE]**
- **Google Search Console + Bing Webmaster** — coverage/indexing, which `/for` + `/services` pages are "Crawled – not indexed" (expect the empty-supply verticals from 1-A), query/CTR data. The plan notes GSC submission was never confirmed (`seo-aeo-geo-plan.md:25`).
- **Backlink data (Ahrefs/Semrush)** — for Pillar 3 baseline and competitor gap.
- **A full site crawl (Screaming Frog/Sitebulb)** — for the orphan/click-depth/anchor-text items in 1-D and the h1 verifies in 0-F.
- **Decision on P0-1** — the real displayed review/testimonial count for the homepage `reviewCount`.

---

## 8. Priority list

### P0 — this week
- **P0-1 · Fix the homepage `reviewCount: 176` vs 6 real reviews** (0-C). _Needs your number_ — not auto-changed. Highest risk item.
- **P0-2 · Repoint `Organization.logo` off the 404** (0-A). **✅ shipped on this branch.**
- **P0-3 · Add the 5 missing `/for` pages to the sitemap** (0-B). **✅ shipped on this branch.**

### P1 — this month
- **P1-1 · Add JSON-LD (FAQPage + SoftwareApplication) to the 5 `/lp/*` pages** (0-D / 2-A).
- **P1-2 · Realign the industry cluster to actual supply** — build `/for` + `/services` for consultants(exists)/software-engineers/startup-&-career-advisors/content-creators/product-&-UX/marketing; demote empty verticals (1-A). _(See §9 briefs.)_
- **P1-3 · Enrich Organization schema with legalName + PostalAddress + contactPoint** (3-B). **✅ shipped on this branch.**
- **P1-4 · Ship 2–3 linkable tools** (no-show cost, GST, templates, QR) (3-A).
- **P1-5 · Definitional/glossary tier** (1-C) + "collect payment before appointment" page (2-D).
- **P1-6 · `/press` + `/stats` page; start instrumenting data-PR metrics** (4-A/4-B).
- **P1-7 · Claim the off-site profiles** (3-D).

### P2 — backlog
- P2-1 · `BreadcrumbList` in the bot-prerender shells (0-E).
- P2-2 · Verify single-h1 on About/HowItWorks (0-F).
- P2-3 · Standalone `Review` schema once review volume grows (2-C).
- P2-4 · Expand `/services/:profession` OVERRIDES content (1-B).
- P2-5 · Reconcile support email across schema/footer/legal (0-G).
- P2-6 · `seo-measure` + `seo-internal-link` skills (Pillar 5).

---

## 9. Missing pages to create

_Role = place in the topical map. Each brief is 5 lines: intent, angle, key sections, internal links, schema._

**1. `/for/consultants` → fix the slug mismatch for the #1 supply vertical** _(there are 14 consultant hosts; the page is `/for/business-consultant`)_
- Intent: commercial — "booking software for consultants India".
- Angle: 1:1 paid consults, advance payment over UPI, no back-and-forth.
- Sections: hero + answer line; pains (chasing payment, no-shows); how it works; pricing; FAQ.
- Links: `/pricing`, `/features/payments`, `/lp/calendly-alternative`, 2–3 consultant host profiles.
- Schema: `professionGraphJsonLd` (already available). _Add a 301 from `/for/consultants` → `/for/business-consultant` or vice-versa._

**2. `/for/software-engineers` (NEW — 14 real hosts, no page today)**
- Intent: commercial — "booking link for mentoring / mock interviews / code review".
- Angle: paid mentorship & mock-interview booking with UPI, calendar sync.
- Sections: use-cases (mentoring, interviews, consulting); payments; calendar; FAQ.
- Links: `/features/google-calendar`, `/features/payments`, `/pricing`, engineer host profiles.
- Schema: `professionGraphJsonLd`.

**3. `/for/career-coaches` (NEW)**
- Intent: commercial — "booking software for career coaches / resume reviewers".
- Angle: sessions + digital products (resume templates) in one link.
- Sections: coaching session booking; digital products; reminders; FAQ.
- Links: `/features/digital-products`, `/features/notifications`, `/pricing`.
- Schema: `professionGraphJsonLd`.

**4. `/for/content-creators` (NEW — Topmate's core audience; strong `/lp/topmate` tie-in)**
- Intent: commercial — "Topmate alternative for creators / paid 1:1s".
- Angle: monetise 1:1s, priority DMs, digital products with 0% commission on paid plans.
- Sections: creator use-cases; vs Topmate; payments; FAQ.
- Links: `/lp/topmate-vs-meeticulous`, `/features/digital-products`, `/pricing`.
- Schema: `professionGraphJsonLd`.

**5. `/tools/no-show-cost-calculator` (NEW linkable tool)**
- Intent: informational/linkable — "cost of no-shows calculator".
- Angle: input bookings/price/no-show% → rupees lost/month; CTA to reminders.
- Sections: calculator; what drives no-shows; how reminders cut them; FAQ.
- Links: `/features/notifications`, `/earnings-calculator`, relevant blog posts.
- Schema: `SoftwareApplication`/`WebApplication` + `FAQPage`.

**6. `/tools/gst-on-services-calculator` (NEW linkable tool — India-specific)**
- Intent: informational/linkable — "GST on professional services India calculator".
- Angle: compute GST on a service fee; answer "do I charge GST on consulting?".
- Sections: calculator; GST basics for solo pros; how BAS invoices GST; FAQ.
- Links: `/host-fees`, `/pricing`, GST blog posts.
- Schema: `WebApplication` + `FAQPage`.

**7. `/glossary` + `/glossary/:term` (NEW definitional tier)**
- Intent: definitional — "what is a booking page / booking link / double booking / buffer time".
- Angle: 30–50 crisp, answer-first term definitions (AEO/GEO fuel).
- Sections: A–Z index; per-term definition + example + related terms.
- Links: each term → the relevant `/features/*` page + hub.
- Schema: `DefinedTermSet` / `DefinedTerm` + `BreadcrumbList`.

**8. `/collect-payment-before-appointment` (NEW answer page)**
- Intent: commercial/informational — "how to take payment before an appointment (India)".
- Angle: advance payment / deposits over UPI, why it kills no-shows.
- Sections: answer-first summary; step-by-step; deposit vs full; FAQ.
- Links: `/features/payments`, no-show calculator (#5), `/pricing`.
- Schema: `HowTo` + `FAQPage`.

**9. `/press` (NEW)**
- Intent: PR/navigational — press kit.
- Angle: boilerplate, logo pack, founder bios, real entity (Timewheel Internet Pvt Ltd), contact.
- Sections: about; facts; assets; media contact.
- Links: `/about`, `/stats`, `/changelog`.
- Schema: `Organization` (with the new address/legalName) + `ContactPage`.

**10. `/stats` (NEW — groundwork for data PR)**
- Intent: linkable/transparency — live platform stats.
- Angle: hosts, categories, "built in India" — honest numbers, embeddable.
- Sections: headline counters; category breakdown chart (embeddable); methodology.
- Links: `/press`, `/explore`, `/wall-of-love`.
- Schema: `Dataset` (once numbers are PR-ready) + `WebPage`.

---

_End of audit. Code-only P0/P1 items shipped on this branch are listed in the PR summary; everything tagged **[VERIFY LIVE]** or "NEEDS YOU" requires access this environment doesn't have (see §7)._
