# 02 — URL Architecture & Indexing Policy

## 1. Preferred Canonical URL Format

| Dimension | Standard | Enforcement Mechanism |
|---|---|---|
| **Protocol** | `https://` | HSTS (`max-age=31536000; includeSubDomains`) in `client/vercel.json` |
| **Hostname** | Apex `https://meeticulous.com` (non-www) | `308` permanent redirect `www.meeticulous.com/*` → `https://meeticulous.com/:path*` in `client/vercel.json` |
| **Trailing Slash** | No trailing slash except root `/` | `trimSlash()` in `client/src/utils/seo.js` and `server/services/sitemapService.js` |
| **Case** | Lowercase slugs | Enforced on reserved segments, username resolution, and static routes |
| **Query Parameters** | Stripped from canonicals (`utm_*`, `?ref=`, `?gift=`, `?dl=`) | `<Seo canonical={...}>` always uses clean path without query strings |
| **Catalog URLs** | Plural slug-only: `/:username/products/:slug`, `/:username/courses/:slug` | Edge `301` in `client/middleware.js` redirects legacy singular `/product/` & `/course/` and UUIDs in one hop |

---

## 2. Explicit Indexing Policy by Page Type

| Page Type | Route Pattern | Indexing Policy | Robots Directive | In Sitemap? | Enforcement Location |
|---|---|---|---|---|---|
| **Homepage** | `/` | **Index** | `index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1` | Yes (`sitemap-pages.xml`) | `Home.jsx` |
| **Core Product & Pricing** | `/appointment-booking-software`, `/pricing`, `/how-it-works`, `/host-fees`, `/become-a-host`, `/enterprise`, `/about` | **Index** | `index,follow` (default) | Yes (`sitemap-pages.xml`) | Respective pages + `sitemapService.js` |
| **Industry & Feature Pages** | `/solutions`, `/for/:profession`, `/features/:slug` | **Index** | `index,follow` | Yes (`sitemap-pages.xml`) | Respective pages + `sitemapService.js` |
| **Comparison Pages** | `/compare`, `/compare/:slug` | **Index** | `index,follow` | Yes (`sitemap-pages.xml`) | Respective pages + `sitemapService.js` |
| **Educational & Utility** | `/blog`, `/blog/:slug`, `/glossary/*`, `/templates`, `/tools/*`, `/help/docs/*`, `/changelog/*` | **Index** (published blogs only) | `index,follow` (unless `post.is_indexable === false`) | Yes (`sitemap-pages.xml` / `sitemap-blog.xml`) | `resolveBlogSeo`, `sitemapService.js` |
| **Profession Service Directory** | `/services/:profession` | **Conditional Index** | `index,follow` only when active profession has ≥ `MIN_REAL_HOSTS_TO_INDEX_PROFESSION` real hosts; else `noindex,follow` | Only when threshold met (`sitemap-professions.xml`) | `server/lib/professionIndexing.js`, `ProfessionServices.jsx`, `sitemapService.js` |
| **Public Host Profiles** | `/:username` | **Conditional Index** | `index,follow` iff `is_verified === true && !is_banned && is_indexable !== false && activeServices.length > 0`; else `noindex,follow` (or `noindex,nofollow` if explicitly de-indexed) | Only when all gates pass (`sitemap-hosts-N.xml`) | `resolveProfileSeo` (`seo.js`), `prerenderController.js`, `sitemapService.js` |
| **Public Service Pages** | `/:username/:serviceSlug` | **Conditional Index** | `index,follow` iff `service.is_active && service.is_indexable !== false && hostListable`; else `noindex,follow` / `noindex,nofollow` | Only when all gates pass (`sitemap-services-N.xml`) | `resolveServiceSeo` (`seo.js`), `sitemapService.js` |
| **Host Products / Courses / Membership** | `/:username/products/*`, `/:username/courses/*`, `/:username/membership` | **Conditional Index** | `catalogRobots(host, preview)` — requires verified, indexable host + active item + non-preview | Only when host is listed & item is active (`sitemap-hosts-N.xml`) | `seo.js`, `sitemapService.js` |
| **Community Spaces & Threads** | `/community/s/:key`, `/community/t/:slug`, `/community/p/:slug` | **Conditional Index** | Space requires ≥ 3 indexable threads (`spaceIndexable`); non-banned author; `community` flag enabled | Only when threshold met (`sitemap-community.xml`) | `server/services/community/indexable.js`, `sitemapService.js` |
| **Weekly Lists** | `/lists/:slug` | **Conditional Index** | Indexed only when ≥ 5 ranked hosts and `leaderboard` flag enabled | Only when threshold met (`sitemap-lists.xml`) | `server/services/lists/listSnapshots.js`, `sitemapService.js` |
| **Promo / Thin Pages** | `/opening`, `/inaugurators`, `/:username/badges`, `/agent-tithi`, `/community/team` | **Noindex** | `noindex,follow` | **No** | Tested in `seoUnbakedRoutes.test.js` |
| **Booking & Checkout Funnels** | `/:u/booking/:s`, `/:u/products/:s/checkout`, `/:u/courses/:s/checkout`, `/:u/courses/:s/enrolled`, `/:u/membership/:t/checkout` | **Noindex** (`/*/booking/` is also Disallowed) | `noindex,nofollow` | **No** | `ServiceBooking.jsx`, `ProductPurchase.jsx`, `CourseCheckout.jsx`, `CourseEnrolled.jsx`, `robots.txt` |
| **Guest Token & Private Utilities** | `/manage-booking/:token`, `/review/:id`, `/unsubscribe`, `/submit-review`, `/report-a-bug`, `/invite/:slug` | **Noindex only** (no Disallow, so Google can read the noindex) | `noindex,nofollow` | **No** | Page `<Seo>` |
| **Auth & Onboarding** | `/login`, `/login-as-vendor`, `/forgot-password`, `/reset-password`, `/vendor-register/*`, `/auth/*` | **Noindex + Disallow** | `noindex,nofollow` | **No** | Page `<Seo>` + `robots.txt` |
| **Host / Guest / Admin Dashboards** | `/dashboard/*`, `/user/*`, `/admin/*`, `/super-dashboard/*`, `/backstage` | **Noindex + Disallow + Auth-Gated** | `noindex,nofollow` | **No** | Route guards + `AdminLogin.jsx` + `robots.txt` |
| **Embeds & Prototypes** | `/embed/*`, `/host-lab/*`, `/presentation`, `/og/*` | **Noindex only** (`/og/` is Disallowed) | `X-Robots-Tag: noindex` and/or `noindex,nofollow` | **No** | `vercel.json`, `HostLab.jsx`, `Presentation.jsx`, `robots.txt` |
| **Error & Offline Pages** | `/400`–`/504`, `/offline`, `/maintenance`, `*` (404) | **Noindex** | `noindex, nofollow, noarchive` (and real HTTP 404 for unknown `/:username` via `middleware.js`) | **No** | `ErrorLayout.jsx`, `middleware.js` |

---

## 3. UGC Quality Evaluation Rules (No Word-Count-Only Gate)

User-generated pages are **never** gated by a naive word-count threshold alone. Eligibility requires:
1. **Verification & Trust:** `profiles.is_verified === true` and `profiles.is_banned === false`.
2. **Explicit Consent / Admin Override:** `profiles.is_indexable !== false` and `services.is_indexable !== false`.
3. **Publication & Availability:** `is_active === true` (and for profiles, at least 1 active bookable service so empty shells are never indexed).
4. **Cascade on De-index / Ban / Delete:** Setting `is_indexable = false` or banning a host immediately removes the host, their tabs, services, products, and courses from both the XML sitemap and indexable meta tags (and busts `sitemapCache`).
5. **PII Protection:** JSON-LD `Person` and `Service` nodes never expose phone numbers, private emails, street addresses, or guest booking data. Offline services expose only sanitized city names (`cityForSeo`).
