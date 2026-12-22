# 05 — Metadata & Canonical Policy

**Core Implementation:**
- Head manager: `client/src/components/common/Seo.jsx`
- Pure resolvers & templates: `client/src/utils/seo.js`
- Server bot-shell mirror: `server/controllers/prerenderController.js` & `server/services/seo/catalogSeo.js`
- Parity verification: `client/src/utils/__tests__/seoGraphParity.test.js` & `server/tests/unit/prerenderGraphParity.test.js`

---

## 1. Required Metadata on Every Indexable Public Page

Every indexable public page MUST emit:
1. **Unique `<title>`:** Target ≤ 60 characters; lead with primary topic/intent; never reuse the homepage title on inner routes.
2. **Unique `<meta name="description">`:** Target 140–160 characters; answer-first, factual, accurate to live pricing/features.
3. **Self-referencing `<link rel="canonical">`:** Absolute HTTPS apex URL (`https://meeticulous.com/...`), no trailing slash (except `/`), no query parameters.
4. **Explicit `<meta name="robots">`:** `index,follow` (or `index, follow, max-image-preview:large, max-snippet:-1` on flagship hubs); `noindex,nofollow` or `noindex,follow` on excluded/thin routes.
5. **Language declaration:** `<html lang="en">` in `client/index.html`, `og:locale="en_IN"`, and `inLanguage: "en-IN"` in JSON-LD graphs.
6. **Open Graph & Twitter/X Cards:** `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` (1200×630 verified via `npm run og:check`), `twitter:card="summary_large_image"`, `twitter:title`, `twitter:description`, `twitter:image`.

---

## 2. Dynamic Database-Driven Metadata Templates (`seo.js`)

| Route Type | Title Formula (≤ 60 chars progressive fit) | Description Formula (140–160 chars via `fitDescription`) | Canonical |
|---|---|---|---|
| **Host Profile** (`/:username`) | `{Name} — {Role} in {City} \| Meeticulous` (falls back progressively without truncating host name) | `{Name} is a {role} in {city}. {N} services from ₹{min} · {avg}★ ({count} reviews). {bio first sentence} Book online.` | `https://meeticulous.com/{username}` |
| **Service Page** (`/:username/:slug`) | `{Service} in {City} with {Name} \| Meeticulous` (city ONLY for `meeting_mode === 'offline'`) | `Book a {duration}-min {online/in-person} {Service} with {Name} for ₹{price}. {summary}` | `https://meeticulous.com/{username}/{slug}` |
| **Digital Product** (`/:u/products/:slug`) | `{Product} — {Type} by {Name}` | `{Type} by {Name}. {summary} {price/Free}, instant download.` | `https://meeticulous.com/{u}/products/{slug}` |
| **Course** (`/:u/courses/:slug`) | `{Course} — course by {Name}` | `{N} video lessons by {Name}. {description} {price/Free}, lifetime access.` | `https://meeticulous.com/{u}/courses/{slug}` |
| **Profile Tabs** (`/:u/products\|courses\|membership`) | `{Tab} by {Name} ({N})` or `{Program} — membership by {Name}` | Item count, starting price, top item names, and delivery/cancellation terms | `https://meeticulous.com/{u}/{tab}` |
| **Blog Post** (`/blog/:slug`) | `seo_title` or `{Headline} \| Meeticulous Blog` (drops suffix if > 60 chars) | `seo_description` or truncated excerpt (≤ 160 chars) | `https://meeticulous.com/blog/{slug}` |

Admin overrides (`seo_title`, `seo_description`, `og_title`, `og_description`, `seo_image`, `is_indexable`) take precedence when present, while **canonicals are always derived from the current live slug** so renamed hosts/items never split link equity.

---

## 3. Canonical Integrity Rules

- **Never hardcode `<link rel="canonical">` in `client/index.html`:** Because `index.html` is copied to `dist/spa-shell.html` as the SPA fallback, a static canonical there would poison every non-prerendered route with `canonical=/`.
- **Never canonicalize unrelated pages to `/`:** Every indexable page is self-canonical; duplicate or legacy variants (`www`, `/blogs/*`, `/lp/*`, `/features`, `/for`, `/:oldUsername`, `/:u/product/:id`) emit **HTTP 301/308 redirects** to the preferred URL.
- **Prerender Synchronization:** `client/scripts/prerender.mjs` waits for `document.title !== DEFAULT_TITLE` (read from the built shell, so it cannot drift) before capturing HTML, and `hoistSeoTags.mjs` moves all SEO tags to the top of `<head>`.
