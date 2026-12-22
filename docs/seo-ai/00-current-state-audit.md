# 00: Current state, SEO & AI visibility

Audited 2026-12-22 against release/2026-12.

## What is in place
- Build-time prerendering (`client/scripts/prerender.mjs`) with production guards.
- Edge middleware (`client/middleware.js`): real 404s, renames, and full HTML for AI crawlers.
- Dynamic sitemap index (`server/services/sitemapService.js`) with honest lastmod dates.
- One JSON-LD graph, built in `client/src/utils/seo.js` and mirrored in `server/controllers/prerenderController.js`, with parity tests.
- AI manifests: `llms.txt`, `llms-full.txt`, `ai-catalog.json`, `.well-known/ard.json`.
- Admin SEO audit engine (`server/services/seo/`).

## Findings
See `technical-issue-register.md` for status and `13-implementation-changelog.md` for what changed.

## Not checked
Search Console, Bing Webmaster Tools, edge logs and AI citation rates.
