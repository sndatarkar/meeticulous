# Technical SEO & GEO issue register

Last updated: 2026-12-22. "Fixed" means in the code on release/2026-12, not yet live.

| ID | Issue | Severity | Status | Next step |
|---|---|---|---|---|
| SEO-01 | Stale prerender default title | P0 | Already fixed on release | None |
| SEO-02 | Private pages missing from robots.txt | - | Not a defect | They use noindex; a Disallow would hide it |
| SEO-03 | AI search and training crawlers in one group | P1 | Fixed | Training stays allowed (founder) |
| SEO-04 | No noindex on ServiceBooking and AdminLogin | P2 | Fixed | Both are also Disallowed, so this mainly fixes tab titles |
| SEO-05 | Pro 0% not qualified on Topmate, Press, Stats, Architects | P1 | Fixed | See SEO-16 |
| SEO-06 | Pricing description too long | P1 | Fixed | None |
| SEO-07 | Hub pages missing from llms.txt and manifests | P1 | Fixed | None |
| SEO-08 | No Cal.com or TidyCal comparison | P1 | Next PR | "RidyCal" in the first draft: no such product found, ridycal.com does not resolve |
| SEO-09 | 119 of 125 retired /blog redirects go to /blog | P2 | Open | Needs Search Console data |
| SEO-10 | Crawler access in production | P1 | Checked: 35 of 35 returned 200 | Confirm real crawler IPs in Vercel logs and Search Console |
| SEO-11 | 5 help docs missing from the sitemap | P0 | Fixed | None |
| SEO-12 | Redirect-hop links on /compare pages | P0 | Already fixed on release | None |
| SEO-13 | anthropic-ai missing from robots.txt | P1 | Fixed | None |
| SEO-14 | Organic and AI referrals not attributed | P1 | Fixed | Watch the first week of lead sources |
| SEO-15 | Long descriptions | P2 | Fixed | None |
| SEO-16 | "0% commission on Pro" without "appointments" on other pages (/for pages, landing data, share card titles) | P1 | Open | Copy pass of its own |
| SEO-17 | First AI visibility baseline (36 prompts, 5 engines) | P2 | Open | Needs signed-in ChatGPT, Gemini and Copilot |
