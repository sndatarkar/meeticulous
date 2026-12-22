# 13: SEO & AI visibility changelog

## 2026-12-22: Foundation pass, re-applied on release/2026-12

The first pass was written on a checkout 502 commits behind `main`. Every item was re-checked against `release/2026-12`; only what still held was applied.

### Applied
1. **Sitemap:** 5 live help docs added to `HELP_DOC_SLUGS` (`online-appointments-and-the-meeting-link`, `custom-domain`, `feature-overview`, `gst-invoices`, `deleting-your-account`).
2. **robots.txt:** AI search crawlers and model-training crawlers are now separate groups with the same rules. `anthropic-ai` added, matching `AI_BOT_RE` in `client/middleware.js`. Training stays allowed on public pages (founder, 2026-12-22).
3. **Noindex:** `ServiceBooking.jsx` and `AdminLogin.jsx` now set a title and `noindex,nofollow`.
4. **Attribution:** first touch now recognises organic search and AI referrers when there is no UTM or click id. Google counts only from the search host; the first version also matched `accounts.google.com`, which would have labelled direct signups that use Google sign-in as organic search.
5. **Copy:** Pro's 0% is qualified as appointment commission on the Topmate, Press, Stats and Architects pages. Descriptions shortened on Pricing, Press, Appointment booking software and the GST calculator.
6. **AI manifests:** missing hub pages in `llms.txt`; `llms-full.txt` in `ai-catalog.json` and `ard.json`.
7. **Guard:** `client/src/tests/seoFoundationAudit.test.js`.

### Not applied, and why
- **Extra robots.txt Disallows** (`/manage-booking/`, `/embed/`, `/invite/`, checkouts and others): those pages rely on noindex, and a Disallow hides it from Google. Commit 08797c64 removed two of these for that reason.
- **`DEFAULT_TITLE` sync:** the release already reads the title from the built shell.
- **Redirect-hop links on /compare pages:** already fixed on the release.
- **QR design playground:** unrelated to SEO.
- **"Thoughtfully bringing people together":** not an approved brand line (founder, 2026-12-22).
- **`route-inventory.csv`:** described the old route set.

### Live checks, 2026-12-22 (production, before this change shipped)
- 35 of 35 requests returned 200: Googlebot, bingbot, OAI-SearchBot, Claude-SearchBot and PerplexityBot user agents on `/`, `/pricing`, `/appointment-booking-software`, `/llms.txt`, `/llms-full.txt`, `/robots.txt` and `/sitemap.xml`. These were spoofed user agents from one Indian IP, so rules keyed on the crawlers' real IP ranges are not covered.
- `npm run og:check`: 106 cards and 2 fallbacks OK.

## 2026-12-22: Cal.com and TidyCal comparison pages

- New `/compare/cal-com-alternative` and `/compare/tidycal-alternative`, on one shared layout (`BookingToolComparison.jsx`). Registered in routes, prerender, share-card stamping, sitemap, `llms.txt` and the /compare hub.
- Sources read 2026-12-22: `cal.com/pricing`, `cal.com/apps/stripe`, `tidycal.com/pricing`, `help.tidycal.com/article/153-what-is-tidycal`. The other seven competitors' prices were re-read the same day and still match, so `CHECKED_AT` moved to 2026-12-22. Zoho's payment gateways come from `zoho.com/bookings/integrations.html`; its pricing page does not name them.
- Facts corrected: SimplyBook's free limit (10, not 50) and Starter's WhatsApp reminder period (14 days, not 2 months).

## 2026-12-22: Pro's 0% says "appointments" everywhere

- Landing pages, compare pages, checkout, share cards and page titles now say Pro's 0% is on appointments. Products, courses and memberships are 6% on Pro.
- `publicClaimsGuard.test.js` fails on any new unqualified claim. Blog posts are not covered yet.
- Compare pages take the rates from `STARTER_COMMISSION_PCT` and `PRO_COMMISSION_PCT`, not the pricing table's cell text.
- `/for` meta descriptions stay at or under 160 characters where the longer wording pushed them over.

## 2026-12-22: Blog posts say "appointments" too

- 7 posts in `blogPosts.js` now say Pro's 0% is on appointments. "The 0% commission bet" keeps its title; its body now also gives the 6% and 12% goods rates.
- `paid-appointment-booking-apps-india` said Starter gets 60 days of WhatsApp reminders; now 14.
- Live database: of 27 live posts, only `paid-appointment-booking-apps-india` carried these claims. `server/scripts/updateBlogCommissionCopy.js` fixes it with exact find/replace (dry run by default, `--apply` to write). Applied 2026-12-22 with the founder's OK; the production API serves the new wording.
- `publicClaimsGuard.test.js` now scans blog posts for this claim.

## 2026-12-22: GST calculator rates

- `/tools/gst-calculator` now offers 0%, 5%, 18% and 40%. The 56th GST Council meeting replaced the 5/12/18/28 slabs with 5% and 18% plus a 40% special rate from 22 September 2025 (PIB release 2163555, its FAQ 2163560). The 57th meeting (8 October 2026, PIB 2320934) changed no slabs.
- The FAQ and meta description name the new rates; `gstCalc.test.js` pins them.

## 2026-12-22: /features/courses and /features/memberships

- Two bespoke feature pages, each with a live demo: a course page that unlocks on enrolment, and the real member pass driven by a sample tier. Shared pieces (plan maths, quotes, FAQ, closing CTA) live in `goodsFeatureKit.jsx`. Tokens only; the brand-debt test passes with no raise.
- Every claim was checked in code and against live feature flags on 2026-12-22 (all on: course_purchase, community_memberships, membership_purchase, coupons, review_submission, route_sale_payouts). The file headers list the evidence and what is deliberately not claimed (progress tracking, certificates, video protection, members-only spaces, service discounts, listing on Explore).
- Registered in routes, `featureData.js` (prerender and OG stamping), sitemap, `llms.txt`, share cards and the Products menu ("Video courses", "Memberships").

## 2026-12-22: Retired blog redirects checked against Search Console

- Search Console holds data for meeticulous.com from 29 October 2026 only (53 days; 23 clicks and 2,459 impressions site-wide). In that window 2 of the 125 retired `/blog/*` URLs had impressions and none had a click.
- `/blog/booking-link-instagram-bio` (5 impressions, position 26, "booking link in bio") now goes to `/features/booking-pages`; `/blog/the-first-booking` (1 impression) now goes to `/blog/get-started-with-meeticulous`. Both stay 301.
- The other 117 that pointed at `/blog` stay there: no search data supports a closer target. Re-check once Search Console holds a few more months.

## 2026-12-22: First AI visibility baseline

- Ran all 36 saved questions on Google (with AI Overview) and Bing, signed out, India locale. Results: `ai-visibility-baseline-2026-12-22.csv` (72 rows) and the summary in `ai-visibility-baseline-2026-12-22.md`.
- Unbranded questions: Meeticulous appears in 0 of 33 on Google and 1 of 33 on Bing. Branded questions: named in all 3 on both engines.
- Wrong answers found: Google quotes a stale 4% goods rate and doesn't recognise the brand on DIG-03; Bing attaches Setmore's "Square, Stripe or PayPal" to Meeticulous.
- ChatGPT, Gemini and Claude were not run (sign-in needed, or the page stopped responding); add them on the next run.
- 23 Dec: added Gemini (all 36, temporary chats; branded 3 of 3 accurate, unbranded 0 of 33) and Claude (2 of 36, incognito; the tab then froze). ChatGPT not recorded: signed-in answers carried the account's own instructions.
