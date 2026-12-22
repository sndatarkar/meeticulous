# 03 — Robots.txt & Crawler Access Policy

**Source file:** `client/public/robots.txt`  
**Automated test:** `client/src/__tests__/llmsAndRobots.test.js` and `client/src/tests/seoFoundationAudit.test.js`  
**Official documentation verified on:** 2026-12-22

---

## 1. Crawler Classification & Verified Official Documentation

| Crawler / Token | Operator | Category | Official Behavior | Current Meeticulous Policy |
|---|---|---|---|---|
| `Googlebot` | Google | Traditional Search | Crawls and indexes pages for Google Search (executes JS). | **Allowed** on public routes; blocked on private/transactional paths (`*`). |
| `bingbot` | Microsoft | Traditional Search | Crawls and indexes pages for Bing & Copilot search grounding. | **Allowed** on public routes; blocked on private/transactional paths (`*`). |
| `OAI-SearchBot` | OpenAI | **AI Search / Citation** | Indexes public pages for ChatGPT Search links & citations. Independent of `GPTBot`. Respects `robots.txt` (~24h update lag). | **Allowed** on public routes; blocked on private/transactional paths. |
| `ChatGPT-User` | OpenAI | **AI User-Initiated Fetcher** | Fetches specific URLs live when requested by a user in ChatGPT. | **Allowed** on public routes; blocked on private/transactional paths. |
| `Claude-SearchBot` | Anthropic | **AI Search / Citation** | Indexes web content for Claude web search results. Independent of `ClaudeBot`. | **Allowed** on public routes; blocked on private/transactional paths. |
| `Claude-User` | Anthropic | **AI User-Initiated Fetcher** | Fetches specific pages on behalf of individual Claude users. | **Allowed** on public routes; blocked on private/transactional paths. |
| `PerplexityBot` / `Perplexity-User` | Perplexity | **AI Search / Citation** | Indexes and retrieves pages for Perplexity citations. | **Allowed** on public routes; blocked on private/transactional paths. |
| `GPTBot` | OpenAI | **Model Training** | Crawls content to train OpenAI foundation models. Blocking does **not** affect ChatGPT Search (`OAI-SearchBot`). | **Separated into Training group** (currently permitted on public pages, blocked on private paths). |
| `ClaudeBot` / `Claude-Web` | Anthropic | **Model Training** | Crawls content to train Anthropic models. Blocking does **not** affect Claude Search (`Claude-SearchBot`). | **Separated into Training group** (currently permitted on public pages, blocked on private paths). |
| `Google-Extended` | Google | **Control Token (Not a Crawler)** | Standalone robots control token (not a separate crawler). Controls whether content crawled by `Googlebot` may be used for Gemini/Vertex AI training and non-Search grounding. Does **not** affect Google Search indexing/ranking. | **Separated into Training/Control group** (currently permitted on public pages, blocked on private paths). |
| `Applebot-Extended` / `meta-externalagent` | Apple / Meta | **Model Training** | Controls Apple Intelligence / Meta AI training usage. | **Separated into Training group** (currently permitted on public pages, blocked on private paths). |

---

## 2. Why `robots.txt` Uses Three Explicit Groups

In the Robots Exclusion Protocol, **named `User-agent:` groups are NOT additive** — a bot matching a named group ignores the wildcard `*` group completely. Therefore:
1. **`User-agent: *`** sets the baseline rules for Googlebot, Bingbot, and all standard crawlers.
2. **AI Search & Retrieval Group** (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Perplexity-User`) explicitly repeats the full private-path `Disallow` set so AI search bots can index and cite public pages without touching dashboards, auth doors, checkout funnels, or guest tokens.
3. **AI Model-Training & Control-Token Group** (`GPTBot`, `ClaudeBot`, `Claude-Web`, `anthropic-ai`, `Google-Extended`, `Applebot-Extended`, `meta-externalagent`) is structurally separated so Meeticulous leadership can opt out of model training at any time (by changing that group to `Disallow: /`) **without** harming ChatGPT Search, Claude Search, Perplexity, or Google Search visibility. **Founder decision, 2026-12-22: keep training crawlers allowed on public pages.**

---

## 3. Protected Paths (Disallowed Across All Groups)

- **Admin & Staff:** `/admin`, `/super-dashboard`, `/backstage`
- **Host & Guest Private Areas:** `/dashboard`, `/user/`, `/vendor-register`, `/vendor/signup`, `/review/`
- **Authentication:** `/auth/`, `/login`, `/signup`, `/login-as-vendor`, `/forgot-password`, `/reset-password`
- **Transactional / Duplicate Funnels:** `/*/booking/`
- **Artboards:** `/og/`
- **Per-user community pages:** `/community/search`, `/community/saved`

**Not Disallowed on purpose:** `/manage-booking/`, `/host-lab`, `/presentation`, `/embed/`, `/invite/`, `/unsubscribe`, `/submit-review`, `/report-a-bug`, `/community/alerts`, `/community/new`, checkouts and `/enrolled`. Each carries its own noindex. A Disallow would stop Google fetching the page, so it would never see the noindex and could still index the bare URL (decided in commit 08797c64).

---

## 4. Edge Middleware & Hosting Verification

- **Vercel Edge Middleware (`client/middleware.js`):** Serves baked static HTML when available (`isBaked()`) to AI bots (`AI_BOT_RE`), falling back to Render `/prerender/*` server HTML for dynamic unbaked routes.
- **CDN / Firewall Reminder (Requires Production Check):** A `robots.txt` `Allow: /` directive does not override Cloudflare/Vercel WAF bot rules or Render rate limits. Verify periodically that `Googlebot`, `bingbot`, `OAI-SearchBot`, and `Claude-SearchBot` receive HTTP 200 (not 403/429) on `/`, `/pricing`, `/appointment-booking-software`, and `/sitemap.xml`.
