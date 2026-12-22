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
| SEO-08 | No Cal.com or TidyCal comparison | P1 | Fixed | "RidyCal" in the first draft: no such product found, ridycal.com does not resolve |
| SEO-09 | 119 of 125 retired /blog redirects go to /blog | P2 | Fixed | Search Console (29 Oct to 20 Dec 2026, the whole history it holds): only 2 retired URLs had impressions (6 in total, 0 clicks); both now point at closer pages. The other 117 stay on /blog |
| SEO-10 | Crawler access in production | P1 | Checked: 35 of 35 returned 200 | Confirm real crawler IPs in Vercel logs and Search Console |
| SEO-11 | 5 help docs missing from the sitemap | P0 | Fixed | None |
| SEO-12 | Redirect-hop links on /compare pages | P0 | Already fixed on release | None |
| SEO-13 | anthropic-ai missing from robots.txt | P1 | Fixed | None |
| SEO-14 | Organic and AI referrals not attributed | P1 | Fixed | Watch the first week of lead sources |
| SEO-15 | Long descriptions | P2 | Fixed | None |
| SEO-16 | "0% commission on Pro" without "appointments" on other pages (/for pages, landing data, share card titles) | P1 | Fixed | Blog posts fixed in the file; 1 live row waits for `updateBlogCommissionCopy.js --apply` |
| SEO-17 | First AI visibility baseline (36 prompts, 5 engines) | P2 | Open | Needs signed-in ChatGPT, Gemini and Copilot |
| SEO-18 | /compare said SimplyBook's free plan stops at 50 bookings; its pricing page says 10 | P1 | Fixed | None |
| SEO-19 | Five comparison pages, the reminders page and the home pricing card said Starter gets 2 months (60 days) of WhatsApp reminders | P1 | Fixed: 14 days, as in plans.js and proTaste.js | Booking-apps blog post fixed in the file; its live row waits for `updateBlogCommissionCopy.js --apply` |
| SEO-20 | Seven compare pages printed "0%, no monthly limit commission" because they reused a pricing-table cell | P1 | Fixed | None |
| SEO-21 | GST calculator offered the old 5/12/18/28 slabs | P1 | Fixed: 0/5/18/40, per the 56th GST Council (from 22 Sep 2025); the 57th (8 Oct 2026) changed no slabs | Tobacco keeps old rates until the compensation cess ends; not relevant to the calculator |
