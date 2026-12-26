# Changelog — Meeticulous

> **Out-of-date prices.** Plan names, prices and commission rates in this document are historical and may be wrong today. Current pricing: [meeticulous.com/pricing](https://meeticulous.com/pricing) (source in code: `client/src/data/plans.js`).

The public, user-facing release notes live in `client/src/data/changelog.js` (rendered at /changelog). This file is the internal record: the same releases with the PRs behind every line, plus the older pre-renumbering notes kept below as history.

## Versioning and release names (approved 2026-12-20)

- **Release name** = one half-month cycle (1st–15th, 16th–end of month), named A→Z. 24 names a year, so A–Z lasts 13 months; the rule for the second series is still to be decided.
- **Minor version** = one release name (Agni 1.0, Brahmastra 1.1, Chakra 1.2, Dhanush 1.3). **Patch** = one production ship, or a tight cluster of ship days, inside it.
- **1.4.0** (2026-12-24) is a new minor inside the Dhanush half-month, at the founder's request for that ship.
- **2.0** is reserved for the 1 Jan 2027 public launch (Eklavya).
- **Date** = the day the change reached production (merge into `main`), not the day it merged into the release train.
- **Feature flags:** a flagged feature is listed from the release in which its flag was switched on (`feature_flags.updated_at`, read from the live DB on 2026-12-20). Features whose flag is still OFF are never listed publicly.
- Categories: New, Improved, Fixed, Deprecated, Security; only those with entries.

| | Name | | Name | | Name |
|---|---|---|---|---|---|
| A | Agni | J | Jatayu | S | Surya |
| B | Brahmastra | K | Kavach | T | Trishul |
| C | Chakra | L | Lakshya | U | Utkarsh |
| D | Dhanush | M | Meru | V | Vayu |
| E | Eklavya | N | Nandi | W | Waman |
| F | Falcon | O | Ojas | X | Xitij |
| G | Garuda | P | Pushpak | Y | Yamuna |
| H | Himalaya | Q | Qila | Z | Zorawar |
| I | Indra | R | Rudra | | |

### Calendar so far

| Version | Name | Prod date | Old public version(s) |
|---|---|---|---|
| 1.4.1 | Dhanush | 2026-12-25 | — |
| 1.4.0 | Dhanush | 2026-12-24 | — |
| 1.3.5 | Dhanush | 2026-12-23 | — |
| 1.3.4 | Dhanush | 2026-12-20 | — |
| 1.3.3 | Dhanush | 2026-12-19 | 2.6.0 |
| 1.3.2 | Dhanush | 2026-12-18 | 2.6.0 (part) |
| 1.3.1 | Dhanush | 2026-12-17 | 2.5.0 |
| 1.3.0 | Dhanush | 2026-12-16 | 2.4.0 |
| 1.2.3 | Chakra | 2026-12-11 → 12 | 2.2.0, 2.3.0 |
| 1.2.2 | Chakra | 2026-12-10 | — (missing) |
| 1.2.1 | Chakra | 2026-12-09 | — (missing) |
| 1.2.0 | Chakra | 2026-12-08 | 2.1.0 |
| 1.1.6 | Brahmastra | 2026-11-28 | — (missing; fees were listed under 2.1.0) |
| 1.1.5 | Brahmastra | 2026-11-27 | — (missing) |
| 1.1.4 | Brahmastra | 2026-11-26 | — (missing) |
| 1.1.3 | Brahmastra | 2026-11-24 → 25 | 2.0.0 |
| 1.1.2 | Brahmastra | 2026-11-21 | 1.7.0 (was dated Nov 23) |
| 1.1.1 | Brahmastra | 2026-11-19 | 1.6.0 |
| 1.1.0 | Brahmastra | 2026-11-18 | 1.5.0 |
| 1.0.3 | Agni | 2026-11-13 → 15 | 1.4.0 |
| 1.0.2 | Agni | 2026-11-09 → 12 | 1.2.1, 1.3.0 |
| 1.0.1 | Agni | 2026-11-02 → 04 | 1.1.0, 1.2.0 (was dated Nov 5) |
| 1.0.0 | Agni | 2026-10-30 → 11-01 | 1.0.0 |

Retired slugs redirect via `RENAMED_VERSIONS` in `changelog.js`. Old 1.0.0, 1.1.0, 1.2.0, 1.2.1, 1.3.0 and 1.4.0 URLs are reused and now show the new release with that number.

### Corrections made in the 2026-12-20 rewrite

- Removed claims for features that were off when announced: WhatsApp delivery of win-back/review/festival messages (no WhatsApp provider is connected; these went out by email from Nov 17), Pro per-service cancellation policies (`pro_cancellation_policy` still OFF), Tithi handling reschedules and cancellations (it reads status and resends emails), membership join "verifying your WhatsApp number" (the code is sent by email).
- Moved items to the date they reached production: Starter 9% / Pro 0% (Nov 28, not Dec 8), the Nov 21 items (were dated Nov 23), the Nov 4 items (were dated Nov 5), discount codes and memberships (flags switched on Nov 17, so Nov 18 not Nov 14).
- The old 2.0.0 "redesigned Today" pointed at the /host-lab prototype; the live Today changes are in 1.1.0 and 1.1.3.
- `docs/changelog-2.0.0-breakdown.md` is superseded: it presents flag-OFF features as live on purpose (marketing view).

### Needs confirmation

- Testimonials wall (#330) and booking caps (#332): migrations v3.212 / v3.213 not confirmed applied; left out.
- Goods commission invoice (#772): listed in 1.3.2, but the CA review is still open.
- Web push (#539): flag on 2026-12-08, listed in 1.2.1 (first ship after the PR).
- Flag `updated_at` is the LAST change, so a flag toggled more than once may have been on earlier than shown.
- Exact deploy-READY times on Vercel/Render were not checked; dates are merge-to-main dates.
- #371 merged although its own description said not to merge pending a withholding question.

## Releases (internal notes with PR references)

> Drafted from the PR history (778 merged PRs, Oct 29 – Dec 19 2026). "Flag OFF" remarks inside these notes reflect the flag at merge time; the live flag dates above decide where a feature appears publicly. Wording in `changelog.js` is the final public wording.

### Built, not live · Built, not live (do not announce)
- Product files up to 100 MB (`r2_product_files` OFF, no R2 keys) <!-- #941 -->
- Tithi’s own daily posts (`tithi_posts` OFF) <!-- #928 -->
- Tithi’s saved answers before the AI (`tithi_saved_answers` OFF) <!-- #966 #973 -->
- Explore relevance + trust ranking (`explore_ranker_v2` OFF) <!-- #737 -->
- Host webhooks for Pro (`host_webhooks` OFF) <!-- #740 -->
- Host signup that builds the page before sign-in (`onboarding_v2` not switched on) <!-- #819 #821 -->

### 1.4.1 — Dhanush · Dec 25 (#994)
**New**
- On the free Starter plan, our 9% on appointments now covers the payment charge, GST, TDS and TCS. You charge ₹1,000, you get ₹910, with your PAN on file. Without a PAN, a higher TDS applies and the extra comes off your payout. It applies to bookings made from this release on <!-- #981 #991 #982 -->
- Hosts whose profession doesn’t allow client reviews can turn guest reviews off in Settings. Nothing is deleted, and they can be turned back on <!-- #986 -->
- Tithi and Shubham have new Community profiles that say what each can help with, with a calendar of their posts <!-- #962 -->
- Blog articles now show how many readers picked each reaction <!-- #989 -->
**Improved**
- Redesigned the pricing page, with a full bill for a ₹1,000 appointment and a one-year comparison of Starter and Pro <!-- #969 #983 #991 -->
- All 36 profession pages now show both plans side by side, with Pro’s monthly price and the yearly charge below it <!-- #987 #992 -->
- Redesigned Refer & earn: see what you earn, follow each invite, and pick from three ready-made WhatsApp messages <!-- #993 #971 -->
- At login and checkout, a wrong code now shows the reason right under the boxes, and a correct one turns them green <!-- #968 #990 -->
- On phones, pop-up messages now appear at the top of the screen, clear of the buttons and keyboard <!-- #990 -->
- Badge rarity now comes from how many hosts hold the badge <!-- #967 -->
- Tithi now replies to greetings in 13 languages <!-- #963 -->
- Pricing, plan and fee pages, help articles and guides now agree on prices and fees <!-- #960 #961 #972 #982 #984 -->
**Fixed**
- Fixed the Pro card on the pricing page showing ₹1,199 a year while checkout charged the founding price of ₹899 <!-- #969 -->
- Fixed checkout adding +91 twice when a phone filled in the number with its country code <!-- #990 -->
- Fixed product pages leaving out buyers’ star ratings in the version search engines read <!-- #988 -->
- Fixed visitors seeing that a host was waiting for our approval <!-- #964 -->

### 1.4.0 — Dhanush · Dec 24 (#955)
**New**
- A guest’s memberships now appear as member passes in folders: Free, Monthly, Yearly and Past <!-- #915 -->
- Hosts can choose a pass style for their membership and a colour for each tier <!-- #917 -->
- Hosts can close their public page; buyers keep access to what they paid for <!-- #945 -->
- Added Security, Features, and Cancellations and refunds pages <!-- #931 -->
- Added a free-or-Pro guide and step-by-step drawings to the homepage <!-- #954 -->
- Added a GST credit note when a refunded booking had an invoice <!-- #934 -->
- Added a links page with live times for a free demo <!-- #914 -->
- Added a guide to Cal.com alternatives in India <!-- #946 -->
**Improved**
- Redesigned the homepage opening, the About page and the booking software page <!-- #944 #948 #950 #951 #954 -->
- Redesigned seven comparison pages: Calendly, Cal.com, Acuity, Setmore, SimplyBook.me, TidyCal and Zoho Bookings <!-- #922 #923 #924 #930 #932 #936 #939 #942 #953 -->
- When a guest cancels late, the host now receives the part of the price that is not refunded, after the usual deductions <!-- #927 -->
- Members-only posts in the Community have a new card that shows how to join <!-- #893 #916 -->
- Tithi now reads the whole post and thread before replying, and answers refund questions from the help articles <!-- #911 -->
- Tithi’s profile now shows her real posts and replies, and says clearly that she is an AI <!-- #938 #940 -->
- Members of a suspended host are told by email how to stop their payment <!-- #949 -->
- Membership refund wording now matches on every page, and hosts see a notice when their membership is not live yet <!-- #890 #891 -->
- Updated plan, reminder, payout and pricing details across public pages, help and the blog <!-- #897 #898 #899 #919 #921 #937 #952 -->
**Fixed**
- Fixed festival greetings and three other kinds of email to hosts and guests never being sent <!-- #933 -->
- Fixed membership tiers that nobody can join yet showing a price and an Unlock button <!-- #916 -->
- Fixed members not being told when Tithi replies to them <!-- #925 -->
**Security**
- Your account now belongs to whoever proves its email or phone; hosts are signed out on other devices once at their next Google or LinkedIn sign-in <!-- #905 -->
- Product downloads are now checked against the paid order <!-- #904 -->
- Live support chat now uses private channels <!-- #907 -->
- One-time codes no longer appear in our message logs <!-- #908 -->
**Internal, not in the public notes**
- Admin restyle, Dashboard, Finance, Sales Desk, Pipeline, feature switches, Memberships list <!-- #888 #889 #892 #894 #895 #900 #901 #902 #903 #910 #917 #929 #935 -->
- Browser table reads closed, one purchase per order (v3.274, v3.275) <!-- #896 -->; sign-in email changes by the super admin only <!-- #908 -->
- No automatic IP ban on a single request (already in the 1.2.3 notes) <!-- #906 -->; storage clean-up on account deletion <!-- #926 -->; production keys behind an approval <!-- #909 -->; Meta Graph v27.0 <!-- #943 -->; activation test defaults <!-- #913 -->; migration log <!-- #947 -->
- Reschedule fee: slot checked before charging, never charged twice (`reschedule_fee` OFF) <!-- #912 -->

### 1.3.5 — Dhanush · Dec 23 (#857, and the follow-up ship the same day)
**New**
- Added reviews to service, product and course pages, including reviews from enrolled course buyers <!-- #826 -->
- Added search to the Community, with topics and an audience filter in the new top bar <!-- #835 -->
- Added new menus across the public site, and phone navigation with a More sheet for hosts <!-- #835 #851 -->
- Added feature pages for courses and memberships, each with a demo <!-- #840 -->
- Added comparison pages for Cal.com and TidyCal <!-- #836 -->
- Added eight blog guides <!-- #847 -->
- Members can switch tier or billing period, change how they pay, or undo a cancellation <!-- The Collective PR, v3.272 -->
- Added two membership help articles, for hosts and members <!-- #873 -->
**Improved**
- Redesigned the Your page editor: live preview, LinkedIn connect, sheets on phones <!-- #827 -->
- Redesigned the homepage <!-- #850 --> and the Memberships page in the dashboard <!-- #826 -->
- Host pages have a compact header, and the bottom bar on phones has new icons <!-- #835 #861 #863 -->
- Service, product and course pages carry the host's own header <!-- #874 -->
- A host's badges page shows their profile card beside the badges <!-- #877 -->
- Redesigned the footer on host pages, in the host's colour <!-- #866 -->
- New loading animation (the ee line) across the site, in the host's colour on host pages; item pages keep the host's header while loading <!-- #881 -->
- Confirmation pop-ups: centred on desktop, bottom sheet on phones; destructive buttons in maroon <!-- #878 #879 -->
- Community posts with collaborators show each photo (two, then +N) and a clearer byline <!-- #872 -->
- The booking page has a bigger calendar and a shorter summary; the service name opens its page <!-- #862 -->
- Membership tiers can be published as live from the editor <!-- #826 -->
- Moving up a tier costs only the difference for the days left; hosts can archive a tier <!-- The Collective PR, v3.272 -->
- Public pages and blog posts say Pro's 0% commission is on appointments <!-- #837 #838 -->
- Updated 16 badge icons (v3.271 applied 2026-12-23) <!-- #856 #859 -->
**Fixed**
- Fixed the GST calculator offering old rates <!-- #839 -->
- Fixed public pages disagreeing on reminder times, the free WhatsApp reminder period, GST invoices and the founding price <!-- #836 #854 -->
- Fixed Intelligence page views always showing as not tracked <!-- #869 -->
- Fixed setup reminders not reaching hosts without a saved phone number <!-- #868 -->
- Fixed a membership tier being deletable while it still had members <!-- #875 -->
- Fixed the row action icons in the Services, Products and Courses lists shrinking or vanishing on laptops <!-- #880 -->
**Security**
- Google Analytics, Meta, Clarity and PostHog load only after consent; privacy page updated <!-- #848 #858 -->
**Internal, not in the public notes**
- Small fixes: course facts strip <!-- #864 --> · shorter menu text <!-- #865 --> · booking time-list scrollbar <!-- #867 --> · What's new panel height <!-- #870 --> · menu notch colour <!-- #871 --> · floating "Want a page like this?" pill removed <!-- #876 -->
- Contact opt-in default <!-- #849 --> · sale events counted once <!-- #852 --> · GA4 landing page <!-- #853 -->
- Internal team plan <!-- #828 --> · Claude token logging <!-- #832 --> · AI-visibility runner and baseline <!-- #843 #845 -->
- Search: sitemap, crawler groups, redirects, back-links, verdict wording, "Reviewed by" line removed <!-- #825 #834 #841 #842 #844 -->
- Docs <!-- #831 #833 #846 #855 --> · dependency updates <!-- #766 #804 -->

### 1.3.4 — Dhanush · Dec 20 (#824)
**New**
- Added a QR kit for hosts: three QR styles, countertop and visiting cards, SVG, PNG and print-ready PDF <!-- #820 -->
- Added topic tabs you can pin in the Community, with an audience filter (`community_v2` ON since Nov 17) <!-- #807 -->
- Added the road-trip changelog with release names, a What's new panel and an RSS feed <!-- #811 #814 #817 #818 -->
**Improved**
- New hosts see how to share their booking link first on Today, without empty number tiles <!-- #821 -->
- Added quick price choices for the first service <!-- #812 -->
- New hosts start on India time (IST) <!-- #808 -->
- Updated the app icon <!-- #809 -->
**Fixed**
- Fixed onboarding saying Google Calendar was connected when it was not <!-- #812 -->
**Internal, not in the public notes**
- Push campaign Pro conversions <!-- #810 #813 --> · Community trail removed on post pages <!-- #815 -->
- Free reminder trial is 14 days for a first booking from 1 Jan 2027, 60 before that <!-- #823 --> · paid booking apps article, dated 1 Jan 2027 <!-- #822 -->

### 1.3.3 — Dhanush · Dec 19 (#798, #803, #806)
**Improved**
- Social links and testimonials are now unlimited on every plan <!-- #791 -->
- Pro now keeps working for 3 days while a renewal payment is retried <!-- #793 -->
- Every plan limit message now links to Pro <!-- #794 -->
- Added branded preview cards when public pages are shared on WhatsApp, LinkedIn, Facebook and X <!-- #802 -->
- Improved the footer: one colour, profession pages included, a short footer on host pages <!-- #784 #786 -->
**Fixed**
- Fixed downloads of products that use a linked file URL <!-- #788 -->
- Fixed course and product checkout promising a GST invoice that is not issued <!-- #792 -->
- Fixed a course or product that has sold being deletable <!-- #796 -->
- Fixed guests not being told about a moved booking when they have no email <!-- #794 -->
- Fixed the dashboard showing Pro after it expired <!-- #794 -->
**Security**
- Guest phone numbers in host transactions stay hidden until shortly before the booking <!-- #793 -->

### 1.3.2 — Dhanush · Dec 18 (#781)
**New**
- Added one shared checkout for service bookings, products, courses, memberships and Pro <!-- #774 #775 #777 #778 #780 -->
- Added a commission tax invoice for product, course and membership sales <!-- #772 -->
- Added question-and-answer sections to Explore results and the services pages <!-- #768 -->
**Improved**
- Improved commission figures: pricing, dashboards and admin now show the same rates <!-- #769 -->
- Improved blog search: every word matches, related words count, and empty results suggest guides <!-- #770 #773 -->
- Improved the site footer with six columns and links to every Explore page <!-- #779 -->
**Fixed**
- Fixed 271 blog links that pointed at retired posts <!-- #765 -->

### 1.3.1 — Dhanush · Dec 17 (#757, #761, #763)
**New**
- Added one Explore page to search services, hosts, courses and products, with filters and suggestions <!-- #728 #729 #734 #738 #749 #755 -->
- Added public badge pages with a podium for the first hosts to earn each badge <!-- #750 -->
- Added a new blog list page with search and topics <!-- #751 -->
**Improved**
- Improved Explore: team picks are labelled, and Meeticulous's own listings are never picked <!-- #739 -->
- Improved blog loading on phones with right-sized images <!-- #746 -->
- Improved Tithi: answers from help articles before passing you to the team <!-- #748 #752 -->
- Improved marketing pages: integrations we have not built are marked Planned or removed <!-- #722 #724 #726 #743 -->
**Fixed**
- Fixed the phone keyboard hiding buttons and the tab bar, and forms lost on pull-to-refresh <!-- #756 -->
- Fixed names showing as "Dr." in greetings and emails <!-- #756 -->
**Security**
- Link previews no longer fetch private network addresses <!-- #731 -->

### 1.3.0 — Dhanush · Dec 16 (#717, #723)
**New**
- Added emails for a failed guest payment, a host page going live, new members-only posts and new members <!-- #713 -->
- Added a Pro offer page that Starter hosts see first when they click Upgrade <!-- #711 -->
- Added overviews, outcomes, included items and FAQs to course and product pages <!-- #718 #725 -->
**Improved**
- Improved community and festival emails with the new email design <!-- #709 -->
- Improved badge pages: Connect LinkedIn now links your account and returns you to the badge <!-- #712 -->
**Fixed**
- Fixed paying members being unable to open members-only posts or see their memberships <!-- #720 -->
- Fixed hosts being told their plan was paused when a renewal payment failed <!-- #710 -->
- Fixed unsubscribe having no effect on six community emails <!-- #709 -->
- Fixed the first membership payment being reported as a renewal <!-- #713 -->

### 1.3.0 (part) — Dhanush · Merged 2026-12-15 → prod 2026-12-16 (#699 on 12-15; rest via #717)
(Belongs to the 12-16 release, not 2.2.0. Listed for the next window's author.)
- Improved the GST tax invoice layout. <!-- #686 -->
- Added a new blog post page with verified comments and reactions. <!-- #688 -->
- Rupee amounts now use Indian digit grouping (₹1,00,000). <!-- #697 #698 -->
- Booking page opens with a compact header so the calendar is visible; shared slot links no longer stall on the calendar. <!-- #694 #702 -->
- Sticky price and buy bar on product and course pages; compact service cards in the dashboard. <!-- #692 #691 -->
- Fixed floating buttons covering content on phones. <!-- #690 -->
- Fixed course access when only the payment webhook arrives. <!-- #685 -->
- Fixed hosts' Google connection being dropped after reconnecting. <!-- #700 #708 -->
- New email design for 77 emails. <!-- #696 #703 #705 #706 -->
- Fixed TDS/TCS amounts set at booking being lost when payment is captured. <!-- #699 -->

### 1.2.3 — Chakra · Ships of 2026-12-11 → 12-12 (#670 #672 #676 #679 #681) — matches public 2.2.0
**New**
- Added member passes: each membership tier has a pass, its own page, a checkout with yearly billing and a member number. <!-- #668 -->
- Added a join sheet so guests subscribe to a membership from the host's page after a one-time code. <!-- #625 -->
- Added a new course page and checkout with delivery options, a compare-at price and course promo codes. <!-- #646 #661 -->
- Added richer product pages: included items, previews, FAQs, product discount codes, verified reviews and a Downloads library for buyers. <!-- #671 -->
- Added a public Report a bug page. <!-- #643 -->
**Improved**
- Changed commission on products, courses and memberships to all-in (Starter 12%, Pro 6%): gateway fee, GST on commission and TDS/TCS come out of it. Paid goods now require completed KYC. <!-- #663 #662 #664 -->
- Host payout balance now includes product, course and membership earnings. <!-- #628 #630 -->
- Notifications are grouped by day; toasts are restyled. <!-- #647 #645 -->
- Improved homepage load (responsive images, font preload). <!-- #675 #678 #680 #673 -->
**Fixed**
- Fixed membership access staying open after a full refund or a failed renewal's grace period. <!-- #650 #651 -->
- Fixed disputed product, course and membership sales being counted as payable. <!-- #632 -->
- Fixed the booking code screen naming WhatsApp when the code was sent by email. <!-- #640 -->
**Security**
- An IP is now blocked only after repeated attack patterns, not a single hit. <!-- #638 -->

### 1.2.2 — Chakra · Ships of 2026-12-10 (#585 #613 #616 #622)
**Improved**
- Improved all five public profile tabs and the service page: new sidebar, host card, sticky navigation and a mobile booking screen. <!-- #600 #601 #618 #619 #620 #621 -->
- Added page transitions on the public site and swipe-to-close sheets on phones; the site can be installed to the home screen. <!-- #605 #597 -->
- Homepage loads ~0.25 MB of images instead of 9.5 MB; text no longer jumps when fonts load. <!-- #609 #617 -->
- Open slots now show in soft rose; marigold marks highlights only. <!-- #615 -->
- Community posts: Book now and slot tiles open the booking page, and a slot skips straight to details. <!-- #591 -->
**Fixed**
- Fixed bookings created without a Google Meet link after a host signed in again. <!-- #590 -->
- Fixed login codes not arriving when the primary email provider hit its daily limit. <!-- #592 -->
- Fixed star ratings counting seeded sample reviews; only real reviews and consented testimonials are shown. <!-- #589 #604 -->

### 1.2.1 — Chakra · Ship of 2026-12-09 (#556 #557 #584)
**New**
- Added host support notifications: hosts get a bell alert and email when the team replies or resolves their request. <!-- #559 -->
- Added support topics, ratings after a request is resolved, expected reply times, and a Reopen button. <!-- #560 #576 #582 -->
- Added a Meeticulous app icon for browser tabs and home-screen installs. <!-- #544 -->
**Improved**
- Improved error pages: every 404/403 uses the branded page, and signed-in screens show a real "no access" page. <!-- #571 #572 #573 -->
- Improved contrast and keyboard navigation on public pages (skip link, visible focus ring). <!-- #548 #549 -->
- Sign-up with Google or LinkedIn now keeps the username you claimed and your Go Pro choice. <!-- #551 -->
- /support now redirects to Help (or dashboard chat for hosts). <!-- #557 #559 -->
**Fixed**
- Fixed new hosts being unable to publish a first service whose title another host had used. <!-- #552 -->
- Fixed the onboarding preview not showing the default cover and mascot. <!-- #552 -->
- Fixed Tithi forgetting earlier messages in a chat and losing hand-offs to the team. <!-- #538 -->

### 1.2.0 — Chakra · Ship of 2026-12-08 (prod 12-08, #489 #492 #509 #513 #523; #532 #543 late 12-08 UTC / 12-09 IST)
**New**
- Added an inline booking widget: hosts paste one snippet (or install the WordPress plugin) to show their booking page on their own site. <!-- #523 #536 -->
- Added badges for business email, tenure, a featured testimonial and five-star reviews, with a Grow > Badges tab that shows progress toward each. <!-- #520 #533 -->
**Improved**
- Improved the product checkout: pick your state from a searchable list, see your billing address on the GST invoice, and see the Platform Fee and its GST on separate lines. <!-- #494 #496 -->
- Improved emails: all templates share one design with Help, Privacy, Terms and Refunds links in the footer. <!-- #511 #508 -->
- Improved pricing pages so every page states the same plans and fees. <!-- #491 #528 -->
- Improved onboarding: the username check now agrees with what can be saved, one question per screen. <!-- #503 -->
- Logged-in visitors can now open the homepage; an Open App button takes them to their dashboard. <!-- #498 #505 -->
- Booking cancellations now record who cancelled. <!-- #524 -->
**Fixed**
- Fixed new sign-ups failing at account creation. <!-- #489 -->
- Fixed the review dialog not opening for guests on mobile. <!-- #486 -->
- Fixed paid bookings showing "Free to cancel". <!-- #488 -->
**Security**
- Fixed a phone-number access issue and tightened billing and payout checks before launch. <!-- #488 -->
- Authenticator apps now show "Meeticulous" as the issuer for admin two-factor codes. <!-- #501 -->

### 1.1.6 — Brahmastra · 2026-11-28
**New**
- Added a redesigned guest area: next session up front, Upcoming/Past/Cancelled bookings, and one page per booking with every action. <!-- #466 -->
- Added cookie settings with Customize, Reject and Accept and separate Analytics and Marketing choices. <!-- #476 -->
**Improved**
- Changed the Platform Fee to ₹10 including GST, with no fee on appointments under ₹300 or on products and courses. <!-- #474 -->
- Changed commission: Starter 9% on appointments and 12% on products and courses; Pro 0% on appointments. <!-- #474 #477 -->
- Improved Tithi to reply to @mentions in any reply thread and hand off requests it can't help with to the team. <!-- #480 -->
- Improved the pricing section on the home page: Starter is shown again under Pro. <!-- #481 -->
- Improved the account menu: cover and photo header, compact rows, fits short screens. <!-- #472 -->
**Security**
- Changed Meta Pixel to load only after a visitor allows Marketing cookies. <!-- #476 -->
<!-- Pro 3%-above-₹25k rule and gating changes in #474: confirm wording before announcing; commission later replaced (all-in, Dec 12). -->

### 1.1.5 — Brahmastra · 2026-11-27
**New**
- Added Products, Courses and Membership tabs to public host pages, each with its own link. <!-- #462 -->
**Improved**
- Improved service cards to show "You'll get ₹X" after commission. <!-- #461 -->
- Improved product and course links to readable addresses (`/name/products/slug`, `/name/courses/slug`). <!-- #468 -->
- Improved dashboard layout on phones: one metric per row and no clipped labels. <!-- #467 -->
**Fixed**
- Fixed adding a new service or course from the Catalog doing nothing. <!-- #461 -->
- Fixed the bottom tab bar being hidden behind pinned page buttons on phones. <!-- #463 -->
- Fixed a white strip on the right edge of the dashboard on phones. <!-- #467 -->

### 1.1.4 — Brahmastra · 2026-11-26
**New**
- Added time off for part of a day with a private reason; guests can no longer book inside it. <!-- #452 -->
- Added a "Your page" editor in Grow with a phone preview and a share kit (copy link, WhatsApp, QR code). <!-- #446 -->
**Improved**
- Improved the host dashboard with a new look: one highlight band per page, larger type and borderless cards. <!-- #439 -->
- Improved Schedule: tap a day to edit hours in a sheet, see your week at a glance, and pick days off on a calendar. <!-- #442 -->
- Improved Bookings: the next booking up top, payment status on every row, search and a filter sheet. <!-- #443 -->
- Improved Clients: contact-style rows, win-back suggestions and a client profile with one-tap Message, Call and Email. <!-- #445 -->
- Improved Money: balance first, a payout timeline grouped by bank deposit, and a per-payment breakdown of commission, fees and tax. <!-- #449 -->
- Improved Insights: Overview, Revenue, Audience and Demand are now tabs on one page. <!-- #450 -->
- Improved Settings: one grouped list for Account, Notifications, Integrations, Plan & billing and Verification. <!-- #451 -->
- Improved Catalog: everything you sell in one list with type tabs, your own order and the price guests pay; coupons are now called Discounts. <!-- #453 -->
- Improved the earnings calculator and pricing cards. <!-- #441 #447 #448 -->
**Fixed**
- Fixed pull-to-refresh on the host dashboard triggering mid-page on phones. <!-- #438 -->

### 1.1.3 — Brahmastra · 2026-11-24 → 2026-11-25
**New**
- Added a Connected calendars card on Availability: connect Google Calendar; Apple and Outlook marked as coming soon. <!-- #427 -->
**Improved**
- Improved the Bookings page with filterable stat cards, iconed status pills and appointment cards on phones. <!-- #424 #418 -->
- Improved Availability on phones: one card per day for hours, and Booking rules and Daily limits cards with −/+ steppers. <!-- #432 -->
- Improved dropdowns site-wide: one branded picker, with a searchable state list for billing. <!-- #421 -->
- Improved Today: free-plan hosts see a Pro offer, a bookings-by-source chart, and Meet/WhatsApp buttons on bookings. <!-- #429 -->

### 1.1.2 — Brahmastra · 2026-11-21
**Improved**
- Improved the booking time step: service details on the left, calendar and times on the right; one column on phones. <!-- #414 -->
- Improved the host profile card, grid cards and community feed. <!-- #415 -->
- Improved form fields site-wide: label above, single bottom border, no grey pill outline. <!-- #411 #413 -->
<!-- Collaborators (#412) behind OFF flag — do not announce. -->

### 1.1.1 — Brahmastra · 2026-11-19
**Improved**
- Improved dashboard headings and figures so numbers line up across every section. <!-- #396 #398 #401 -->
<!-- Community feed rebuild (#402): confirm flag before announcing. Prorated membership upgrades (#404) behind OFF flag. -->

### 1.1.0 — Brahmastra · 2026-11-18
**New**
- Added a redesigned host dashboard: Today, Bookings, Catalog, Clients, Money, Schedule, Grow and Settings now run on one new layout with your real data. <!-- #368 #369 #381 #385 #387 #392 -->
- Added Insights for hosts: Overview, Revenue, Audience and Demand views, plus Community Activity, Answer and Spaces. <!-- #394 #397 #399 #400 -->
**Improved**
- Improved the host profile header: a text tab rail on desktop and a photo drawer with a bottom tab bar on phones. <!-- #384 -->
- Improved the profession pages with new hero images and corrected colour palettes. <!-- #362 -->
- Improved the guest console styling to match the host dashboard. <!-- #364 -->
**Fixed**
- Fixed the About page crashing on load. <!-- #362 -->
- Fixed opening a client from a booking showing "not found". <!-- #392 -->
**Security**
- Pinned the search path on the last database function that lacked it. <!-- #375 -->
<!-- Not announced: memberships (#365) and Intelligence event store (#366 #367 #371) ship behind OFF flags; weekly recap fix (#363) only matters once recaps were enabled on Dec 9. -->

### 1.0.3 — Agni · Nov 13 – Nov 15 — Dashboard insights and clearer bookings
**New**
- Added the cancellation and refund terms at checkout, before guests pay. <!-- #311 -->
- Added a plan comparison, commission-paid meter and profile view counts to the dashboard. <!-- #272 #308 #347 -->
- Added a views-to-bookings funnel for Pro hosts. <!-- #309 -->
- Added a way to report a completed session that didn't happen. <!-- #345 -->
- Added your account manager's card to the dashboard. <!-- #341 -->
- Added Tithi answers about your own bookings, refunds and payouts, and resending confirmations and invoices on request. <!-- #307 — confirm bot_tool_loop ON -->
**Improved**
- Improved the booking confirmation email, which now shows the cancellation terms; free bookings no longer show an invoice line. <!-- #329 #337 -->
- Improved the dashboard sidebar: one column, with money pages grouped together. <!-- #340 -->
- Improved dashboard stat cards and setup progress. <!-- #353 -->
- Improved public page load times under traffic spikes. <!-- #331 -->
**Fixed**
- Fixed Tithi replies only appearing after a refresh; they now show within seconds. <!-- #339 #357 -->
- Fixed dead links and wheel scrolling in the guest area. <!-- #338 -->
- Fixed the phone field resetting on the profile page. <!-- #339 -->

(Excluded as not live at ship: lifecycle email tracks + WhatsApp #197–#212, community #124…#318, coupons #274/#281, Pro cancellation presets #310/#314, courses #334, paid booking before KYC #258, admin session revocation #267. Testimonials #330 and booking caps #332 held until migrations confirmed.)

### 1.0.2 — Agni · Nov 9 – Nov 12 — Faster support, one login, safer data
**New**
- Added a single login page for hosts and guests. <!-- #215 -->
- Added a bottom tab bar and pull-to-refresh to the host and guest dashboards on mobile. <!-- #228 #230 #275 -->
- Added a go-live checklist to the dashboard home. <!-- #284 -->
- Added a KYC prompt on every dashboard page, including how much money is waiting for you. <!-- #268 #269 #283 -->
- Added booking counts and a free-intro button to public profiles. <!-- #237 -->
**Improved**
- Improved one-time codes: they now go into separate digit boxes. <!-- #187 -->
- Improved the booking time step with time-of-day groups. <!-- #199 #209 #290 -->
- Improved the Settings page. <!-- #203 #207 #210 -->
- Improved support: the team is alerted when a chat waits too long. <!-- #176-#179 -->
**Fixed**
- Fixed opted-out contacts being re-subscribed. <!-- #171 -->
- Fixed a rare duplicate payout transfer. <!-- #171 -->
- Fixed booking lists showing the other party's contact details. <!-- #261 -->
**Security**
- Locked down public access to profile data, enforced a Content Security Policy, and rate-limited public forms and OTP. <!-- #263 #264 #266 #270 #280 -->
- Updated server dependencies with known vulnerabilities. <!-- #260 #271 -->
- Matured earnings are now held until KYC is approved. <!-- #273 -->

### 1.0.1 — Agni · Nov 2 – Nov 4 — New design and plan perks
**New**
- Added Pro pricing in US dollars for visitors outside India. <!-- #79 -->
- Added a 60-day reminder trial: Starter hosts get WhatsApp reminders and reschedule alerts for 60 days from their first confirmed booking, with a countdown on the dashboard. <!-- #109 #350 -->
- Added a founding-price offer for the first 100 Pro hosts, with spots left shown on pricing and upgrade pages. <!-- #109 #111 -->
- Added gifted Pro: hosts can receive complimentary Pro, extend it by sharing, and pay it forward. <!-- #138 #140 #146 -->
- Added a 16-colour profile palette for Pro hosts. <!-- #134 #147 -->
- Added a calendar step to onboarding; Google Calendar now shows as connected only when calendar access was granted. <!-- #132 -->
- Added /submit-review for reviewing Meeticulous. <!-- #114 -->
- Added share images for host profiles and services. <!-- #107 #110 -->
- Added LinkedIn sign-in for hosts. <!-- #135 — include only if flag confirmed ON -->
**Improved**
- Improved the home, about, careers and pricing pages with the new design. <!-- #68 #69 #72 #74 #77 #81 -->
- Improved the host dashboard, booking page, service page and host profile with the new design. <!-- #93 #94 #97-#103 #106 #118 -->
- Improved sign-in and sign-up pages to match the new design. <!-- #84 #86 #87 #89 -->
- Improved booking and account emails with a new layout and illustrated headers. <!-- #64 #78 #91 -->
- Increased the image upload limit from 2MB to 5MB. <!-- #158 -->
**Fixed**
- Fixed Pro hosts being locked out of Customers and Products. <!-- #164 -->
- Fixed old blog links: removed posts now redirect to /blog. <!-- #169 -->
**Security**
- Restricted anonymous access to internal database functions and views. <!-- #128 -->

### 1.0.0 — Agni · Oct 30 – Nov 1 — Meeticulous rebrand
**New**
- Added the Meeticulous brand across the site, favicon and share images, replacing the previous brand. <!-- #20 #27 #56 -->
- Added one-click unsubscribe to marketing and lifecycle emails. <!-- #44 -->
**Improved**
- Renamed plans to Starter and Pro. <!-- #16 -->
- Improved email delivery: account and booking emails now come from Meeticulous addresses and land in the Primary inbox; replies go to team@meeticulous.com. <!-- #32 #37 #43 #46 #47 -->
- Redesigned host onboarding into three screens. <!-- #51 -->
- Renamed the support assistant to Tithi. <!-- #52 -->
- Improved new usernames: they now default to your email handle plus four characters. <!-- #48 -->
**Fixed**
- Fixed "Chat with Tithi" on /help not opening the assistant. <!-- #55 -->

---

## History before the 2026-12-20 renumbering

Kept as written. Release labels and dates below use the old scheme; Sprints 9–11 predate this repository and are unverified.

All significant changes are recorded here by sprint. Most recent first.

---

### [Release 2026-12, 2026-12-18 → 2026-12-19] — public release 2.6.0
Shipped to main in #781 (2026-12-18) and #798 (2026-12-19).

### Added
- One shared checkout frame for services, products, courses, memberships and the host plan (#774, #775, #777, #778, #780).
- Commission tax invoice for product, course and membership sales (#772); new signature on all invoices (#771).
- New main footer: six columns, compact cream footer on host / service / product / course pages, site footer on all 34 `/for/*` pages, `/newsletter` sample page (#779, #782, #783, #784, #786, #789, #776).
- Explore start-page headline thread (#764); SEO answer content on Explore, services, templates and agents pages (#768).
- Blog: checkout redesign case study (#795); one-line article contents list (#773); smarter blog search and phone cards (#770).
- Tithi help: two new course articles and corrected product articles; item price-change questions route to the docs (#787).

### Changed
- Plan entitlements (host plans audit 2026-12-18, plans in #785):
  - Plan A (#793): Pro is granted only after the first real charge, not on mandate authorisation; 3-day renewal grace for live mandates, none after cancel or halt; transactions API hides the guest phone outside the 15-minute window and caps pages at 100 rows; `activate-free` never downgrades a paying host; legacy one-time purchase routes removed; only a super admin can assign hidden tiers (Founding Pro exempt), and moving a host with a live mandate to Starter is refused.
  - Plan B (#791): Starter CRM cap applied before search, opaque client keys, cap on detail/notes/attributes; free-service cap on every activate path; booking caps hold on guest reschedules, per-guest cap counts upcoming bookings; AI regenerates count toward the Starter quota; categories unlock from `limits.categories`; testimonials unlimited and all 15 social links free on every plan; cancellation presets hidden while `pro_cancellation_policy` is OFF.
  - Plan C (#794): the profile payload carries the effective plan plus `billing_plan`; "See Pro" link on every plan-limit error; renewal warning only for plans that will not renew; founding renewal price; phone-only guests hear about host reschedules; no reschedule fee when the reschedule is refused; admin plan editor gains `crm`, `ai_generations`, `insights`.
  - Public copy (#790): benchmarks and the social-links row removed from /pricing and the upgrade offer; help articles updated.
- Commission: one set of rates across pricing, dashboards, admin and docs, with a guard test (#769).
- Course and product checkout no longer promise a GST invoice; buyer State kept for the tax split (#792).

### Fixed
- Product downloads from an external File URL; lapsed-link errors point to "Get your link again"; a product with no file cannot be sold (#788).
- Deleting a course or product that has sold is refused (409), so purchases are not wiped (#796).
- 271 dead blog links repaired and false crawler issues stopped (#765).
- Blog post OG card: `checkout-redesign-case-study` had no `og_image`, which failed the production prerender; set to the post's hero image on live (2026-12-19).

### Flags
- `route_sale_payouts` turned ON 2026-12-18 (founder); no host Route account is activated yet, so nothing has moved.

### Migrations
- Applied live: v3.266 (product WhatsApp), v3.267 (course WhatsApp), v3.268 (revoke browser reads on `bookings` and `availability`).

---

### [Release 2026-12, 2026-12-17] — public release 2.5.0
Shipped to main in #757, #761 and #763.

### Added
- Explore: one page for hosts, services, courses and products with filters, suggestions, docking and a split bar on scroll; Hosts, Courses and Products pages; a bare first screen with Surprise Me; page dims while search is open (#728, #729, #734, #735, #738, #749, #755).
- Search ranking by relevance and trust — flag `explore_ranker_v2` OFF (#737); Explore view tracking (#744); admin search console to see scores, hide and pin (#733); team-pick label, never our own listings (#739).
- Host webhooks for bookings (Pro) — flag `host_webhooks` OFF (#740).
- Public badge pages with a podium (#750); new blog list page (#751); blog post on ranking on Explore, scheduled for 1 Feb 2027 (#741).
- SEO scores for products, courses and memberships (#745); release test document skill (#758).

### Changed
- Tithi answers from the help docs before tagging the team (#752); only @tithi tags that ask something go to support (#748).
- Right-sized WebP blog images (#746); nightly clean-up of old SEO check data (#747).
- Enterprise and `/for` pages label unbuilt integrations as planned and stop claiming Outlook, an API, Zapier and Gmail (#722, #724, #726, #743).
- AI: Tithi's repeat Claude calls stopped and AI use limited (#732).

### Fixed
- Six reported mobile UI bugs and the same bugs elsewhere; calmer post composer (#756).
- Open host search closed; new listings scored at once (#736).
- Link previews kept off private addresses (#731).
- Prerender retries refused requests and never bakes a page as "not found" from one failure (#759).
- SEO admin: lists load reliably (#760); fix proposals save (#762).
- Catalog display issues on Find, course and product pages (#725).

### Migrations
- Applied live: v3.259 (service score, visible reviews), v3.260 (search controls), v3.261 (score new listings), v3.262 (Explore trust inputs), v3.263 (host webhooks), v3.264 (search views), v3.265 (SEO crawl retention).

---

### [Release 2026-12, 2026-12-15 → 2026-12-16] — public release 2.4.0
Shipped to main in #699 (2026-12-15), #717 and #723 (2026-12-16).

### Added
- New email design system and every email redesigned: 13 booking/code/security, 20 money/KYC/plan/gift/support, 44 lifecycle plus the weekly summary, 28 community/festival/direct, and 8 that were missing (#696, #703, #705, #706, #709, #713).
- GST tax invoice redesigned in Loop & Slot (#686).
- Blog post page with verified comments and reactions (#688).
- Pro offer page shown to Starter hosts first (#711).
- `/find` page, richer course and product pages and editors (#718); sticky price and CTA bar on product and course pages (#692); compact booking header (#694); compact host service card (#691).
- Leaderboard profile sheet: verified tick and "from ₹…" price (#695); mascot sounds and reactions in the footer (#721).
- Meeticulous social media system (#714).

### Changed
- Rupee amounts with Indian comma grouping on the client and in server messages (#697, #698).
- Colour roles: maroon brand, ink headings, danger errors, AA contrast (#689); honest empty states and plainer public copy (#693).
- CRM jobs and sales report read only what changed (#719).

### Fixed
- Bookings keep booking-time TDS/TCS when the payment is captured (#699, hotfix to main).
- Memberships recognise paying members again (#720).
- Courses grant access when only the Razorpay webhook arrives (#685).
- Renewal failure no longer tells hosts their plan is paused (#710).
- Google Calendar: local servers can't break live connections (#700); a reconnect keeps the new token (#708).
- Shared slot link no longer stalls (#702); live preview frames our own pages (#704); floating UI no longer covers content on phones (#690).
- Tithi's community relevance gate on by default (#683); release-note logging (#684); LinkedIn connects from the badge page (#712); intern-reported bugs across KYC, catalog, blog and creator pages (#687).

### Migrations
- Applied live: v3.257 (blog comments), v3.258 (new email events; badges drop BAS name).

---

### [Release 2026-12, 2026-12-12] — public release 2.3.0
Shipped to main in #672, #676, #679 and #681.

### Added
- Product system v2: rich product fields (backend and SEO; no editor UI yet), product coupons, signed-in buyers skip the code, verified product reviews and a buyer downloads endpoint (#671).

### Changed
- Responsive homepage images; profile badge and tab contrast (#678).
- Hero fonts: metric-matched fallbacks, `font-display: optional`, preloads and explicit image sizes (#675, #680).

### Fixed
- Valid ARD manifest and eager desktop hero image (#673).
- SEO admin reads the newest finished crawl (#674); profile Evidence advice points to social links and reviews (#677).

### Migrations
- Applied live: v3.256 (product system).

---

### [Release 2026-12, 2026-12-10 → 2026-12-11] — public release 2.2.0

### Added
- Member passes on the public membership pages: pass-faced tier cards, a tier page (`/:username/membership/:tier`) and a 50/50 checkout with the pass beside the form; yearly billing and per-host member numbers wait on migrations v3.254 + v3.255 (code ships first with fallbacks) (member-pass PR).
- Membership quick-join sheet replaces the /login wall (#625).
- Course page v2, `/checkout`, `/enrolled`, delivery modes, compare-at price and course promo codes (#646).
- Karma, badges v2 and public leaderboards — flags `karma` / `leaderboard` ship OFF (#642, #634).
- Route payout rail for product, course and membership sales — behind `route_sale_payouts` (OFF) (#653, #655, #656, #657).
- Paid product, course and membership earnings counted in the host payout balance (#628, #630).
- Marketing push slices 2–3: send path, per-send tracking, admin composer + test gate (#603, #612).
- Public Report a bug page `/report-a-bug` (#643); 3D Server Room landing for api.meeticulous.com (#644).
- Booking funnel step events (#649); PageSpeed check for changed pages (#606).
- Brand loader system (SlotPulse, AgentDuty, SlotPeekaboo, AgentMarch, EeStroke) (#665).
- App feel: page transitions, drag-to-dismiss sheets, install prompt (#605).

### Changed
- All-in commission on products, courses and memberships: Pro 4% → 6%, Starter 12%; live content rewritten (#663, #664, #662).
- Notifications drawer and list grouped by day (#647); on-brand toasts, bottom-right (#645).
- Service detail sidebar, dark host card, sticky nav and mobile booking screen (#601); all 5 public profile pages polished in Loop & Slot (#600).
- Open slots are soft rose/blush; marigold is highlight only (#615).
- Homepage images cut from 9.5 MB to 0.25 MB (#609); font fallbacks stop the swap shift (#617).

### Fixed
- Memberships: a fully refunded charge cancels the membership (#650); access ends after a failed renewal's grace period (#651); upgrade charges record the real Razorpay fee (#652).
- Payouts: held Route transfers are not finalised (#659); pay-via-Route passes the payment id and host share (#654); disputed sales are held (#632); demo payments are never owed (#629); settlement reads page past 1,000 rows (#626).
- KYC: fallback-key rows still read once `KYC_ENCRYPTION_KEY` is set (#627).
- Security: an IP is banned after repeated SQLi/XSS hits, not one (#638).
- Booking OTP screen names the real channel; State match ignores case (#640).
- Public badge page no longer 404s (#637); unknown-username 404 uses the branded page (#636); enrolled page drops Contact host (#661).
- Admin: KPI reads page past 1,000 rows and skip demo data (#631); placeholder pages hidden from nav (#633).
- SEO readiness P1/P2 fixes (#611, #614); only real, consented testimonials shown (#604).

### Migrations
- Applied live: v3.246, v3.247 (karma), v3.248, v3.249, v3.250, v3.251 (membership payment ledger), v3.252, v3.253.
- Not applied: v3.254 (membership yearly), v3.255 (member pass) — code reads without them.

---

### [Release 2026-12, ship of 2026-12-08] — main `23d6b7a8` (release PRs #509 + #513)

### Added
- Book A Sloth alternative page — `/compare/bookasloth-vs-meeticulous`, in the sitemap; plan figures read from `PLAN_MATRIX` (#494, #496).
- Host Lab mobile Money tab, catalog icons, Intel/Money V2 tweaks (#494).
- Loop & Slot email system — all 94 templates on generated design tokens, shared components, one-sign header, cream footer with Help/Privacy/Terms/Refunds, brand guard. Send paths, event keys and senders unchanged (#511).
- Logged-in product tracking — named funnel events, richer PostHog identify (no phone/DOB), and PostHog session replay on `/dashboard`, `/user`, `/vendor-register` (Analytics consent only, 50% sampled, all inputs masked). Privacy page updated; event dictionary in `docs/tracking-plan.md` (#507).

### Changed
- Product checkout refresh — searchable Indian-state dropdown restored (canonical `INDIAN_STATES`), billing address carried to the GST invoice, Platform Fee and "GST on Platform Fee" on separate rows (#494, #496).
- Free downloads now validate and store the buyer's state (`product_purchases.buyer_state`).
- Mascots renamed everywhere, including `/agents`: Tara (purple), Rupy (orange, was Duggu), Ankur (green), Pal (blue); image files renamed to `mascot-{tara,rupy,ankur,pal}.png` (#496, #504).
- Pricing copy on compare and feature pages: Starter 9% on appointments, 12% on products/courses/memberships; Pro 0% on appointments, 4% on products (#496).
- Two nudge emails and FOUNDING_SPOTS_LOW drop the last banned pricing claims; they now say "0% Meeticulous platform commission on appointments" (#508).
- Email copy synced to the DB on Render boot (`templateSync`); admin-edited templates kept.

### Fixed
- Website build: extensionless `themeUtils` imports in plain `.js` data files crashed `prerender.mjs` under Node ESM while Vite and CI passed (#510, #512).
- Pre-render ran out of time: Vercel `PRERENDER_POOL` set back from 10 to 4. The build now finishes all 269 routes in 18.8 min with 0 over budget (env change, no PR).
- `money.mobile.css`: 76 hard-coded colours replaced with design tokens (#496).

### Note
- meeticulous.com had been serving the 2026-11-28 build until this ship: the website builds of `91643da2` (12:12, 12:53) and `58c7ddc0` all failed. The API (Render) was not affected.
- Entries for 2026-11-16 → 2026-12-07 are not written yet.

---

### [Release 2026-11, week of 2026-11-09] — 2026-11-14 (DISHA draft, sourced from merged commits)

### Added
- Cancellation policy disclosed at checkout — guests see the refund tiers before paying; standard 24h/6h tiers apply to everyone (P2 live).
- Free→Pro conversion nudges — commission-paid meter on the dashboard, plan comparison, per-booking commission nudge, profile-view counts.
- Read-only revenue export endpoint for Papertrail (`sd/revenue-sync-export`).
- Tithi (support/community bot) — public profile page `/agent-tithi`, community first-responder + in-thread answers, release-note publisher, nightly founder digest, proactive in-app nudges, safe-split cancel/reschedule routing. All community + Tithi behaviour stays flag-gated.
- Guest review nudge + host KYC-start nudge emails (PR-4); KYC nudge now shows on every host dashboard page.
- TDS/TCS: config-driven withholding engine behind the `tds_tcs_v2` flag (0.1%/0.5%, PAN + GSTIN-aware), with TCS gated on host GST registration. **Flag OFF** — legacy flat 1% + 1% still live.

### Changed
- TDS simplified to a flat 1% for everyone on the live path — the old §206AA 5% no-PAN rate was dropped (CA sign-off 2026-11-11).
- Feature pages refreshed — colours, images and CTAs.
- The Spain FIFA seasonal moment became the Diwali 2026 moment.

### Flags (all OFF — built, not announced)
- `pro_cancellation_policy` (Pro per-service refund presets) · `tds_tcs_v2` · `host_linkedin_login` · `community*`.

---

### [Release 2026-11, week of 2026-11-02] — 2026-11-09 (DISHA draft, sourced from merged commits)

### Added
- Gifted (complimentary) Pro — super-admin grant/extend/revoke, expiry cron, gift screens, share-to-extend and pay-it-forward (v3.190 `plan_gifts`). WhatsApp gift notices stay OFF until AiSensy templates are approved.
- Pro profile palette — 16 theme colours.
- LinkedIn host login (behind admin flag `host_linkedin_login`, **OFF**) — not available to hosts yet.
- Community — create-post page, space pills, rotating logo lockup, optimistic reply/edit/delete/accept-answer. All `community*` flags ship OFF.
- Blurred upgrade overlay on Customers and Products for plans without access.
- Read-only agent report endpoints (sales, support, KYC, SEO, finance) for the SUTRA network.

### Changed
- Image upload limit raised 2MB -> 5MB.
- Host profile default theme colour is maroon (was orange).
- Homepage + `/for` redesign follow-up; hero "Claim my link" goes to signup.
- JSON-LD: one `@id`-linked graph for host profile/service/product pages.

### Fixed
- Customers & Products wrongly locked for Pro (stale plan slugs).
- Four gifted-Pro money-path gaps from the #140 review.
- WCAG text contrast on mid-tone theme swatches; custom hex for legacy Pro.
- 123 removed blog URLs now 301 to `/blog`.

---

### [Sprint 11] Support Chat — Bolt-to-Human, Admin Inbox & Live Escalation — 2026-08-25

### Added
- Support-chat backend — per-participant threads, messages, Supabase Realtime broadcast per thread, and admin queue/reply/assign/resolve ops (#762)
- Host + guest chat panels — one reusable `SupportChat` component (server derives host vs guest from the token), realtime bubbles, status banner, sidebar Chat item and guest Chat tab (#765, #767)
- Admin support-chat inbox at `/admin/support/chat` — waiting/mine/all queue → transcript → reply (auto-claims the thread) / mark resolved, live over the same broadcast (#769)
- Bolt auto-reply — the existing support bot answers support-chat messages while the thread is bot-handled, escalating to a human when it can't answer confidently (#770)
- Escalation alerts — a throttled email to the team on every handoff, plus a live ring on any open admin dashboard (`support:admin` broadcast → WebAudio tone, toast, tab-title flash) during support hours (#772)
- Unread badge on the Chat nav (host sidebar + guest tab) driven by a read-only `/support/unread` endpoint and a realtime `useSupportUnread` hook (#773)
- Support hours (Mon–Fri, 10am–6pm IST) — off-hours escalation becomes a logged ticket with honest expectation-setting and no admin ring; a required detailed-problem intake collects context before a human is assigned (#778)

### Changed
- Chat messages render Bolt's markdown (bold, links, lists, code) instead of raw text; the shared `<Markdown>` component gained *italic* and bare-URL autolinking (http/https only). Added a typing indicator and scroll preservation so incoming messages never yank the reader down (#776)
- The "Talk to a human" option is no longer a standing button — it surfaces only after Bolt has replied, nudging users to try the bot first (#778)

### Fixed
- Resolved-thread black hole — messaging a resolved thread now reopens it to the bot phase instead of posting into a thread the admin queue hides (#776)

---

### [Sprint 10] Host Onboarding Redesign, Invoicing & Payout Infrastructure — 2026-08-12

### Added
- Redesigned host onboarding — persona picker replacing raw category search, split-screen live preview folding About + WhatsApp into one screen, and a publish-moment plan step (#568, #569, #570)
- Studio annual plan preselected on the onboarding plan step (#603)
- Host earnings calculator on the pricing page (#567)
- Automatic GST invoicing — invoice emailed on payment with owner-gated dashboard download, plus self-heal + receipt email for subscription invoices (#573, #583, #576)
- Streamlined KYC — PAN + bank + address only, no document uploads; approved hosts can update payout details post-approval (#597, #602)
- Host payout infrastructure via Razorpay Route — linked-account onboarding on KYC approval, booking-linked held transfers released on completion, and an admin dispute queue with manual hold/reverse (#590, #591, #595, #598)

### Changed
- Host signup references the Host Agreement + Host Fees; onboarding step navigation and resume handling refined (#600, #605)
- Cleaner booking confirmation screen (#585)

---

### [Sprint 9] Bolt Support Bot Hardening + Pricing Redesign — 2026-07-23

### Added
- Pricing redesign — Relume-style shared `PricingCards` component reused on Home and `/pricing`, new 4th **Enterprise** tier linking to `/enterprise` (#485)
- Bolt admin console split into routed pages + FAQ category management (#484)
- Troubleshooting & error-message FAQ content for the support bot (#483)

### Changed
- Pricing plan cards & comparison table synced to a consistent width across Home and `/pricing`, then widened +15px each (960px → 1005px container) (#486, #487)
- Support-bot gaps closed from a 4-area audit — knowledge base, escalation, intent detection, and abuse handling (#488, #489)

### Fixed
- Bolt abuse-gate hardening — per-IP strike tracking (conversation-id no longer rotatable to reset strikes), durable IP-block store, threat cool-off window, and budget checks now fail closed (#490)

---

### [Sprint 8] Admin RBAC Foundation (M0 + M1) — 2026-06-11

### Added
- `admin_roles` table — 6 roles with permission arrays
- `admin_users` table — separate bcrypt credential store (not `auth.users`)
- `admin_audit_logs` table — append-only per-action log
- `lib/adminPermissions.js` — canonical catalog of 45 permissions + 6 roles
- `staffAdminController.js` — full CRUD for staff accounts with last-super + self-deactivate guards
- `opsAdminController.js` — real attention queue from live data
- `auditAdminController.js` — audit log viewer with pagination
- `services/adminAuthService.js` — bcrypt verify + JWT mint + fail-closed production check
- `services/auditService.js` — `audit()` helper called on every destructive admin action
- `middleware/maintenanceMiddleware.js` — 503 public traffic when maintenance_mode = true
- `AdminStaff.jsx` and `AdminAudit.jsx` — new admin UI pages
- `requireAdmin(permission)` middleware applied per-route across all admin endpoints
- 4 admin staff accounts seeded (superadmin, ops, finance, support)

### Changed
- `adminAuthController.js` — rewrote to authenticate against `admin_users` (username OR email + bcrypt), 5-fail/15-min lockout, JWT now carries role + permissions
- `AdminLogin.jsx` — username field instead of email only
- `AdminLayout.jsx` — permission-aware nav (hides items the role lacks)
- `SuperDashboard.jsx` — uses real `/ops/summary` endpoint (removed fake data)
- `getStats` revenue bug fixed — now correctly sums `platform_fee_amount + commission_applied`

### Fixed
- Removed dangerous `POST /admin/cleanup-users` endpoint
- Admin JWT secret now fails closed in production (throws on startup if unset)

---

### [Sprint 7] Email Communication Engine — 2026-06-10

### Added
- `email_settings` table — provider config + brand config
- `email_templates` table — DB-stored templates, keyed by event_key + audience
- `email_logs` table — queue status + delivery log
- 29 email templates seeded (`config/emailTemplates.js` + `scripts/seedEmailTemplates.js`)
- `services/email/communicationEngine.js` — render → queue/send → log
- `services/email/placeholderResolver.js` — `{{snake_case}}` variable substitution
- `services/email/emailLayout.js` — shared 600px HTML shell
- `services/email/providers/` — SMTP, Resend, SES behind factory
- Email queue worker in `server.js` (every 60s, retry backoff 5m/30m/2h)
- `emailAdminController.js` — template CRUD, preview, test send, logs, settings
- `AdminCommunication.jsx` — full email management UI with live iframe preview

### Changed
- `notificationEngine.js` email path delegates to `communicationEngine` (no more inline HTML in business logic)
- All email callers migrated: auth, booking, payment, badge, onboarding

### Migration
- `v2.3_email_communication_engine.sql`

---

### [Sprint 6] Final Commission / Fees / Payout Model — 2026-06-10

### Added
- New columns on `bookings`: `platform_fee_gst`, `razorpay_fee_actual`, `customer_total`, `gst_rate`
- `services/platformConfig.js` — cached DB reads for fee + GST rate
- `pricingEngine.computeBreakdown()` — single function replacing tiered fee logic

### Changed
- `pricingEngine.js` fully rewritten — pure, config-injectable, commission% as param
- `bookingController` — uses `computeBreakdown` + stores all new snapshot columns
- `paymentController.createOrder` — charges `customer_total` (incl. GST)
- `paymentController.verifyPayment` — fetches actual Razorpay fee from API, finalises `vendor_amount`
- `ServiceBooking.jsx` — shows Platform fee + GST in checkout
- Commission corrected: paid plans now 0% (were 5%)

### Migration
- `v2.2_payout_model.sql`

---

### [Sprint 5] Subscription Plans Module v1.1 — 2026-06-10

### Added
- `subscription_plans` table — limits/features/integrations JSONB, commission%, sort_order
- 3 plans seeded: Starter (₹0), Creator (₹999), Professional (₹3,650)
- `services/planService.js` — cached DB reads, legacy alias explorer→starter, fallback defaults
- `planAdminController.js` — plan CRUD, clone, archive, reorder, assign
- `AdminPlans.jsx` — full plan management UI
- `GET /api/plans` — public pricing endpoint

### Changed
- `planMiddleware.js` rewritten to be fully DB-driven
- Booking limit changed from per-month to per-subscription-year (anchored to `plan_activated_at`)
- `paymentController` plan prices read from DB (removed hardcoded `PLAN_PRICES`)
- Plan expiry fixed: 30 days → 365 days

### Migration
- `v2.1_subscription_plans.sql`

---

### [Sprint 4] Badge System — 2026-06-10

### Added
- `badge_categories`, `badges`, `badge_rules`, `vendor_badges` tables
- `vendor_metrics` SQL view — 14 aggregate metrics per vendor
- `services/badgeEngine.js` — rule evaluator with award/revoke logic
- Hourly badge cron + event hooks on booking completion and review creation
- `badgeAdminController.js` — CRUD, rule preview, vendor assign/revoke
- `badgePublicController.js` — public badge display with negative badge filtering
- `AdminBadges.jsx` — badge management UI with visual rule builder
- `BadgeShowcase.jsx` — public badge display with accessible modal

### Known Gaps
- `avg_response_time_minutes` and `login_streak` metrics have no data source (return 0)
- Badge image upload uses URL field (no dedicated upload pipeline yet)

### Migration
- `v2.0_badge_system.sql`

---

### [Sprint 3] Dynamic Notification System — 2026-06-10

### Added
- `notification_providers`, `notification_events`, `notification_logs` tables
- `services/notificationEngine.js` — central event dispatcher
- `services/aisensyService.js` — AiSensy WhatsApp API client
- `notificationAdminController.js` — provider CRUD, test, events, logs, retry
- `AdminNotifications.jsx` — notification management UI

### Changed
- `otpStore.js` rewritten — bcrypt hash, 10-min TTL, 3-attempt lockout, 3 sends/hour
- All callers migrated to `notificationEngine` events (auth, booking, payment)

### Fixed
- Undefined `sendAppointmentWhatsApp` bug in booking controller (was crashing on WhatsApp calls)

### Migration
- `v1.9_notification_system.sql`

---

### [Sprint 2] Bug Fixes + Project Memory Setup — Prior to 2026-06-10

### Fixed
- **BUG-16:** Logged-in users required OTP — `bookDirectly()` path bypasses OTP for authenticated users
- **BUG-commission_applied:** Booking INSERT failed on pre-v1.7 DBs — added schema fallback pattern
- **BUG-OTP:** OTPs lost on server restart — `otpStore.js` rewritten to use `otp_codes` Supabase table
- **ServicesList URL:** View Public Page icon pointed to non-existent route — fixed to `/:username/booking/:slug`
- **BookingController truncated:** File was cut off at line 706 — `processReminders` function restored

### Added
- `CLAUDE.md` project memory file at repo root
- 11 `docs/*.md` files (initial project documentation)

### Migration
- `v1.7_pricing_snapshot.sql` — adds `commission_applied` to `bookings`

---

### [Sprint 1] Initial Platform — Pre-Documentation

### Core Features Shipped
- Vendor + guest authentication (Supabase Auth + custom profile layer)
- 10-step vendor onboarding flow
- Service management v2 (rich fields, slugs, toggle, duplicate)
- Availability editor (weekly schedule, blocked dates, timezone, buffer)
- Guest booking flow (OTP + Razorpay)
- Host dashboard (bookings, earnings, payouts, transactions)
- Public host profile with theme color + plan-gated avatar border
- Google Calendar integration for online bookings
- Digital products (upload, purchase, download via token)
- Reviews (API + display)
- Admin panel (users, bookings, services, settings)
- Booking reminders (24h + 1h, cron-driven)
- Reschedule flow with guest acknowledgement
- Pricing engine (platform fee + commission)
- Security middleware (Helmet, rate limiting, HPP, XSS-clean)

---

### Related Documentation
- [PROJECT_STATUS.md](PROJECT_STATUS.md) — current state
- [DECISIONS.md](DECISIONS.md) — why key decisions were made
