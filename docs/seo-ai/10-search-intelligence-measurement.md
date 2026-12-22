# 10 — Meeticulous Search Intelligence (Measurement & Reporting Framework)

**Prompt Bank:** `docs/seo-ai/ai-visibility-prompt-bank.json` (36 buyer-intent prompts across 12 categories)

---

## 1. Core Measurement Principles

1. **Never fabricate baselines or AI responses:** Only record observed outputs from actual prompt runs and real analytics exports.
2. **Separate Brand Mentions from Citations:** Being mentioned in prose is distinct from having a clickable `https://meeticulous.com/...` URL cited. Track both separately.
3. **Separate Crawler Activity from Recommendations:** Seeing `OAI-SearchBot` or `Claude-SearchBot` in server/edge logs proves crawlability, **not** that ChatGPT or Claude recommends Meeticulous.
4. **Tie Organic Visibility to Revenue:** Track the full funnel from discovery to first successful booking and Pro conversion without sending PII to marketing analytics.

---

## 2. Analytics & Telemetry Integration Audit (Codebase State)

| System | Codebase Status | Notes & Action Required |
|---|---|---|
| **PostHog** | **Integrated** (`client/src/services/analytics/`, `server` `posthog-node`) | Initializes at boot (`needsConsent: false`). Captures `captureAttribution()` (UTM, referrer, landing page) on first arrival (`App.jsx` line 647). |
| **Google Analytics 4 (GA4)** | **Consent-gated integration** (`VITE_GA4_MEASUREMENT_ID`) | Loaded only after marketing consent. Verify referral tracking for `chatgpt.com`, `perplexity.ai`, `claude.ai`, `gemini.google.com`, `bing.com`. |
| **Google Search Console (GSC)** | **Admin SEO backend ready** (`server/routes/seoRoutes.js`: `/api/admin/seo/gsc`, `/gsc/status`, `/gsc/sync`) | Requires live GSC OAuth/service credentials in Render env. If disconnected, export monthly CSVs (Queries, Pages, Indexing, Sitemaps). |
| **Bing Webmaster Tools** | **Not integrated in code** | Verify `https://meeticulous.com` in Bing Webmaster Tools, submit `https://meeticulous.com/sitemap.xml`, and export monthly search performance CSVs. |
| **Vercel / Cloudflare Edge Logs** | **External (Hosting)** | Monitor HTTP status distribution (200/301/404/403/5xx) segmented by `Googlebot`, `bingbot`, `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`. |

---

## 3. Monthly Prompt-Bank Testing Protocol

Run all 36 prompts in `docs/seo-ai/ai-visibility-prompt-bank.json` monthly (fresh incognito/non-personalized sessions, India locale) separately against:
- **ChatGPT** (with web search enabled)
- **Google Gemini**
- **Claude** (with web search enabled)
- **Google Search** (standard SERP + AI Overview presence)
- **Bing / Microsoft Copilot**

### Metrics Recorded per Run (CSV / Sheet Schema)
`run_date, engine, prompt_id, category, intent, brand_mentioned (bool), citation_present (bool), recommendation_position (1-N or null), cited_urls, competitors_mentioned, description_accuracy (1-3), pricing_accuracy (accurate|partial|wrong|omitted), notes`

### Organic Conversion Funnel Metrics (Privacy-Conscious)
`Discovery (Search / AI Referral)` → `Landing Page View` → `CTA Click (/become-a-host)` → `Host Signup` → `Profile Completed` → `First Active Service Published` → `First Paid Booking` → `Pro Subscription Conversion`

**Privacy rule:** Never pass guest phone numbers, emails, payment IDs, or booking notes to GA4, Meta Pixel, or Clarity.
