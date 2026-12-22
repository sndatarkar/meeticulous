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
`run_date, engine, model, prompt_id, category, intent, target_page, brand_mentioned (bool), citation_present (bool), target_cited (bool or blank), recommendation_position (1-N or blank), cited_urls, competitors_mentioned, description_accuracy (1-3), pricing_accuracy (accurate|partial|wrong|omitted), wrong_facts, notes`

### Running it
From `server/`: `node scripts/aiVisibilityRun.js` (add `--dry` first to see what will run). It asks every prompt to each engine that has a key in `server/.env` (`ANTHROPIC_API_KEY` = Claude, `OPENAI_API_KEY` = ChatGPT, `GEMINI_API_KEY` = Gemini), appends rows to `docs/seo-ai/baseline/YYYY-MM.csv`, keeps full answers in `YYYY-MM.answers.jsonl`, and scores answers that name Meeticulous against `docs/seo-ai/brand-facts.json`. It is resumable: rerun it after a failure and only missing rows run. Google AI Overviews and Copilot have no API, so add those rows by hand (engine `google-aio` / `copilot`). The run ends with the most-cited outside domains; copy the useful ones into `docs/seo-ai/outreach.csv`. Keep `brand-facts.json` in step with `client/src/data/plans.js`.

### Organic Conversion Funnel Metrics (Privacy-Conscious)
`Discovery (Search / AI Referral)` → `Landing Page View` → `CTA Click (/become-a-host)` → `Host Signup` → `Profile Completed` → `First Active Service Published` → `First Paid Booking` → `Pro Subscription Conversion`

**Privacy rule:** Never pass guest phone numbers, emails, payment IDs, or booking notes to GA4, Meta Pixel, or Clarity.
