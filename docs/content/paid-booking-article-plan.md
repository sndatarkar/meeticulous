# Paid appointment booking apps in India — article plan

Pillar article: `/blog/paid-appointment-booking-apps-india`. Written 2026-12-20, branch
`content/paid-appointment-booking-apps-india`, PR into `release/2026-12`.

## Founder decisions (2026-12-20)

- **Book A Sloth is left out.** Brand rule: no "sloth" / "Book A Sloth" anywhere. The article targets the
  same queries as `bookasloth.com/blog/best-appointment-booking-apps-india` but never names it. 12 apps are
  compared without it.
- **Published 20 Dec 2026** (founder, same day: seed now so it gets crawled), title keeps "(2027)". The blogs table must survive the 1 Jan 2027 DB reset, or the post is re-seeded. Seed with
  `--only` (never a full seed). Re-check prices on seed day.
- **Outbound links: 8–15** for this post only (overrides the 4-link cap in the blog keyword-tree rule),
  because each compared app needs its own pricing page as the source.
- Branch name as the brief asked: `content/paid-appointment-booking-apps-india`.

## How blog posts work in this repo (findings)

| Concern | Where | Notes |
|---|---|---|
| Authoring | `client/src/data/blogPosts.js` | Posts are JS data objects, newest first. Body = typed blocks (`p`, `h2`, `ul`, `ol`, `steps`, `quote`, `info`, `table`, `faq`, `img`). Inline `[label](href)` and `<b>`. |
| Publishing | `server/scripts/seedBlogs.js --only=<slug>` | Upserts into the live `blogs` table. **Never a full seed**: 10 live posts differ from the file. |
| Scheduling | API + `RelatedPosts.jsx` | A future `date` hides the post from the API and from Related reading until that day. |
| Rendering | `client/src/pages/BlogPost.jsx` | Hero, Key takeaways (`summary`), sticky "On this page" TOC from `h2`s (`blogHeadings.js`), AuthorCard after the first paragraph (founder posts), inline sign-up ad, share row on the canonical URL (`ShareRow`, never `window.location`). |
| Metadata | `utils/seo.js` `articleGraphJsonLd` | One `@graph`: WebSite, Organization, ImageObject, Person, BreadcrumbList, WebPage, BlogPosting, FAQPage (from `faq` blocks). `locale="en_IN"`, canonical, og/twitter via `Seo`. |
| Server HTML | `client/scripts/prerender.mjs` | Every published post is prerendered at build: intro, tables, FAQ text are in the initial HTML. Build fails if a published post has no `ogImage`. |
| OG images | `client/src/config/ogManifest.js` + `scripts/generateOgCards.mjs` | 1200×630 JPEG cards in `public/og/`. Older posts use PNGs in Supabase `images/blog-og/`. |
| Sitemap | server `sitemapController` (`/sitemap-blog.xml`) | Built from the DB. Automatic once seeded. |
| llms.txt | `client/scripts/llmsTxt.mjs` | Adds every published post at build. Automatic once seeded. |
| robots.txt | `client/public/robots.txt` | GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended allowed; Bingbot falls under `*` (allowed). No change needed. |
| RSS | none for the blog | Only `/changelog` has RSS (`changelogRss.mjs`). See "Not done" below. |
| Link graph | `client/src/data/blogClusters.js` | Every slug must be in `POST_TAGS`; no orphans (`blogClusters.test`, `relatedPosts.test`). |
| Author | `AUTHOR` in `blogPosts.js` → `/sndatarkar` | Byline + Person schema + AuthorCard ("Founder and CEO of Meeticulous"). Exists; no new author page needed. |

Conventions copied from `best-platform-to-sell-digital-products-india` (the last comparison post):
`author: "Shubham N Datarkar"`, `category: "Comparison"`, `icons` (3), `readMins`, `image: null`, `ogImage`,
`excerpt` ≤160 chars (doubles as meta description), `summary` (Key takeaways), date `Jan 1, 2027`.

## Framing: "paid appointment" (founder question, 2026-12-20)

"Paid appointment booking app" can read as "an app the host pays for". The post keeps the exact keyword in
the H1 but defines it in the first line ("an appointment your client pays for … several, including
Meeticulous, are free to start"), in the first Key takeaway, the excerpt ("Apps where clients pay by UPI
when they book"), a master-table column "Free to start with paid bookings", and an FAQ "Do I have to pay
to use a paid appointment booking app?".

## Taken from the DeepSeek draft (2026-12-20), after checking each point

- Meeticulous limits from `docs/help/whats-not-supported-yet.md`: single host, Google Calendar only, no
  mobile app, Zapier or public API, India-first. Linked to `/help/docs/whats-not-supported-yet`.
- Standard refund tiers (100% at 24 h+, 50% at 6–24 h, 0 under 6 h) from `docs/help/refunds-and-failed-payments.md`.
- FAQ "Is Zoho Bookings cheaper than Calendly in India?" (a brief keyword).

Not taken: Book A Sloth rows (brand rule); Cosmofeed as a separate app (it now routes to SuperProfile);
"WhatsApp reminders: Yes" for Meeticulous (not sending); DaySchedule in USD (Indians see ₹699 + GST);
Topmate at 12% (leaves out GST on its fee); Appointy at Growth price below 100 bookings; a "JAMA 24% → 14%"
reminder statistic we could not trace to a source.

## Components

Existing and reused: `DataTable` (filter box, `ScrollTable` for mobile, `scope="col"`), FAQ `<details>`
(keyboard-usable, answers in the DOM while closed), `info` callout, `BlogToc`, `AuthorCard`,
`BlogInlineAd`, `BlogAd`, `ShareRow`, `.mt-input` / `.mt-field`, `.mt-btn--onbrand`.

Added in this PR (smallest set that the brief needs):
- `table` rows: first cell is now `<th scope="row">`, and cells accept inline links (source links in tables).
- `calc` block → `components/blog/PaidBookingCostCalculator.jsx` (client-side, no storage; data and maths in
  `data/bookingAppCosts.js`, the same numbers as the static worked-example table).
- `itemList` block → a visible numbered jump list of the compared apps, and the same items as an
  `ItemList` node in the JSON-LD (`articleGraphJsonLd({ itemList })`).
- `cta` block → end-of-article call to action in maroon with `.mt-btn--onbrand`.

## Live pages worth linking (verified routes in `App.jsx` / `prerender.mjs`)

| Page | URL | Anchor idea |
|---|---|---|
| Payments feature | `/features/payments` | collect UPI payments at booking |
| Reminders feature | `/features/notifications` | appointment reminders |
| Online scheduling | `/features/online-scheduling` | online appointment scheduling |
| Booking pages | `/features/booking-pages` | your booking page |
| Google Calendar | `/features/google-calendar` | Google Calendar sync |
| Pricing | `/pricing` | Meeticulous pricing |
| Host fees | `/host-fees` | what Meeticulous charges, line by line |
| Booking software | `/appointment-booking-software` | appointment booking software |
| No-show calculator | `/tools/no-show-cost-calculator` | work out what no-shows cost you |
| GST calculator | `/tools/gst-calculator` | GST calculator |
| Earnings calculator | `/earnings-calculator` | earnings calculator |
| Compare: Calendly | `/compare/calendly-alternative` | Calendly alternative for India |
| Compare: Topmate | `/compare/topmate-alternative` | Topmate alternative |
| Compare: Zoho Bookings | `/compare/zoho-bookings-alternative` | Zoho Bookings alternative |
| Compare: Setmore | `/compare/setmore-alternative` | Setmore alternative |
| Compare: SimplyBook.me | `/compare/simplybook-alternative` | SimplyBook.me alternative |
| Professions | `/for/therapists`, `/for/doctors`, `/for/coaches`, `/for/tutors`, `/for/yoga-instructors`, `/for/fitness`, `/for/astrologers`, `/for/lawyers`, `/for/chartered-accountants`, `/for/business-consultant`, `/for/content-creators` | booking app for therapists, etc. |
| Sign-up | `/become-a-host` | start free |
| Live blog posts | `/blog/how-to-get-coaching-clients`, `/blog/how-to-start-online-yoga-classes`, `/blog/how-to-get-clients-as-a-consultant`, `/blog/how-to-get-clients-for-ca-firm` | — |

Not linkable (retired, 301 to `/blog`): `best-appointment-booking-apps-india`, `calendly-pricing-india`,
`calendly-upi-payments`, `topmate-commission`, `how-to-reduce-no-shows`, `advance-payment-for-appointments`.

## Meeticulous facts used (checked in the repo, 2026-12-20)

- Plans (`client/src/data/plans.js`, GST-inclusive): Starter ₹0 with **9%** commission per appointment;
  Pro ₹199/month or ₹1,199/year with **0%** commission on appointments.
- Guest pays a ₹10 Platform Fee (GST included) on appointments of ₹300 or more (`PLATFORM_FEE_*`).
- Updated 2026-12-25: Starter's 9% on appointments includes the payment charge, GST, TDS and TCS, with a PAN on
  file. On Pro appointments the actual gateway charge is passed through (`/host-fees` §2), and TDS 0.1% (194-O, PAN
  on file) and TCS 0.5% (only if GST-registered) are deducted and credited to the host.
- Payout: Razorpay Route to the host's Linked Account, held until about 24 hours after the session; KYC
  required (`/host-fees` §7).
- GST: Meeticulous issues a GST tax invoice for its own commission/fee; the host invoices their own service.
  **Meeticulous does not issue a GST invoice to the client for the host's fee.** Stated plainly in the article.
- **WhatsApp reminders: listed on both plans, but not sending in production today.** Read-only check on the
  live DB 2026-12-20: `notification_providers` = 0 rows, 0 WhatsApp messages logged in 30 days. Email
  reminders (24 h and 1 h) are live. The article says this honestly.

## TODO(human)

- [x] WhatsApp reminders: founder 2026-12-20 — "we send WhatsApp notifications, live by 1 Jan anyway". The article states them as on the pricing page (Pro every booking, Starter first 60 days). Live DB had 0 providers on 2026-12-20: make sure sending is on by 1 Jan.
- [ ] Time a real setup on each app (sign-up to first paid test booking). The article makes no setup-time claims.
- [ ] Count checkout steps on a phone for each app with a real test booking and capture screenshots.
      The flow section is written from the vendors' docs only, and says so.
- [ ] Re-check every price on seed day; update `checked_on` in `paid-booking-research.json`, the "Prices
      checked on" line, and `bookingAppCosts.js`.

## Not done (and why)

- **Blog RSS feed:** the site has none for the blog. Sitemap and llms.txt pick the post up automatically.
  A blog RSS is its own small feature; say the word and it gets its own PR.
- **Back-links and old-slug redirects** cannot ship before the post is seeded (they would point at a 404 for
  weeks). They are listed in "After seeding" and go in a follow-up PR.

## After seeding (follow-up PR)

1. Point the four retired redirects at the new post in `client/vercel.json`:
   `best-appointment-booking-apps-india`, `calendly-pricing-india`, `calendly-upi-payments`,
   `topmate-commission` → `/blog/paid-appointment-booking-apps-india`.
2. Back-links from: `/compare/calendly-alternative`, `/compare/topmate-alternative`,
   `/compare/zoho-bookings-alternative`, `/features/payments`, `/appointment-booking-software`.
3. Request indexing in Google Search Console and Bing Webmaster Tools.
