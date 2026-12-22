# 11 — SEO Quality Assurance & Automated Testing

## 1. Automated SEO Test Suites (Existing + New)

### Client Tests (`cd client && npx vitest run ...`)
| Test File | What It Validates |
|---|---|
| `src/tests/seoFoundationAudit.test.js` *(new)* | `index.html` has no hardcoded canonical/`og:url`; `robots.txt` blocks private paths and never Disallows a page that relies on noindex; non-indexable pages emit `noindex`; `STATIC_ROUTES` has zero private/auth routes and consistent slash format; `llms.txt` stays accurate to `plans.js`; `ai-visibility-prompt-bank.json` schema & ≥30 prompts. |
| `src/__tests__/llmsAndRobots.test.js` *(updated)* | `llms.txt` & `llms-full.txt` build generation, absolute links, `plans.js` price parity, and `robots.txt` separation of AI Search vs AI Training/Control groups with identical private-path protection. |
| `src/utils/__tests__/seo.test.js` | Unit tests for all title/description/canonical/robots/JSON-LD builders in `seo.js`. |
| `src/utils/__tests__/seoGraphParity.test.js` | Proves client `seo.js` and server `prerenderController.js` emit identical JSON-LD graphs. |
| `src/utils/__tests__/catalogSeo.test.js` | Product, course, membership, and profile tab metadata & schema validation. |
| `src/tests/homeSeoMeta.test.js` | Homepage title ≤ 60 chars, description 140–160 chars, search-term lead. |
| `src/tests/seoUnbakedRoutes.test.js` | `/how-it-works` & `/agents` baked+sitemapped, single H1, edge 301s, `noindex,follow` on thin/promo pages. |
| `src/components/common/__tests__/Seo.test.jsx` | `<Seo>` head tag injection, cleanup/restore on unmount, XSS-safe JSON-LD escaping. |
| `src/pages/for/__tests__/forSeoLength.test.js` | Profession landing page title/description length budgets. |

### Server Tests (`cd server && npm run test:unit`)
| Test File | What It Validates |
|---|---|
| `tests/unit/sitemapService.test.js` | Static, host, service, profession, blog, community, and list sitemap mappers & exclusion rules. |
| `tests/unit/sitemapXml.test.js` | Valid XML escaping, URLset/index structure, pagination. |
| `tests/unit/sitemapCache.test.js` | Cache hit/miss/TTL and invalidation on mutations. |
| `tests/unit/prerenderResolvers.test.js` & `prerenderGraphParity.test.js` | Bot-shell HTML metadata, canonicals, 301/404 statuses, and client/server JSON-LD parity. |
| `tests/unit/seo*.test.js` | Admin SEO audit crawler, parser, scoring engine, indexability rules, and GSC rules. |

---

## 2. Pre-Release & Post-Deploy Verification Checklist

1. **Automated Unit Gates:** Run client SEO Vitest suites + `npm run test:unit` on server + `npm run build:no-prerender` (and full `npm run build` in CI/Vercel).
2. **OG Image Verification:** Run `cd client && npm run og:check`.
3. **Live HTTP & Crawl Checks (Post-Deploy):**
   - `https://www.meeticulous.com/` → `308` → `https://meeticulous.com/`
   - `https://meeticulous.com/robots.txt` → `200`, valid directives, `Sitemap:` footer
   - `https://meeticulous.com/sitemap.xml` and child sitemaps → `200`, valid XML, zero 404/noindex URLs
   - `https://meeticulous.com/llms.txt` & `/llms-full.txt` → `200`, `text/plain` / markdown (not HTML shell)
   - `https://meeticulous.com/nonexistent-host-xyz-999` → real `404` + `X-Robots-Tag: noindex`
   - Rich Results Test on `/`, `/pricing`, `/compare/calendly-alternative`, `/for/coaches`, and a live verified host profile + service page.
