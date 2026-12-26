/**
 * featureRegistry.js — canonical list of platform kill-switches.
 *
 * Single source of truth for every admin-toggleable feature. On boot (and on
 * each admin GET /features) these rows are upserted into the `feature_flags`
 * table WITHOUT overwriting the `enabled` value of existing rows, so an admin's
 * on/off choice always wins over the default here.
 *
 * Defaults are ALL `true` — nothing ships off. A flag only changes behaviour
 * once an admin explicitly flips it in the Feature Status page.
 *
 * scope:    'vendor' | 'customer' | 'both'  (admin UI grouping)
 * category: free-text bucket within a scope
 *
 * Enforcement: server middleware `requireFeature(key)` (routes) + client
 * `<FeatureGate flag={key}>` / `useFeature(key)` (UI). A flag with neither is
 * inert — see docs when adding new ones.
 */

const REGISTRY = [
  // ── VENDOR · Profile & Branding ──────────────────────────────
  { key: 'profile_photo',        label: 'Profile Photo',        category: 'Profile',  scope: 'vendor',   description: 'Vendor profile photo upload. Off = upload hidden, existing photos still shown.' },
  { key: 'cover_photo',          label: 'Cover Photo',          category: 'Profile',  scope: 'vendor',   description: 'Vendor cover/banner image upload. Off = cover section hidden.' },
  { key: 'theme_colors',         label: 'Theme Colours',        category: 'Profile',  scope: 'vendor',   description: 'Profile theme colour swatches. Off = forced to default brand colour.' },
  { key: 'custom_hex_color',     label: 'Custom Hex Colour',    category: 'Profile',  scope: 'vendor',   description: 'Pro-tier custom hex colour picker. Off = preset swatches only.' },
  { key: 'social_links',         label: 'Social Links',         category: 'Profile',  scope: 'vendor',   description: 'Social profile links on the public page. Off = social section hidden.' },
  { key: 'custom_slug',          label: 'Custom Profile URL',   category: 'Profile',  scope: 'vendor',   description: 'Vendor-chosen username/slug editing. Off = slug locked.' },

  // ── VENDOR · Services ────────────────────────────────────────
  { key: 'services',             label: 'Service Publishing',   category: 'Services', scope: 'vendor',   description: 'Create/edit/publish services. Off = service mutations blocked.' },
  { key: 'service_thumbnail',    label: 'Service Thumbnail',    category: 'Services', scope: 'vendor',   description: 'Service thumbnail crop/upload. Off = thumbnail editor hidden.' },
  { key: 'service_rich_overview',label: 'Service Rich Overview',category: 'Services', scope: 'vendor',   description: 'Rich-text overview editor on services. Off = editor hidden.' },
  { key: 'service_inclusions',   label: 'Inclusions / Exclusions', category: 'Services', scope: 'vendor', description: "What's included / not included tags. Off = sections hidden." },
  { key: 'service_faqs',         label: 'Service FAQs',         category: 'Services', scope: 'vendor',   description: 'Per-service FAQ builder. Off = FAQ builder hidden.' },
  { key: 'service_offline_type', label: 'Offline Services',     category: 'Services', scope: 'vendor',   description: 'Allow offline (in-person) service type. Off = online only.' },
  { key: 'service_custom_duration', label: 'Custom Duration',   category: 'Services', scope: 'vendor',   description: 'Arbitrary custom service duration. Off = preset durations only.' },
  { key: 'service_grace_period', label: 'Grace Period Buffer',  category: 'Services', scope: 'vendor',   description: 'Buffer minutes before/after a service. Off = no buffer option.' },

  // ── VENDOR · Products ────────────────────────────────────────
  { key: 'digital_products',     label: 'Digital Products',     category: 'Products', scope: 'vendor',   description: 'Sell downloadable digital products. Off = product mutations blocked.' },
  // Opt-in, ships OFF. Also in FAIL_CLOSED_KEYS and SAFETY_KEYS. Needs the four R2_* variables.
  { key: 'r2_product_files',     label: 'Large product files (Cloudflare R2)', category: 'Products', scope: 'vendor', enabled: false, description: 'New product files up to 100 MB upload straight to private Cloudflare R2 storage. Ships OFF. Off = new files use the current upload (2 MB). Files already in R2 stay downloadable either way.' },

  // ── VENDOR · Clients (Studio CRM) ────────────────────────────
  { key: 'crm',                  label: 'Client CRM',           category: 'Clients',  scope: 'vendor',   description: 'Studio client records, notes, files & walk-ins. Off = Clients section hidden and CRM API blocked.' },

  // ── VENDOR · Operations ──────────────────────────────────────
  { key: 'availability_editor',  label: 'Availability Editor',  category: 'Operations', scope: 'vendor', description: 'Weekly schedule + blocked dates editor. Off = availability locked.' },
  { key: 'payouts',              label: 'Payout Requests',      category: 'Operations', scope: 'vendor', description: 'Vendor payout requests. Off = payout requests blocked.' },
  { key: 'earnings',             label: 'Earnings View',        category: 'Operations', scope: 'vendor', description: 'Earnings dashboard. Off = earnings page hidden.' },
  { key: 'transactions',         label: 'Transaction History',  category: 'Operations', scope: 'vendor', description: 'Vendor transaction history. Off = page hidden.' },
  { key: 'vendor_feedback',      label: 'Host Feedback',        category: 'Operations', scope: 'vendor', description: 'Vendor feedback widget + "my feedback" list. Off = feedback UI hidden and submit blocked.' },
  { key: 'plan_upgrade',         label: 'Plan Upgrade',         category: 'Account',  scope: 'vendor',   description: 'Subscription plan purchase/upgrade. Off = upgrades blocked.' },

  // ── VENDOR · Integrations ────────────────────────────────────
  { key: 'google_calendar',      label: 'Google Calendar',      category: 'Integrations', scope: 'vendor', description: 'Google Calendar / Meet integration. Off = connect hidden, no Meet links.' },

  // ── BOOKINGS (shared) ────────────────────────────────────────
  { key: 'reschedule',           label: 'Booking Reschedule',   category: 'Bookings', scope: 'both',     description: 'Allow guests and vendors to reschedule bookings. Off = all reschedule blocked.' },
  { key: 'reschedule_fee',       label: 'Reschedule Fee Charging', category: 'Bookings', scope: 'both',  description: 'Charge the vendor-set reschedule fee from the 2nd reschedule. Off = all reschedules free.' },
  { key: 'pro_cancellation_policy', label: 'Pro Cancellation Policy', category: 'Bookings', scope: 'both', enabled: false, description: 'Pro hosts get stricter, customizable cancellation refund tiers (keep more on late cancels/no-shows). Off = the standard 24h/6h tiers apply to everyone. Only affects how much of money ALREADY paid is refunded via Razorpay — no card-on-file, no wallet.' },
  { key: 'rebook_nudge',         label: 'Rebook Nudge',         category: 'Bookings', scope: 'both',     description: 'Automated post-session rebook nudge to guests (Studio hosts). Off = no rebook follow-ups fire (pending ones pause).' },

  // ── CUSTOMER · Booking ───────────────────────────────────────
  { key: 'guest_booking',        label: 'Guest Booking',        category: 'Booking',  scope: 'customer', description: 'Create new bookings. Off = booking creation blocked platform-wide.' },
  { key: 'guest_otp',            label: 'Guest OTP Verify',     category: 'Auth',     scope: 'customer', description: 'Email OTP for unauthenticated guests. Off = OTP flow blocked.' },
  { key: 'guest_signup',         label: 'Guest Signup',         category: 'Auth',     scope: 'customer', description: 'No effect any more: the email and password sign-up it switched is removed. Guests join by code (see Guest OTP Verify).' },
  { key: 'guest_login',          label: 'Guest Login',          category: 'Auth',     scope: 'customer', description: 'Customer sign-in. Off = customer login blocked.' },
  // Opt-in (ships OFF — seeded disabled in v3.35). Unified identity Phase 3.
  { key: 'unified_login',        label: 'Unified Login',        category: 'Auth',     scope: 'both',     description: 'Sign in by email OR phone to one account (any role). Off = phone login/OTP is guest-only (separate host/guest sign-in).' },
  // Opt-in (ships OFF — seeded disabled in v3.188, and `enabled: false` here so the
  // boot syncRegistry insert can't create it ON if the server deploys before the
  // migration). LinkedIn host login (Phase 2).
  { key: 'host_linkedin_login',  label: 'LinkedIn host login',  category: 'Auth',     scope: 'both',     enabled: false, description: 'Hosts can sign up and log in with LinkedIn on the host door. Off = LinkedIn button hidden and POST /api/auth/linkedin/host returns 503.' },
  // Opt-in (ships OFF, enabled:false here so the registry upsert creates it OFF; no
  // migration needed). Emails 2 + 4 of the Starter → Pro track (services/upgradeNudge.js).
  { key: 'pro_upgrade_followups', label: 'Pro Upgrade Follow-ups', category: 'Marketing', scope: 'vendor', enabled: false, description: 'Two follow-up emails after the commission upgrade nudge: "Your regulars, remembered" at +3 days and a founder note at +12 days. Free hosts only; stops when the host upgrades; skipped while a Pro Taste ending/ended email went out in the last 7 days. Off = only the commission nudge sends.' },
  // Opt-in (ships OFF — seeded disabled in v3.207, and `enabled: false` here so the
  // registry upsert creates it OFF even before the migration runs). Tithi's agentic
  // account tool-loop on the authenticated support thread (read-only status lookups).
  { key: 'bot_tool_loop',        label: 'Bot Account Tool-Loop', category: 'Support',  scope: 'both',     enabled: false, description: "Tithi uses a model tool-loop to answer a signed-in user's own account questions (booking/refund/listing/payout/plan status) from live state, instead of the regex ladder. Off = the existing regex contextAnswer path is used. Read-only." },
  // Opt-in (both ship OFF, enabled:false here so the registry creates them OFF; no migration).
  // The free-talking Tithi: the team tries her first, then everyone. Docs: 2026-12-24-tithi-free-talk-design.md
  { key: 'tithi_free_talk_team', label: 'Tithi Free Talk (team)', category: 'Support', scope: 'both', enabled: false, description: 'Free-talking Tithi for signed-in accounts on the Supreme plan only, so the team can try her first. Off = the team gets the same Tithi as everyone.' },
  { key: 'tithi_free_talk',      label: 'Tithi Free Talk (everyone)', category: 'Support', scope: 'both', enabled: false, description: 'Tithi chats freely in the website chat, the Help chat and the community: jokes, greetings, sums, business advice. Meeticulous facts still come only from the help articles. Off = the word rules and ready-made answers.' },
  { key: 'tithi_saved_answers',  label: 'Tithi Saved Answers', category: 'Support', scope: 'both', enabled: false, description: 'Website chat and Help chat: limits and spam checks, then account questions, then answers we wrote and approved, and the AI only when nothing saved fits. Help content only, with a daily AI spending cap. Off = the free-talking Tithi answers as before.' },
  { key: 'tithi_posts',          label: 'Tithi Daily Posts', category: 'Community', scope: 'both', enabled: false, description: 'Tithi writes two community posts a day by herself: a tip about 10 am and a conversation about 6:30 pm. Your ideas in Admin, Community, Tithi come first. Off = she only answers.' },
  // Opt-in (ships OFF — seeded disabled in v3.208, enabled:false here so the registry
  // upsert creates it OFF before the migration). Tithi's proactive in-app nudges.
  { key: 'tithi_proactive',      label: 'Tithi Proactive Nudges', category: 'Support', scope: 'vendor',  enabled: false, description: "Tithi proactively drops IN-APP nudges in a host's notification bell when a blocker is resolvable (verification stuck, no live service, earnings waiting, plan expiring). Off = no proactive nudges fire. In-app only, deduped per host per blocker." },
  // Opt-in (ships OFF — seeded disabled in v3.209, enabled:false here). Institutional memory.
  { key: 'bot_institutional_memory', label: 'Bot Institutional Memory', category: 'Support', scope: 'both', enabled: false, description: "At retrieval time Tithi also recalls the team's prior ANSWERED community questions that match, and feeds the best answer in as an extra source, so she reuses real past answers instead of only the help docs. Off = docs-only retrieval. Read-only." },
  // Opt-in (ships OFF — seeded disabled in v3.210, enabled:false here). Per-person memory.
  { key: 'bot_person_memory',    label: 'Bot Per-Person Memory', category: 'Support', scope: 'both', enabled: false, description: "On an authenticated support thread, Tithi gets a compact 'what you already know about this person' line (tenure + prior support topics, already in context) for continuity across sessions. Off = each thread is answered cold. Read-only." },
  // Opt-in (ships OFF — seeded disabled in v3.211, enabled:false here). Weekly learning loop.
  { key: 'bot_gap_digest',       label: 'Bot Gap Digest', category: 'Support', scope: 'both', enabled: false, description: "Weekly: cluster the week's unanswered support questions (knowledge_gaps) into themes, draft a help-doc stub for the top one, and email the team — so the KB's gaps become its next entries. Off = no digest. Email only." },
  { key: 'razorpay_payment',     label: 'Razorpay Payment',     category: 'Payments', scope: 'customer', description: 'Paid checkout via Razorpay. Off = paid bookings/purchases blocked.' },
  { key: 'product_purchase',     label: 'Product Purchase',     category: 'Payments', scope: 'customer', description: 'Buy digital products. Off = product checkout blocked.' },
  // Opt-in (ships OFF — enabled:false here so the fail-open registry creates it OFF
  // even before the migration runs). Gates the video-courses checkout.
  { key: 'course_purchase',      label: 'Course Purchase',      category: 'Payments', scope: 'customer', enabled: false, description: 'Buy video courses. Off = course checkout blocked.' },
  // Opt-in (ships OFF — seeded disabled in v3.203, and `enabled: false` here so the
  // registry upsert creates it OFF even before the migration runs). CA signed off
  // 2026-11-11 for the LEGACY flat 1%+1% path, which tds_tcs_v2 replaced on 2026-11-17.
  // Turned ON 2026-11-18 for founder testing. It is NOT only an access gate: with v2 on
  // and no PAN on file the no-PAN rate applies, so collect PAN before relying on it.
  { key: 'paid_booking_without_pan', label: 'Paid Booking Without PAN', category: 'Payments', scope: 'vendor', enabled: false, description: 'Let a host take a PAID booking before KYC. Off = paid bookings blocked until the host has PAN on file (legacy). On = booking is accepted, money is collected and HELD (payout still needs approved KYC); WITHHOLDING IS NOT THE SAME EITHER WAY: with TDS/TCS v2 on, a host with NO PAN on file is withheld at the no-PAN rate (5%) rather than 0.1%, recoverable by the host only by filing a return. Check PAN is on file before turning this on.' },
  // Opt-in MONEY flag (ships OFF — seeded disabled in v3.206, enabled:false here so the
  // fail-open registry creates it OFF even before the migration runs). LIVE since 2026-11-17
  // (founder/CA decision): statutory rates replaced the legacy flat 1%+1%. enabled:false
  // below only governs a FIRST insert, so it does not turn the live flag back off.
  { key: 'tds_tcs_v2', label: 'TDS/TCS v2 Withholding', category: 'Payments', scope: 'vendor', enabled: false, description: 'Config-driven TDS (194-O) + TCS (Sec 52) withholding with PAN / entity / Rs5L-threshold rules. Off = legacy flat 1% TDS + 1% TCS. On = rates from platform_settings (default 0.1% TDS / 0.5% TCS), 5% no-PAN, Rs5L individual exemption.' },
  // Opt-in MONEY flag (ships OFF; also fail-closed in featureFlags and a SAFETY key).
  // Gates every Route transfer for product / course / membership sales: the payout
  // reconciler is live, so without this a deploy would start moving sale money.
  { key: 'route_sale_payouts', label: 'Route Payouts for Sales', category: 'Payments', scope: 'vendor', enabled: false, description: 'Pay hosts their product, course and membership sales through the same held Razorpay Route transfer as bookings (held until paid + clearing days, then released by the payout reconciler). Off = no transfer is created or released for any sale; sale earnings stay owed. Bookings are unaffected either way. Needs migration v3.248 applied first.' },
  // Opt-in (ships OFF; fail-closed in featureFlags.js). Pro hosts' signed booking webhooks.
  { key: 'host_webhooks', label: 'Host Booking Webhooks', category: 'Integrations', scope: 'vendor', enabled: false, description: 'Pro hosts receive signed booking events (confirmed, rescheduled, cancelled) at URLs they choose. Off = no webhook is sent and the settings page is hidden. Needs migration v3.263 applied first.' },
  // Opt-in (ships OFF — seeded disabled in v3.204, and enabled:false here so the registry
  // upsert creates it OFF even before the migration runs).
  { key: 'coupons',              label: 'Coupons',              category: 'Payments', scope: 'both',     enabled: false, description: 'Host discount codes applied at checkout. Off = codes are rejected and no discount is applied.' },
  // Opt-in (ships OFF; also fail-closed in featureFlags). Changes the order guests see.
  { key: 'explore_ranker_v2',    label: 'New Explore Ranking',  category: 'Operations', scope: 'both',    enabled: false, description: 'Order Explore by how well a listing matches the search (75 points) and how trusted it is (25 points), and correct typing errors. Off = the old order. Compare both in Guest Search → Try a Search before switching.' },
  { key: 'review_submission',    label: 'Review Submission',    category: 'Engagement', scope: 'both', description: 'Guests and hosts review each other after a completed booking. Off = all new reviews blocked (both directions).' },
  { key: 'customer_bookings',    label: 'Customer Booking History', category: 'Engagement', scope: 'customer', description: 'Guest "my bookings" dashboard. Off = page hidden.' },

  // ── CUSTOMER · Notifications ─────────────────────────────────
  { key: 'booking_reminders',    label: 'Booking Reminder Emails', category: 'Notifications', scope: 'customer', description: '24h / 1h reminder emails. Off = reminders not sent.' },
  { key: 'confirmation_emails',  label: 'Confirmation Emails',  category: 'Notifications', scope: 'customer', description: 'Booking confirmation emails. Off = confirmations not sent.' },
  { key: 'birthday_greetings',   label: 'Birthday Greetings',   category: 'Notifications', scope: 'both',     description: 'Automated birthday email to hosts & guests who saved a date of birth. Off = no birthday emails sent.' },

  // ── ADMIN · Sales CRM ────────────────────────────────────────
  // Ships OFF (enabled:false) and is FAIL-CLOSED (services/featureFlags.js): no
  // CRM WhatsApp/email leaves the platform until an admin explicitly flips this.
  // The master switch for all outbound in the /admin/sales command center.
  { key: 'crm_admin_sends',      label: 'CRM Outbound Sends',   category: 'Sales CRM', scope: 'both', enabled: false, description: 'Master switch for admin CRM WhatsApp/email + sequences. Ships OFF. Off = every CRM send is skipped (recorded, not delivered).' },
  // Ships OFF + FAIL-CLOSED. Automation switch for the cold-pool engagement engine
  // (openers/clickers nurture ladders + opens≥1&clicks≥2 → promote list→new). Off =
  // the job no-ops. Sends still require CRM Outbound Sends.
  { key: 'crm_list_engagement',  label: 'CRM List Engagement',  category: 'Sales CRM', scope: 'both', enabled: false, description: 'Cold-pool engagement engine: openers/clickers nurture + promotes engaged list leads to New. Ships OFF. Off = no cold-pool promotion/nurture. Sends still require CRM Outbound Sends.' },
  // Ships OFF + FAIL-CLOSED. Automation switch for the warm second-touch job
  // (a clicker who hasn't replied/converted gets one governed follow-up). Off =
  // the job no-ops. The actual send is still gated by crm_admin_sends above.
  // Ships OFF + FAIL-CLOSED. Master switch for EVERY CRM background job (server.js
  // crmOnly): attribution, lifecycle + guest engines, list engagement, second-touch,
  // send queue, sequence steps, follow-up + cold-call reminders, cold-call recap.
  // Founder turned CRM automation off on 2026-11-26 until 2027-01-01; the admin CRM
  // pages and manual cold calling keep working with it off.
  { key: 'crm_automation',       label: 'CRM Automation',       category: 'Sales CRM', scope: 'both', enabled: false, description: 'Runs all CRM background jobs (lead scoring/health, attribution, sequences, send queue, reminders). Ships OFF. Off = no CRM job runs; the CRM admin pages still work. Sends also require CRM Outbound Sends.' },
  { key: 'crm_second_touch',     label: 'CRM Auto Second-Touch', category: 'Sales CRM', scope: 'both', enabled: false, description: 'Automated warm follow-up to campaign clickers who have not replied/converted. Ships OFF. Off = no auto second-touch is queued. Sends still require CRM Outbound Sends.' },

  // ── Community (ships OFF + FAIL-CLOSED, services/featureFlags.js) ──
  { key: 'community',            label: 'Community',            category: 'Community', scope: 'both', enabled: false, description: 'Community board (read access). Ships OFF. Off = 404 for everyone except early-access members and staff/official badges.' },
  { key: 'community_writes',     label: 'Community Writes',     category: 'Community', scope: 'both', enabled: false, description: 'Posting, commenting, reacting and reporting. Ships OFF. Off = 503 for everyone except early-access members and staff/official badges.' },
  { key: 'community_tithi',      label: 'Community Tithi',      category: 'Community', scope: 'both', enabled: false, description: 'Tithi bot replies in the community. Ships OFF. Off = no bot replies.' },
  { key: 'community_ads',        label: 'Community Ads',        category: 'Community', scope: 'both', enabled: false, description: 'Sponsored placements in the community. Ships OFF. Off = no ads shown.' },
  { key: 'community_v2',         label: 'Community v2 (mobile)', category: 'Community', scope: 'both', enabled: false, description: 'Feed-first mobile redesign of the community (new navbar, bottom bar, composer, drawers). Ships OFF. Off = the current community layout is served.' },
  { key: 'community_memberships', label: 'Community Memberships', category: 'Community', scope: 'both', enabled: false, description: 'Paid/free membership tiers on host profiles + gated community posts. Ships OFF. Off = 503 on host membership management and no Join/teaser surfaces. Paid joins are additionally gated by membership_purchase (M6).' },
  { key: 'community_collaborators', label: 'Community Collaborators', category: 'Community', scope: 'both', enabled: false, description: 'Credit up to 2 collaborators on a community post (instant credit + in-app notify, shown on the post and on each collaborator\'s profile feed). Ships OFF. Off = no collaborator UI and the API ignores collaborator_ids.' },
  { key: 'membership_purchase',  label: 'Membership Purchase',   category: 'Community', scope: 'both', enabled: false, description: 'Paid membership checkout (Razorpay recurring). SAFETY kill-switch. Ships OFF. Off = paid subscribe is blocked; free join and reads are unaffected.' },
  { key: 'membership_storefront_v2', label: 'Membership Storefront v2', category: 'Community', scope: 'both', enabled: false, description: 'New membership page: comparison table, page-wide billing switch, FAQ and terms. Ships OFF. Off = the current membership page.' },

  // ── ANALYTICS ────────────────────────────────────────────────
  // Ships OFF, and stays off until v3.217 is applied — with the flag on and the
  // tables absent every beacon would take the insert path and fail. Flipping it
  // ON is what starts the event clock, and Phase 4 of Creator Intelligence needs
  // 14 days on that clock, so the flip is the date to note, not the merge.
  { key: 'analytics_ingest',     label: 'Analytics Ingest',     category: 'Analytics', scope: 'both', enabled: false, description: 'First-party event collection at POST /api/analytics/collect. Off = the endpoint still answers 202 and drops, so no guest ever sees an error. Kill this if analytics writes threaten the shared database cap.' },

  // ── CONSOLE ──────────────────────────────────────────────────
  // Nav grouping only: the SAME routes, regrouped per the host-dashboard
  // redesign. No URL changes, so every bookmark and emailed link keeps working
  // with it on or off, and flipping it back is a full revert.
  { key: 'console_v2',           label: 'Console v2 (rail grouping)', category: 'Operations', scope: 'vendor', enabled: false, description: 'Regrouped host dashboard rail: Clients and Schedule get their own sections, Grow collects testimonials + referrals. Ships OFF. Off = the current grouping is served. Routes are identical either way.' },
  // Opt-in (ships OFF — seeded disabled in v3.223, and `enabled: false` here so the
  // registry upsert creates it OFF even before the migration runs). The Host Lab
  // shell adopted as the real dashboard LAYOUT (flat/compact/chevron rail), driven
  // by the same NAV_V2 routes. Off = the current ConsoleSidebar/Overview chrome is
  // served; routes are identical either way, so flipping it back is a full revert.
  { key: 'dashboard_v2',         label: 'Dashboard v2 (shell)', category: 'Operations', scope: 'vendor', enabled: false, description: 'Host Lab redesign adopted as the host dashboard shell: one flat, collapsible, chevron-expand rail for every host page (Overview included). Ships OFF. Off = the current rail/panel layout is served. Same routes either way.' },
  // Opt-in (ships OFF — seeded disabled in v3.224, and `enabled: false` here so the
  // registry upsert creates it OFF even before the migration runs). Graduates the
  // Host Lab Intelligence + Community console sections onto real data. Off = the
  // sections are hidden from the rail and their routes redirect to /dashboard.
  // Opt-in (ships OFF — seeded disabled in v3.236, and `enabled: false` here so the
  // registry upsert creates it OFF even before the migration runs). Also in
  // FAIL_CLOSED_KEYS: a missing row or read error must never start sending pushes.
  { key: 'web_push',             label: 'Web push notifications', category: 'Operations', scope: 'both', enabled: false, description: 'Booking push notifications + app icon badge for the installed Meeticulous app (Android, iPhone 16.4+ Home Screen, desktop). Off = no Enable button, no service worker, no pushes sent; the bell is unchanged.' },
  { key: 'marketing_push',       label: 'Marketing push', category: 'Operations', scope: 'both', enabled: false, description: 'Admin push campaigns (offers & tips) to hosts who opted in. Kill switch: off = nothing is sent, queued recipients wait. Booking alerts (web_push) are unaffected.' },
  // Opt-in, ship OFF (rows seeded disabled in v3.247). Spec: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md
  { key: 'karma',                label: 'Karma', category: 'Operations', scope: 'vendor', enabled: false, description: 'Host + guest karma: host Grow > Karma tab, karma on profiles, admin guest standing, karma notifications. The ledger fills in the background either way. Ships OFF.' },
  { key: 'leaderboard',          label: 'Public leaderboards', category: 'Operations', scope: 'both', enabled: false, description: 'Public /leaderboard pages (all, by profession, by profession + city). Ships OFF; needs karma.' },
  { key: 'badges_v2',            label: 'Badges v2 (trophy shelf)', category: 'Operations', scope: 'vendor', enabled: false, description: 'Grow > Badges as a 3-across trophy grid with a page per badge (/dashboard/grow/badges/:slug), an Earn button per badge, business email verification by 6-character code, and a 1080x1920 story image to share. Off = the old badge list.' },
  { key: 'dashboard_sections_v2', label: 'Dashboard sections v2 (Intelligence + Community)', category: 'Operations', scope: 'vendor', enabled: false, description: 'Graduates the Host Lab Intelligence and Community console sections onto REAL data: Intelligence > Overview + Revenue (live bookings), Community > Activity + Spaces + Answer (community API). Ships OFF. Off = the sections are hidden from the rail and their routes redirect to the dashboard home.' },
];

const KEYS = REGISTRY.map((f) => f.key);

/**
 * SAFETY_KEYS — kill-switches that NO membership may bypass, not even Supreme
 * (bypasses_kill_switches plans). These gate financial, auth, and platform-
 * freeze paths where an admin "off" is an emergency/safety action, not a
 * commercial gate. Enforced server-side in middleware/requireFeature.js and
 * mirrored to the client via /auth/me `safety_keys`.
 */
const SAFETY_KEYS = [
  'razorpay_payment',   // money movement
  'product_purchase',   // money movement
  'course_purchase',    // money movement
  'membership_purchase', // money movement — paid membership checkout
  'guest_login',        // auth
  'guest_signup',       // auth
  'guest_otp',          // auth
  'guest_booking',      // platform-wide booking freeze
  'reschedule_fee',     // money movement
  'pro_cancellation_policy', // money movement — changes refund amounts on cancellation
  'route_sale_payouts', // money movement — Route transfers for product / course / membership sales
  'host_linkedin_login', // auth — the LinkedIn host door is closed for everyone when OFF
  // Database protection, which is why it is here and not merely a commercial gate:
  // analytics shares a 500 MB cap with the booking tables, so "stop ingesting" has
  // to mean everyone, including plans that bypass kill switches. Analytics
  // degrades; bookings never do.
  'analytics_ingest',
  'host_webhooks',      // sends guest name, email and phone to outside tools: off means off for every plan
  'r2_product_files',   // where paid files are stored: off means no new uploads there, for every plan
];

module.exports = { REGISTRY, KEYS, SAFETY_KEYS };
