# 04 — XML Sitemap Strategy

**Implementation:** `server/routes/sitemapRoutes.js`, `server/controllers/sitemapController.js`, `server/services/sitemapService.js`, `server/utils/sitemapXml.js`, `server/utils/sitemapCache.js`  
**Public Entry Point:** `https://meeticulous.com/sitemap.xml` (proxied from Vercel to Render via `client/vercel.json` rewrites)

---

## 1. Sitemap Index Architecture

Meeticulous uses an **index-first, paginated XML sitemap architecture** designed to scale cleanly past 1M+ URLs (45,000 URLs per child sitemap, staying safely below Google's 50,000 URL / 50 MB limit):

| Child Sitemap | Contents | Source of Truth | `lastmod` Strategy |
|---|---|---|---|
| `/sitemap-pages.xml` | Static marketing, `/for/*`, `/features/*`, `/compare/*`, `/glossary/*`, `/help/docs/*`, `/changelog/*`, `/careers/*`, `/tools/*`, legal pages | `STATIC_ROUTES` in `sitemapService.js` | Honest per-page dates: `CHANGELOG_DATES`, help-doc `last_verified`, or `server/config/pageDates.json` (git-derived). Never `new Date()`. |
| `/sitemap-hosts-1.xml` (paginated) | Verified, non-banned, indexable host profiles (`/:username`) with ≥1 active service + active tabs (`products`, `courses`, `membership`) + active product/course detail URLs | `profiles`, `services`, `products`, `courses`, `community_membership_programs` | DB `updated_at` (`YYYY-MM-DD`). |
| `/sitemap-services-1.xml` (paginated) | Active, indexable service pages (`/:username/:serviceSlug`) whose host is also listable | `services` joined to `profiles` | DB `services.updated_at`. |
| `/sitemap-professions.xml` | `/services` hub + `/services/:profession` pages that are `status='active'` and meet `MIN_REAL_HOSTS_TO_INDEX_PROFESSION` | `service_categories` + `categories` + `realHostCountsByProfession()` | Newest `service_categories.updated_at`. |
| `/sitemap-blog.xml` | Published blog posts (`status='published'` AND `published_at <= NOW()`) | `blogs` | `updated_at || published_at`. |
| `/sitemap-community.xml` | Listed only when `community` flag is ON: `/community`, `/community/guidelines`, spaces with ≥3 indexable threads, indexable threads/posts (excluding banned authors) | `communityStore` | `last_activity_at`. |
| `/sitemap-lists.xml` | Listed only when `leaderboard` flag is ON: `/lists` + weekly lists with ≥5 ranked hosts | `listSnapshots.indexableLists()` | Snapshot `updated_at`. |

---

## 2. Strict Exclusion Guarantees

The sitemap system **never** includes:
- Private dashboards (`/dashboard/*`, `/user/*`, `/admin/*`, `/super-dashboard/*`, `/backstage`)
- Auth or onboarding routes (`/login`, `/signup`, `/vendor-register/*`)
- Transactional/checkout funnels (`/*/booking/*`, `/*/checkout`, `/*/enrolled`)
- Prototypes (`/host-lab`), embeds (`/embed/*`), or promo noindex pages (`/opening`, `/inaugurators`)
- Draft or future-scheduled blog posts
- Unverified, banned, noindexed, or zero-service host profiles
- Thin profession directories or thin community spaces below their indexing thresholds

---

## 3. Caching & Invalidation

- **In-memory cache:** `sitemapCache` caches both the structured DB snapshot (`__entries`) and rendered XML strings per path, invalidated on host verification, username rename, and service CRUD mutations.
- **CDN Edge Cache:** `Cache-Control: public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400` prevents origin cold-start 5xx errors from reaching Googlebot.
- **Build-Time Coupling:** `client/scripts/prerender.mjs` reads `/sitemap.xml` during production builds to enumerate `sitemap-hosts`, `sitemap-services`, and `sitemap-professions`, keeping prerendered static HTML in lockstep with sitemapped URLs.
