# Changelog — Meeticulous

All significant changes are recorded here by sprint. Most recent first.

---

## [Release 2026-12, 2026-12-18 → 2026-12-19] — public release 2.6.0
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

## [Release 2026-12, 2026-12-17] — public release 2.5.0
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

## [Release 2026-12, 2026-12-15 → 2026-12-16] — public release 2.4.0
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

## [Release 2026-12, 2026-12-12] — public release 2.3.0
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

## [Release 2026-12, 2026-12-10 → 2026-12-11] — public release 2.2.0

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

## [Release 2026-12, ship of 2026-12-08] — main `23d6b7a8` (release PRs #509 + #513)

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

## [Release 2026-11, week of 2026-11-09] — 2026-11-14 (DISHA draft, sourced from merged commits)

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

## [Release 2026-11, week of 2026-11-02] — 2026-11-09 (DISHA draft, sourced from merged commits)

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

## [Sprint 11] Support Chat — Bolt-to-Human, Admin Inbox & Live Escalation — 2026-08-25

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

## [Sprint 10] Host Onboarding Redesign, Invoicing & Payout Infrastructure — 2026-08-12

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

## [Sprint 9] Bolt Support Bot Hardening + Pricing Redesign — 2026-07-23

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

## [Sprint 8] Admin RBAC Foundation (M0 + M1) — 2026-06-11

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

## [Sprint 7] Email Communication Engine — 2026-06-10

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

## [Sprint 6] Final Commission / Fees / Payout Model — 2026-06-10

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

## [Sprint 5] Subscription Plans Module v1.1 — 2026-06-10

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

## [Sprint 4] Badge System — 2026-06-10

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

## [Sprint 3] Dynamic Notification System — 2026-06-10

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

## [Sprint 2] Bug Fixes + Project Memory Setup — Prior to 2026-06-10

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

## [Sprint 1] Initial Platform — Pre-Documentation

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

## Related Documentation
- [PROJECT_STATUS.md](PROJECT_STATUS.md) — current state
- [DECISIONS.md](DECISIONS.md) — why key decisions were made
