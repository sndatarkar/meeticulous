# 12 — Ongoing SEO & AI Visibility Maintenance Runbook

## 1. Per-PR Engineering Checklist (Every Route or Pricing Change)

- [ ] **New top-level route in `App.jsx`:** Add its first segment to `client/src/config/reservedSegments.js` (and server reserved registry).
- [ ] **New public marketing route:** Add to `client/scripts/prerender.mjs` (`PRERENDER_ROUTES`), `server/services/sitemapService.js` (`STATIC_ROUTES`), and (if a core hub) `client/public/llms.txt`. Run `client/scripts/pageDates.mjs` to update `server/config/pageDates.json`.
- [ ] **New private / utility / checkout / preview route:** Render `<Seo title="..." robots="noindex,nofollow" />`. Do **not** also Disallow it in `robots.txt`: that hides the noindex from Google.
- [ ] **Pricing or plan change:** Update `client/src/data/plans.js` (matching DB migration), verify `llms.txt`, `Pricing.jsx`, and `/compare/*` pages, and run `llmsAndRobots.test.js` + `seoFoundationAudit.test.js`.
- [ ] **New blog post:** Ensure generated `og_image` exists before publishing (`prerender.mjs` fails prod builds if missing).

---

## 2. Weekly Maintenance (15 min)

1. Check Vercel production build logs for `prerender.mjs` warnings: confirm `skipped = 0`, `errorBaked = 0`, `schemaMissing = 0`, and `PRERENDER_BUILD_TOKEN` configured.
2. Check Google Search Console **Indexing → Pages** for sudden spikes in `404`, `Soft 404`, `Crawled - currently not indexed`, or `Blocked by robots.txt` on valid public URLs.
3. Check Admin SEO Dashboard (`/admin/seo`) for newly detected on-page or indexability issues.

---

## 3. Monthly Maintenance (60 min)

1. Run the 36-prompt benchmark in `docs/seo-ai/ai-visibility-prompt-bank.json` across ChatGPT, Gemini, Claude, Google Search, and Bing; log brand mention rate, citation rate, and pricing accuracy.
2. Review GA4 / PostHog referral traffic from `chatgpt.com`, `perplexity.ai`, `claude.ai`, `gemini.google.com`, `google.com`, and `bing.com`, mapped to host signup and first paid booking conversion.
3. Audit Vercel/Cloudflare edge logs for `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `Googlebot`, and `bingbot` HTTP status codes (confirm no accidental 403/429 blocks).
4. Review UGC indexing quality: verify no test/spam/empty host profiles appear in `sitemap-hosts-1.xml`.

---

## 4. Quarterly Maintenance

1. Re-verify all competitor pricing pages in `client/src/data/competitors.js` and bump `CHECKED_AT` / `CHECKED_LABEL`.
2. Re-verify official crawler documentation from OpenAI, Anthropic, and Google (`Google-Extended`) and confirm Meeticulous's training-crawler policy with leadership.
3. Audit legacy 301 redirects in `client/vercel.json` (especially legacy `/blog/*` → `/blog` entries) using GSC backlink & crawl data.
4. Refresh `last_verified` front-matter dates on reviewed help docs in `docs/help/*.md`.
