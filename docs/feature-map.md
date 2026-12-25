<!-- ============================================================= -->
<!-- CODE INDEX (ASH-91 guardrail #9, Part 2 / ASH-92).            -->
<!-- Reviews and new-context reads START HERE instead of reading   -->
<!-- the tree top-to-bottom. One section per subsystem: what it    -->
<!-- does, entry files, key functions, invariants, DB tables/flags.-->
<!-- Refresh the touched section as part of any PR that changes a  -->
<!-- subsystem's SHAPE (new route, new table, changed invariant) — -->
<!-- a one-paragraph diff, not a rewrite. The feature→file map      -->
<!-- (sections 1–20) stays below as the detailed reference.         -->
<!-- ============================================================= -->

# Code Index

> How to use: to review a diff, read (a) the diff, (b) the files it touches, (c) the direct
> callers/callees of changed functions (grep, don't bulk-read), and (d) the matching section
> here. Pull in a whole extra file only when the diff's correctness depends on it, and say which
> and why in the PR body. If a section is stale or missing the area you touch, fix that section
> in the same PR instead of re-reading everything.

### Auth
- **Entry:** `server/controllers/authController.js`, `server/utils/otpStore.js`, `server/middleware/authMiddleware.js`; client `client/src/context/AuthContext.jsx`, `pages/UnifiedLogin.jsx`, `GoogleAuthDone.jsx`, `LinkedinAuthDone.jsx`.
- **Key fns:** `sendOtp`, `verifyOtp` (booking), `verifyOtpLogin` (session), `loginWithPhone`, `loginUnified`, `linkedinHostAuth`; `otpStore.set(id, otp, type)` / `otpStore.verify(id, otp, expectedType)`.
- **Invariants:**
  - OTP is **namespaced by type**. Login codes are `'login'`-typed, phone-keyed, delivered **to the phone only** (never emailed); `verifyOtpLogin` verifies `'login'` only. A booking code (`'booking'`, emailed to the booker) must **never** authenticate a session (phone-account-takeover guard, audit C2).
  - Host login (`/login-as-vendor`) is Google **or** LinkedIn (`linkedin_oidc`, behind flag `host_linkedin_login`, ships OFF) — never email/password.
  - Guest identity = phone (WhatsApp OTP). One identity across guest+host doors; `mode` = `'traveling'`/`'hosting'`. Superadmin is never reachable by phone OTP.
  - A phone on `PUT /api/auth/me` with no OTP proof is still an **open hole** (audit H1) — do not rely on `guest_phone` for identity.
- **Tables/flags:** `profiles`, `otp_codes`; flag `host_linkedin_login`.

### Payments (Razorpay + Route payouts)
- **Entry:** `server/controllers/paymentController.js`, `server/lib/pricingEngine.js`, `server/lib/subscriptionPricing.js`, `server/services/bookingCapture.js`, `server/services/routeTransferService.js`, `server/services/settlementService.js`; client `ServiceBooking.jsx` (handlePayment), `UpgradePlan.jsx`, `ProductPurchase.jsx`.
- **Key fns:** `createOrder`/`verifyPayment` (booking), `createProductOrder`/`verifyProductPayment`, `createVendorSubscription`/`verifySubscription`, `handleWebhook` (`payment.captured`/`failed`/`refund.processed`), `finalizeBookingCapture`, `computeBooking*` in `pricingEngine.js`.
- **Invariants:**
  - **Razorpay is the source of truth; verify signatures server-side; never trust client pricing** — always snapshot.
  - Webhook `payment.captured` **binds** before finalising: payment's `order_id` must equal the booking's `razorpay_order_id` **and** `amount` must equal `customer_total` (paise); **bail on any kinded payment** (`notes.kind`, e.g. `reschedule_fee`) so a fee capture can't flip the booking paid (audit C3). Exception: `course` payments go to `captureCourseOrder` (courseController), which fetches the Razorpay **order**, trusts only its notes, and checks the amount; a mismatch grants nothing and alerts an admin.
  - Pricing is caller-injected — **nothing about plans or rates is hardcoded** in `pricingEngine.js`. `commission% = plan row`; `commissionGst` is **extracted** (`commission − commission/(1+gstRate)`), not added. **TDS (194-O) + TCS (Sec 52) are flat 1% each on the base price**, govt's money, behind flag `tds_tcs_v2`. `payout = price − commission − razorpayFee − tds − tcs` on Pro appointments; on goods and Starter appointments the commission includes them, so `payout = price − commission` (extra no-PAN TDS still comes off a Starter appointment). See `docs/payment-model.md` v6.
  - Reschedule fee (`services/rescheduleFee.js`): the slot is checked **before** the fee order is created, and a captured fee no move has used covers the guest's next try. One payment backs one move (`reschedule_payments` unique index).
  - A paid booking/product is **not our sale** — we invoice only our fee + commission.
- **Tables/flags:** `bookings`, `product_purchases`, `plan_purchases`, `payout_requests`, ledger tables; flag `tds_tcs_v2`, `reschedule_fee`.

### Bookings
- **Entry:** `server/controllers/bookingController.js`, `server/services/availabilityService.js`, `server/services/bookingConfirmation.js`; client `ServiceBooking.jsx`, dashboard `Bookings.jsx`.
- **Key fns:** `createBooking`, `rescheduleBooking`/`confirmReschedule`, `cancelBooking`, `autoCompleteBookings`, `expireStalePendingBookings`, `processReminders`.
- **Invariants:**
  - Always **snapshot pricing** at creation. Double-booking guarded by availability + buffer.
  - Status writes should be **conditional** (`.eq('status', ...)`) so a cancel mid-batch isn't overwritten to `completed` (audit M5). Reschedule must check the old `scheduled_at` (audit H7, still open).
- **Tables/flags:** `bookings` (`payment_status`, `status`, `reminder_24h_sent`, `reminder_1h_sent`, `reschedule_status`, `coupon_id`), `availability`, `services`.

### Subscriptions / Plans
- **Entry:** `server/controllers/paymentController.js` (`createVendorSubscription`/`verifySubscription`), `server/services/planService.js`, `server/services/subscriptionReconciler.js`, `server/middleware/planMiddleware.js`; client `UpgradePlan.jsx`.
- **Checkout (2026-12-18):** paying for Pro happens only in `client/src/pages/upgrade/PlanCheckout.jsx` on the shared frame (Meeticulous wordmark, `host={{ meeticulous: true }}`). Dashboard: `/dashboard/upgrade/checkout?cadence=&src=`, full screen; the offer page, plan cards, cadence switch, gifted-Pro confirm and `?plan=` intent in `UpgradePlan.jsx` all navigate there. Onboarding: `/vendor-register/:slug/plan` (`PlansStep.jsx` = guard + `PlanCheckout mode="onboarding"`, Starter last = go live free). Pro yearly is picked first; both Pro options show a monthly price to the paisa. After Razorpay's success the plan is trusted only once `getMe` shows a non-free plan (webhook lag / failed read → "Still confirming", never `advanceToLive`).
- **Key fns:** `attachPlan` (sets `req.vendorPlan`), `checkServiceLimit`, `activateFromSubscription` (charge webhook), `releaseOrphan`.
- **Invariants:**
  - **Limits always come from `subscription_plans.limits`** — never hardcode (`planMiddleware.js` reads `planData.limits?.services`).
  - Plans = **Starter** (free) / **Pro** (paid); `subscription_plans.name` is UNIQUE. (`premium_founding` is an archived copy of Pro for founding checkouts.)
  - On a plan **switch**, grant **only the proration credit** up front (status `pending`); the paid period is granted by the charge webhook (`activateFromSubscription`), which never shrinks the credit — don't grant a full period before payment (audit C4).
- **Tables/flags:** `subscription_plans`, `profiles` (`plan`, `plan_expires_at`, `subscription_status`, `current_period_end`), `plan_gifts`.

### Reminders & scheduled jobs
- **Entry:** `server/server.js` (cron wiring), `server/controllers/bookingController.js` (`processReminders`), `server/services/*Nudges.js`, `server/services/campaignWorker.js`, `server/services/**/*Reconciler.js`, `server/utils/notificationDedupe.js`.
- **Key fns:** `scheduleCron(fn, ms)` (guarded by `CRONS_ENABLED`), `runLocked('reminders', …)`, `processDue` (campaigns), `alreadyNotified(...)`.
- **Invariants:**
  - Dedupe is **fail-closed**: `alreadyNotified` queries real columns (`event_key`, `destination`, `payload->>dedupe_key`) and treats a query error as "already sent" — a broken check must never cause a re-send storm (audit C5). The 7 nudge flags were flipped **OFF** on prod; re-enable only with the dedupe fix live.
  - Long-interval (24h) jobs still on raw `setInterval` never fire on a host that restarts daily (audit M13) — fix only after C5.
- **Tables/flags:** `notification_logs`, `in_app_notifications`; the nudge feature flags (activation/dormancy/festival/human/empathy/review/community-onboard).

### Calendar
- **Entry:** `server/config/google.js` (`createCalendarEvent`, `hasCalendarScopes`), used in `bookingController.createBooking` + `paymentController.verifyPayment`; client `pages/onboarding/CalendarStep.jsx`.
- **Invariants:** OAuth tokens live in **`profile_private`** (since v3.24), not `profiles`; `profiles` keeps `google_calendar_connected`/`calendar_skipped`/`google_id`. `google_calendar_connected` is set only when calendar scopes are granted.
- **Tables/flags:** `profile_private`, `profiles`.

### Admin
- **Entry:** `server/controllers/adminController.js`, `adminAuthController.js`, `server/middleware/adminMiddleware.js`, `server/lib/adminPermissions.js`; client `pages/admin/*` (login `/backstage`).
- **Invariants:**
  - Admin auth is a **separate door + separate JWT** from host/guest auth — never phone OTP. Permissions are embedded in the admin JWT **at sign-in**, so a permission grant (migration) takes effect on the admin's **next login**, not immediately.
  - Roles: `super` (wildcard), `operations`, `support` — permissions in `lib/adminPermissions.js` are the source of truth; migrations must match it.
- **Tables/flags:** `admin_users`, permission columns; `operations`/`support`/`super` roles.

### Middleware & security (DB access boundary)
- **Entry:** `server/middleware/` (`authMiddleware`, `adminMiddleware`, `planMiddleware`, `security`, `validate`, `ipGuard`, `requireFeature`, `communityGate`, `rateLimitStore`); `server/lib/clientIp.js`.
- **Invariants:**
  - **Every product write goes through the Express API with the service_role key** — the browser uses supabase-js for **auth + realtime only**, never a PostgREST table write. `anon`/`authenticated` have **no INSERT/UPDATE/DELETE grant** on public tables (v3.206) and only column-scoped SELECT on `profiles` (v3.205). A new view must set `security_invoker = true`; a function the browser calls needs an explicit GRANT (v3.186). Guarded by `tests/unit/lockdownAnon*Migration.test.js`.
  - `security.js` regex → 24h IP ban is **over-broad** and cross-site triggerable (audit M9) — treat as a known hazard.
- **Tables/flags:** all public tables (grants); `feature_flags` (60s cache, **fail-open** on read error — audit M12).

---

# Feature Map — Meeticulous

## 1. Public Host Profile
**Purpose:** Guest-facing creator page showing bio, services, reviews, products.
- **Primary:** `client/src/pages/HostProfile.jsx`
- **API:** `GET /api/host/:username` → `hostController.getHostProfile`
- **Supporting:** `themeUtils.js`, `ServiceDetail.jsx`
- **DB Tables:** `profiles`, `services`, `reviews`
- **Closed page** (`profiles.page_closed`, v3.279, or a suspended host, `profiles.is_banned`): `server/services/hostPage.js` is the only place that asks. The reason is a code, `HOST_PAGE_CLOSED` or `HOST_SUSPENDED`; suspended wins when both are true and needs no migration; suspended guests are ignored. Public GETs under a username use its `openHostPage` guard (404 with the code), new sales use `refuseClosedSale` (409 with the code, before any row or order), lists filter on `closedHosts()`. Any code that writes `is_banned` must pass the saved rows to `suspensionChanged()`, so the page closes or returns at once. The app shows `client/src/components/common/HostPageClosed.jsx` on every URL under the username and in the embed: grey banner, icon, heading, one sentence, nothing of the host. Buyers' product and course replies also carry `closed_code`. A new public host surface or sale must do the same; `tests/unit/closedHostPage.test.js` holds the list. Never ask it in payment verify, webhooks, renewals or anything about an existing booking. Paid buyers still get the product page (`?dl=` or signed in) and course page, marked `page_closed: true` and `private, no-store`. Set by the host (`PUT /api/host/profile`) or admin (`POST /api/admin/host360/:id/actions/close-page`). Different from Hidden (`is_indexable = false`), which keeps the page open.
- **Related:** Service Booking, Service Detail

---

## 2. Service Booking Flow
**Purpose:** Full guest booking journey — date/time selection, details form, OTP, payment, confirmation.
- **Primary:** `client/src/pages/ServiceBooking.jsx`, laid out by the shared checkout frame
  `client/src/components/checkout/CheckoutFrame.jsx` (+ `CheckoutSheet.jsx`, `styles/checkout.css`).
  The frame is meant for every checkout (products, courses, memberships, host plan next): host bar
  ("Services by <name>"), step on the left, summary + main button on the right on desktop; on a phone
  the price button opens the summary sheet and the main button is pinned at the bottom. No global
  navbar or footer on this route (App.jsx `isBookingPage`). Fields are underlines, never boxes.
- **Route:** `/:username/booking/:serviceSlug`
- **Steps:** `time` → `details` → `otp` (guests only) → `payment` (paid) → `confirmed`. There is no
  "review and pay" screen: once the booking exists Razorpay opens by itself, if the server's total is the
  one the guest was shown. `payment` is what shows when that window closes, fails, the total changed
  (`review`) or the slot went (`gone`, "Pick another time").
- **Membership checkout** (`/:username/membership/:tierSlug/checkout`, same frame, "Membership by"):
  `client/src/components/profile/MembershipCheckout.jsx`, rendered alone by `HostProfile.jsx`
  (no profile chrome). Left: the member pass with the guest's name + benefits, then `details` →
  `code` (guests) or one `confirm` step (signed in) → Razorpay / free join → crew → done. Right: the
  price breakdown (tier, Platform Fee ₹0, upgrade credit). Money path unchanged:
  `utils/membershipCheckout.js` (`expectDueInr` stops an upgrade whose server quote differs from the
  preview in `membershipPricing.previewUpgrade`). The listing's quick-join pop-up is gone: a guest's
  Join/Subscribe and `?join=` go to this page; a signed-in free join stays one tap.
- **Membership page v2** (flag `membership_storefront_v2`): `client/src/components/profile/MembershipStorefront.jsx`, `utils/membershipCompare.js`; benefits rules `server/lib/membershipBenefits.js`, access `server/services/membershipEntitlements.js`; host editor `client/src/pages/catalog/BenefitRows.jsx`; member pages `client/src/pages/MyMembership.jsx` (one membership, with its pass), `MembershipReceipt.jsx`; terms `client/src/pages/MembershipTerms.jsx` (version in `config/membershipTerms.js`, both sides); set-up `server/scripts/setupCollective.js`.
- **Membership pass style** (founder, 2026-12-23): one family per program, one colourway per tier (`client/src/components/membership/PassStylePicker.jsx`, used by `pages/Memberships.jsx` and `pages/catalog/TierEditor.jsx`; names in `utils/passStyles.js` = `server/lib/passStyles.js`). Lock, enforced in `server/controllers/membershipController.js`: the family locks once anyone has ever joined, a tier's colour while any membership row, current or ended, is on it or moving to it (a plan change overwrites `tier_id`, so a tier everyone has left unlocks). `GET /api/memberships/mine` reports it as `style_lock`; a refused save answers `style_locked`. If members can't be counted, the change is refused.
- **Members of a suspended host:** `server/services/community/suspendedHostEmails.js` asks each paying member to cancel the payment in their own payment app (event `MEMBERSHIP_HOST_SUSPENDED`, one template). Up to four times per suspension: at once (`hostPage.suspensionChanged`), then 7, 3 and 1 days before the next payment (hourly job `suspended-host-emails`, 9am to 9pm IST). One a day; stops when the member cancels, the membership ends or the suspension is lifted. It only reads: nothing changes at Razorpay or on the membership. What was sent is in `notification_logs`; one suspension is told from the next by the last lift in `admin_audit_logs`, because `profiles.sessions_valid_after` also moves when a suspended host signs in. The renewal reminder, payment-failed and new-post notices are silent for a suspended host.
- **Membership plan changes:** `server/services/membershipPlanChange.js` (rules and settling), `membershipBillingService.js` (first payment, renewal, ending), `membershipReconciler.js` (hourly). Client: `client/src/utils/membershipCheckout.js` and `/user/memberships` (`MyMemberships.jsx`).
- **Guest pass folders** (`/user/memberships`): `client/src/utils/passFolders.js` (which folder, what each pass says), `client/src/components/membership/PassFolder.jsx`, `PassGallery.jsx` (the open folder), `client/src/styles/passFolders.css`; the card is `components/membership/MemberPass.jsx`; approved look `designs/member-pass-cards/guest-wallet.html`.
- **API Calls:**
  - `GET /api/host/:username/:slug` — load service + host
  - `GET /api/bookings/slots?host_id=&date=` — booked slots
  - `POST /api/auth/send-otp` — send OTP
  - `POST /api/auth/verify-otp` — verify OTP
  - `POST /api/bookings` — create booking
  - `POST /api/payment/create-order` — Razorpay order
  - `POST /api/payment/verify` — verify payment
- **Server:** `bookingController.js`, `authController.js`, `paymentController.js`
- **DB Tables:** `bookings`, `services`, `profiles`, `availability`, `otp_codes`
- **Dependencies:** `pricingEngine.js`, `otpStore.js`, Razorpay SDK, Google Calendar
- **Related:** OTP Verification, Payments, Host Profile
- **Website widget (inline embed):** `client/public/embed.js` turns `<div class="meeticulous-embed" data-username data-service?>`
  into an iframe of `/embed/:profileSlug[/:serviceSlug]` (`pages/embed/EmbedBooking.jsx`: service list, or
  `ServiceBooking` wrapped in a shell that posts its height to the parent, keeps `/embed/*` links in the frame and
  opens every other link in a new tab, and shows "Powered by Meeticulous" unless `host.show_branding === false` — set server-side by `planService.showsBranding`, expiry-aware, on `GET /api/host/:username` and `/:username/:slug`). Payment (Razorpay) runs inside
  the frame (`allow="payment"`). Modes (`data-mode`): `inline` (auto-height), `popup` (button → modal; the host's own
  child element can be the trigger) and `floating` (corner button, one per page). Popup frames are named
  `meeticulous-popup`, so the shell skips height posting and lets them scroll.
  Frame ↔ page messages: `meeticulous:ready` (frame) → `meeticulous:prefill` (embed.js, from `data-name/email/phone`,
  posted only to our origin, kept in the frame's sessionStorage; fills EMPTY fields via `ServiceBooking`'s `prefill`
  prop) and `meeticulous:booking_confirmed` (frame, from `ServiceBooking`'s `onConfirmed` — PII-free) → embed.js fires
  a bubbling `meeticulous:booking` DOM event, pushes `meeticulous_booking` to GTM `dataLayer`, and follows
  `data-redirect` (+`booking_id`) after 1.5s. Only `/embed/*` may be framed: `client/vercel.json` scopes `X-Frame-Options`
  to everything else. `embed` is a reserved first segment (client + server lists).
  Host gets the code from Dashboard → Your page. WordPress plugin source: `integrations/wordpress/`
  (rebuild `client/public/downloads/meeticulous-booking.zip` with `python integrations/wordpress/build-zip.py`).

---

## 3. OTP Verification
**Purpose:** Guest identity verification before creating a booking (unauthenticated users only).
- **Primary:** `server/utils/otpStore.js`, `server/controllers/authController.js` (sendOtp/verifyOtp)
- **DB Table:** `otp_codes` (email PK, otp, expires_at, type, phone)
- **Routes:** `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`
- **Client:** Inline in `ServiceBooking.jsx` (OTP step)
- **TTL:** 10 minutes. Single-use (deleted on verify). Upsert on re-request.
- **Note:** Logged-in users skip OTP entirely (`BUG-16` fix)
- **Related:** Service Booking Flow, Password Reset

---

## 4. Payments (Razorpay)
**Purpose:** Service booking payment + plan subscriptions + digital product purchases.
- **Primary:** `server/controllers/paymentController.js`
- **Routes:** `/api/payment/*`
- **Client:** `ServiceBooking.jsx` (handlePayment), `UpgradePlan.jsx`, `ProductPurchase.jsx`
- **Webhooks:** `POST /api/payment/webhook` (raw body middleware)
- **DB Tables:** `bookings` (payment_status, payment_id), `plan_purchases`, `product_purchases`
- **Dependencies:** Razorpay Node SDK, `pricingEngine.js`
- **Related:** Service Booking, Plan Management, Digital Products

---

## 5. Host Dashboard
**Purpose:** Host management UI — bookings, services, availability, earnings, profile.
- **Primary:** `DashboardLayout.jsx` wraps all `/dashboard/*` pages
- **Protected:** `ProtectedRoute.jsx` gates all dashboard routes
- **Pages:** `Dashboard.jsx`, `Bookings.jsx`, `Earnings.jsx`, `Availability.jsx`, `ProfileSetup.jsx`, `Payouts.jsx`, `Transactions.jsx`, `UpgradePlan.jsx`
- **Service sub-pages:** `ServicesList.jsx`, `AddService.jsx`, `EditService.jsx`, `ServiceForm.jsx`
- **API:** `/api/host/*`, `/api/bookings/host`, `/api/vendor/*`, `/api/services/*`
- **DB Tables:** `profiles`, `services`, `bookings`, `availability`, `payout_requests`
- **Related:** Service Management, Availability, Pricing

---

## 6. Service Management (v2)
**Purpose:** CRUD for host services with rich fields, slugs, toggle, duplicate.
- **Primary Server:** `serviceController.js` + `serviceRoutes.js` (`/api/services/*`)
- **Primary Client:** `ServicesList.jsx`, `AddService.jsx`, `EditService.jsx`, `ServiceForm.jsx`
- **DB Table:** `services` (slug unique per host, grace_period_minutes, thumbnail_url)
- **Middleware:** `attachPlan`, `checkServiceLimit`
- **Plan Limits:** Explorer=3 active services, Creator=15, Professional=unlimited
- **Related:** Host Dashboard, Service Booking, Public Profile

---

## 7. Availability Management
**Purpose:** Host sets weekly schedule (JSON), blocked dates, timezone, buffer minutes.
- **Primary Server:** `hostController.js` (setAvailability, getAvailability)
- **Primary Client:** `Availability.jsx`
- **Routes:** `GET/PUT /api/host/availability`
- **DB Table:** `availability` (weekly_schedule JSONB, blocked_dates JSONB, timezone, buffer_minutes)
- **Used by:** `ServiceBooking.jsx` (slot generation), `bookingController.js` (timezone, buffer)
- **Related:** Service Booking, Double-booking Prevention

---

## 8. Authentication
**Purpose:** Host + guest auth via Supabase Auth + custom profile layer.
- **Primary Server:** `authController.js`, `authMiddleware.js`
- **Primary Client:** `AuthContext.jsx`, `Login.jsx`, `VendorSignup.jsx`, `UserSignup.jsx`
- **API Routes:** `POST /api/auth/register/vendor` and `/register/user` (both retired, 410), `/login`, `/me`, `/google`, `/forgot-password`, `/reset-password`
- **DB Tables:** `profiles` (extends `auth.users`), `otp_codes`
- **Session Storage:** `localStorage['user']` = `{ token, refresh_token, id, name, email, role, username, plan, ... }`
- **Auto-refresh:** 401 interceptor in `api.js` calls `supabase.auth.refreshSession()`
- **Host LinkedIn login** (flag `host_linkedin_login`, fails closed): `POST /api/auth/linkedin/host` (`linkedinHostAuth`), client `LinkedinAuthDone.jsx` (`/auth/linkedin/done`), `startLinkedinHostAuth` in `AuthContext.jsx`, button `components/ContinueWithLinkedIn.jsx` (HostLogin, BecomeAHost, onboarding/GoogleStart, HomeHero, InviteLanding). **Connect LinkedIn** (signed-in host, LinkedIn Verified badge page): `connectLinkedin` in `AuthContext.jsx` → same `/auth/linkedin/done` → `POST /api/auth/linkedin/verify`; keeps the host's session
- **Related:** OTP Verification, Admin Auth

---

## 9. Admin Panel
**Purpose:** Platform management — users, bookings, services, settings.
- **Primary Server:** `adminController.js`, `adminAuthController.js`
- **Primary Client:** `pages/admin/` (AdminOverview, AdminUsers, AdminBookings, AdminServices, AdminSettings)
- **Login:** `/backstage` → OTP-based admin auth → `bas_admin` localStorage key
- **Routes:** `/api/admin/*`, `/api/admin-auth/*`
- **Middleware:** `adminMiddleware.js` (separate JWT from host auth)
- **Memberships** (`/admin/memberships`, view only, `professionals.view`): `pages/admin/AdminMemberships.jsx` → `GET /api/admin/memberships` (`membershipAdminController.js`). Every host's program, passes and member counts; no edits, revenue or member names.
- **Related:** Platform Settings

---

## 10. Plan Management
**Purpose:** Subscription plans with feature gates and commission tiers.
- **Primary:** `planMiddleware.js`, `paymentController.js` (subscribePlan/verifySubscription)
- **Client:** `UpgradePlan.jsx`
- **Plans:** `free` (Starter, ₹0), `premium` (Pro, ₹199/mo or ₹1,199/yr incl. GST)
- **DB Tables:** `profiles` (plan, plan_expires_at), `plan_purchases`
- **Commission:** Starter 9% of appointments, 12% of products/courses/memberships; Pro 0% / 6% (goods and Starter appointments all-in). Stored in `subscription_plans.commission_rates`, read through `planService.getRate`, edited in Admin → Plans; website copy in `client/src/data/plans.js`.
- **Related:** Pricing Engine, Payments

---

## 11. Digital Products
**Purpose:** Hosts sell downloadable digital products.
- **Primary:** `productController.js`, `productRoutes.js`
- **Client:** `Products.jsx` for the dashboard, `ProductPurchase.jsx` for the public product page (and its download step, opened by the email link `?dl=`), and `ProductCheckout.jsx` for checkout on the shared checkout frame (`components/checkout/*`, same as service booking, 2026-12-18).
- **Public routes:** `/:username/products/:productSlug` (and the old `/:username/product/:id`) for details; `/:username/products/:productSlug/checkout` for checkout (no site navbar/footer, App.jsx `isBookingPage`).
- **Checkout steps:** details → code (guests only) → Razorpay opens by itself when the server's total is the one shown → confirming (CheckoutCrew) → done. Free products skip State and payment. Lost link: "Already bought it? Get your link again" (email code → `POST /api/products/resend-link`).
- **API routes:** `/api/products/*`, `POST /api/payment/create-product-order`, `POST /api/payment/verify-product`, `POST /api/bookings/coupon/validate` (with `product_id`, coupon preview). The code is sent to WhatsApp and email and keyed on the phone, like booking (`otpStore.verifyContact`, which still accepts an email-keyed code); a signed-in buyer skips it. The paid order takes `buyer_state`, `buyer_gstin`, an optional `buyer_address` (≤255 chars) and `coupon_code`.
- **Notifications:** the link email (`utils/productEmail.js`), plus `PRODUCT_DOWNLOAD_READY` (buyer link on WhatsApp) and `PRODUCT_SOLD_VENDOR` (host sale alert: email + bell + WhatsApp) from `notifyProductWhatsApp`, on a new paid sale (verify-product or the webhook) or free download. WhatsApp is switched per event in `notification_events` (v3.266); templates in `docs/aisensy-template-spec.md`.
- **File uploads:** `ProductEditor.jsx` → `uploadController.js`. Flag `r2_product_files` (off) sends new files up to 100 MB straight to Cloudflare R2; otherwise 2 MB to Supabase. Stores in `server/services/storage/`; see `docs/storage.md`.
- **DB Tables:** `products`, `product_purchases`
- **Plan limit:** Starter allows three active products. Pro allows unlimited products.
- **Related:** Payments, Plan Management

---

## 12. Reviews
**Purpose:** Guests leave reviews on completed bookings.
- **Primary:** `reviewController.js`, `reviewRoutes.js`
- **Routes:** `POST /api/reviews`, `GET /api/reviews/:username`, `GET /api/reviews/booking/:id`
- **DB Table:** `reviews`
- **Host turned reviews off:** `profiles.reviews_enabled` (v3.282, default on). `server/services/hostReviews.js` is the one check; every public read that shows a review, rating, quote or the Five Star badge asks it, and `tests/unit/hostReviewsOff.test.js` lists them. Switch: `components/dashboard/GuestReviewsSwitch.jsx`, in Settings → Account and `ProfileSetup.jsx`.
- **Related:** Public Profile, Bookings

---

## 13. Booking Reminders
**Purpose:** Automated 24h and 1h reminder emails to guests and hosts.
- **Primary:** `bookingController.processReminders()` — called every 5 min from `server.js`
- **Flags:** `reminder_24h_sent`, `reminder_1h_sent` on booking row
- **Related:** Service Booking, Email

---

## 14. Reschedule Flow
**Purpose:** Host or guest reschedules a booking. Host reschedules require guest acknowledgement.
- **Primary:** `bookingController.rescheduleBooking`, `bookingController.confirmReschedule`
- **Routes:** `PUT /api/bookings/:id/reschedule`, `GET /api/bookings/:id/confirm-reschedule?token=`
- **DB Fields:** `reschedule_status`, `reschedule_ack_token`, `reschedule_acknowledged_at`
- **Related:** Bookings, Email

---

## 15. Google Calendar Integration
**Purpose:** Auto-create Google Meet events for confirmed online bookings.
- **Primary:** `config/google.js` → `createCalendarEvent()`
- **Used in:** `bookingController.createBooking`, `paymentController.verifyPayment`
- **Tokens:** live in `profile_private` (since v3.24), not `profiles`. `profiles` keeps `google_calendar_connected`, `calendar_skipped`, `google_id`.
- **OAuth route:** `GET /api/auth/google?return=…` (return allowlist: `/dashboard`, `/vendor-register/<slug>/calendar`), `GET /api/auth/google/callback`
- **Scope check:** `hasCalendarScopes` in `config/google.js`. The callback sets `google_calendar_connected` only when calendar scopes are granted; cancel/errors redirect with `?google=denied|error`.
- **Skip endpoint:** `POST /api/onboarding/skip-calendar` (sets `calendar_skipped`; exposed as `calendarSkipped` in onboarding status and `/auth/me`).
- **Onboarding step:** `client/src/pages/onboarding/CalendarStep.jsx` at `/vendor-register/:slug/calendar`; gated by `client/src/pages/onboarding/needsCalendar.js`.
- **Dashboard nudge:** `calendar` item in `client/src/lib/hostNudges.js`, rendered by `NextStepCard`.
- **Audit script (one-off):** `server/scripts/auditCalendarScopes.js` (dry run by default; `--apply` disconnects hosts with missing scopes or token errors).
- **Related:** Service Booking, Payments

---

## 16. Campaign Platform (Email + WhatsApp broadcasts) — shipped 2026-06-12
**Purpose:** Send targeted Email/WhatsApp campaigns to consented contact segments (distinct from triggered notifications).
- **Primary (client):** `client/src/pages/admin/AdminCampaigns.jsx` (route `/admin/campaigns`)
- **Services (server):** `contactsService.js` (audience sync), `segmentService.js` (consent-enforced resolve), `campaignService.js` (create/launch/stats), `campaignWorker.js` (throttled, 60s in `server.js`), `whatsappTemplateService.js` (variable mapping), `communicationEngine.enqueueCampaignEmail`
- **Controller/API:** `campaignAdminController.js` → `/api/admin/campaigns/*` (contacts, segments, campaigns, wa-templates); webhook `whatsappWebhookController.js` → public `POST /api/notifications/aisensy/webhook`
- **DB Tables:** `contacts`, `segments`, `email_campaigns`, `campaign_recipients`, `whatsapp_templates`, `email_logs.campaign_id` (migrations v2.6, v2.7)
- **Perms:** `campaigns.view` / `campaigns.manage`
- **Dependencies:** `communicationEngine` (email queue/Resend), `aisensyService` (WhatsApp), `notificationEngine.logResult`
- **Reference:** `docs/communication-campaigns-architecture.md`; **guides:** `docs/guides/email-campaigns.md`, `whatsapp-campaigns.md`, `aisensy-onboarding.md`, `segments-and-consent.md`
- **Related:** Email Communication Engine, Notification System

---

## 17. Service Categories — redesign (branch `feat/service-categories`)
**Purpose:** Profession-scoped categories for services; each service stores a validated `(category, primary_category)` pair, feeding both host UX and public SEO landing pages.
- **Primary (server):** `server/lib/serviceCategory.js` (`resolveAndValidateCategory` → `{ok,value,primary}`), `serviceCategoryController.js` (admin CRUD + cached public list), `servicesDirectoryController.js` (SEO landing payloads), `exploreController.js` (`listServices` — one cached list per type, `explore:v7:*`; tab counts; `type=auto`), `lib/exploreResolve.js` (one search across every page; typed price, profession and product type become filters), `lib/exploreChoose.js` (which page a search opens), `services/exploreGoods.js` (courses and products as search entries; paid ones only while `payoutEligibility.readySellers` says the host can sell), `services/searchControls.js` (hidden items, shared by every list), `searchAdminController.js` (search console: scores, hide, pins, try a search) + `server/lib/scoreBreakdown.js`; new ranking behind flag `explore_ranker_v2`: `server/lib/exploreRank.js` + `exploreTrust.js` + `server/services/exploreTrustInputs.js` + `server/lib/exploreSearch.js` (deterministic query parse: topic words + city + mode, synonyms, prefix match, exact→partial→relaxed fallbacks surfaced as `meta.match`)
- **Writers (both stamp the pair, with 42703 schema fallback):** `serviceController.js` (`/api/services`), `hostController.js` (`/api/host/services`, `PUT /api/host/categories` — profession change de-categorises services and returns `services_cleared`)
- **Routes:** `/api/service-categories/*` (public, cached `svccat:`), `/api/admin/service-categories/*` (admin, 4 mutations bust `svccat:`+`svcdir:`+sitemap cache), `/api/services-directory` + `/api/services-directory/:profession` (cached `svcdir:`), `/api/explore` (`type`, `prefer`, `kind`, `category`/`service` params — `service` requires `category` else 400)
- **Client:** `ServiceCategoryPicker` (dashboard `ServiceForm` + onboarding `FirstServiceStep`), `CategoriesSection.jsx` (profile settings, shows `services_cleared` toast), Explore hub: `pages/Explore.jsx` (`/explore` start page), `pages/ExploreResults.jsx` (`/explore/{services,hosts,courses,products}`), `components/explore/*` (search bar, filters, suggestions, docking, tabs, cards), `config/exploreTypes.js` + `utils/exploreUrl.js` (open types, address ↔ filters), search console `pages/admin/search/*` (`/admin/search`, `/admin/search/{queries,listings,try,pins,hidden}`; tracking: `components/explore/TrackedResults.jsx` + `utils/searchView.js` → `searchViewController.js`), `ServicesDirectory.jsx` (`/services`) + `ProfessionServices.jsx` (`/services/:profession`) with `ServiceCategoryCard` + `professionIcons.js`
- **DB Tables:** `services` (`category`, `primary_category`), `service_categories` (`primary_category`, `slug`, `name`, `description`, `icon`)
- **Migration:** `v3.60_service_category_integrity.sql` — composite FK + CHECK + SEO columns. **PENDING both DBs**
- **Seed:** `server/config/serviceCategorySeed.js` + `server/scripts/seedServiceCategories.js` (gap-fills `description`; re-run after v3.60)
- **SEO:** `/sitemap-professions.xml` sitemap-index child (`sitemapController.js`)
- **Related:** Service Management, Host Dashboard, SEO + Sitemap

---

## 18. Blog (`/blog`) — DB-backed (v3.74), index redesign + paging 2026-07-16
**Purpose:** Public build-in-public blog. Content lives in the `blogs` table; presentation (category colours, generated card/hero art) lives in the client.
- **Primary (client):** `client/src/pages/Blog.jsx` (index `/blog`; groupings in `client/src/data/blogIndex.js`), `client/src/pages/BlogPost.jsx` (`/blog/:slug`: hero image over the maroon seam, then contents list / article / sign-up ad; parts in `client/src/components/blog/`), `client/src/components/blog/BlogHeroThumbnail.jsx` (generated SVG art — used by BOTH the post hero and the index cards; takes its canvas as `w`/`h`)
- **Presentation source:** `client/src/data/blogPosts.js` — `CATEGORY_THEME` (`band` = hero/CTA, `accent` = body links, `chip*` = index chips; `chipFg` doubles as the card hover colour `--card-hov`), `themeFor`, `AUTHOR_URL`. The `BLOG_POSTS` array is legacy seed data; live content comes from the API.
- **Controller/API:** `server/controllers/blogController.js` → `GET /api/blogs` (returns **every** post in one payload — the index pages client-side off this), `GET /api/blogs/:slug`
- **Comments + reactions (v3.257):** `server/controllers/blogCommentController.js` → `GET/POST /api/blogs/:slug/comments`, `POST /api/blogs/:slug/reaction`; admin `GET/PATCH /api/admin/blog-comments`. Signed-in people comment as their host or guest self; visitors enter a code sent to their email (otpStore type `blog_comment`, never a login). Comments are live at once; one with a link waits as `pending`. The updates box goes through `subscribeEmail` (emailPublicController)
- **Admin:** `client/src/pages/admin/AdminBlogs.jsx` (route `/admin/content/blogs`) = held, live and rejected comments, perms `community.view` / `community.moderate`
- **DB Tables:** `blogs` (`body` = jsonb block array; migration v3.74; `summary` v3.257), `blog_comments`, `blog_reactions`
- **List page:** no paging. Search (`?q=`, matching in `client/src/utils/blogSearch.js`: any word order, related words, one typo) and `?topic=` filter in the browser and stay canonical to `/blog`; every post is linked in "Newest first", folded rows included. Topics come from `blogClusters.js` tags via `topicOf()`; edit "Start here", professions and steps in `blogIndex.js`
- **Redirects:** `/blogs` + `/blogs/:slug` → `/blog*`. **Two layers, both needed:** `client/vercel.json` `redirects` (301 at the edge, for crawlers) and `BlogsRedirect` in `App.jsx` (local dev + in-app `<Link>` nav). `blogs` is in `client/src/config/reservedSegments.js`
- **Styling landmine:** `.blog-link` in `index.css` draws the body-link hover underline as a **background-image**, not an `::after` — prose links wrap, and an absolute `::after` only covers the first line box
- **Tests:** `client/src/pages/__tests__/Blog.test.jsx` (paging, clamp, pager, byline)
- **Related:** SEO + Sitemap, Admin Panel

---

## 19. Notification System (email + WhatsApp + in-app) — overhauled 2026-08-29 (v3.130–v3.132)
**Purpose:** One engine dispatches every lifecycle event to email, WhatsApp, and the in-app bell; admins toggle channels per event.
- **Engine (server):** `services/notificationEngine.js` — `send({event, data})` fans out to email (`services/email/communicationEngine.js`), WhatsApp (`services/aisensyService.js`), and in-app (`utils/inAppNotify.js`), each gated by `notification_events.{email,whatsapp,in_app}_enabled`. Never throws; 60s config cache; schema-fallback safe.
- **In-app writer/reader:** `utils/inAppNotify.js` (`inAppNotify` insert w/ `dedupe_key`; `resolveInApp` clears on fix) → `in_app_notifications` table. Feed API `routes/notificationRoutes.js` → `controllers/notificationController.js` (`GET /`, `POST /read-all`, `PATCH /:id/read`, `GET /channel`).
- **Real-time:** `utils/realtimeBroadcast.js` broadcasts to an HMAC topic (`utils/notifChannel.js`); client `hooks/useLiveNotifications.js` subscribes both bells (`components/common/DashboardLayout.jsx` NotifBell, `Navbar.jsx`).
- **Templates/config:** `config/emailTemplates.js` + `scripts/seedEmailTemplates.js` (seed BOTH DBs); WhatsApp campaigns keyed by `notification_events.campaign_name`. **AiSensy "Booking Confirmed" = 4 body params exactly** (confirmed) / 5 (reminder) — see `bookingController.js` `customerParams`/`vendorParams` and `services/bookingConfirmation.js`; guard `tests/unit/bookingConfirmedParams.test.js`.
- **Admin console:** `client/src/pages/admin/AdminNotifications.jsx` + `NotificationBell.jsx` (the bell dot = ops work-queue from `controllers/opsAdminController.js`, NOT unread).
- **DB Tables:** `in_app_notifications` (v3.39; `dedupe_key` v3.131; `resolved_at` v3.132), `notification_events` (`in_app_enabled` v3.130), `notification_logs`, `email_logs`.
- **Migrations:** `v3.130_notification_in_app_channel`, `v3.131_in_app_notifications_dedupe`, `v3.132_in_app_notifications_resolution` (all applied BOTH DBs 2026-08-29).
- **Related:** Booking Reminders, Payments, KYC, Subscriptions, Admin Panel

## 20. Community (`/community`) — Phase 1 built 2026-11-03 (v3.185)
- **Spec / plan:** `docs/superpowers/specs/2026-11-03-community-design.md`, `docs/superpowers/plans/2026-11-03-community-phase-1.md`. Mockups: `docs/design/community-mockups.html`.
- **Server:** `routes/communityRoutes.js` → `controllers/communityController.js`; admin `controllers/communityAdminController.js` (routes in `adminRoutes.js`, perms `community.view` / `community.moderate`); bots `controllers/prerenderCommunity.js`.
- **Services:** `services/community/` — `store.js` (all DB access), `adminStore.js`, `text.js` (limits, phone/email/link guard, slugs, mentions), `visibility.js` (the ONE who-can-see rule), `serialize.js` (the ONE author serializer — guests: first name only), `indexable.js`, `cursor.js`, `jsonLd.js`, `notify.js`.
- **Gate:** `middleware/communityGate.js` — flags `community` / `community_writes` / `community_tithi` / `community_ads` (all OFF + fail-closed); early access via `community_members.early_access` or badge official/staff; terms version `2026-11-v1`; per-account limiters.
- **Client:** `pages/community/*`, `components/community/*`, `services/communityApi.js`, `utils/communitySeo.js` (JSON-LD, parity-tested against `server/tests/fixtures/community-jsonld.json`); admin `pages/admin/community/*`; edge bot routing for `/community` in `client/middleware.js`.
- **Team profiles** (`/community/tithi`, `/agent-tithi`, `/community/sndatarkar`): `components/community/TeamProfile.jsx` + `teamProfile.css`, words in `pages/community/teamProfiles.js`; month of activity from `server/services/community/teamProfile.js` (`GET /api/community/team/:slug`, team members only).
- **DB:** 18 `community_*` tables (v3.185). Counters are trigger-owned — never write them from app code.
- **Launch checklist:** name Grievance Officer (`CommunityGuidelines.jsx` placeholders), daily moderation owner, seed 20–30 posts with early access, re-add the llms.txt community line, then flip `community` + `community_writes`.

## 21. Host booking webhooks (Pro) — built 2026-12-16, flag `host_webhooks` OFF
- **Spec / plan:** `docs/superpowers/specs/2026-12-16-host-webhooks-design.md`.
- **Server:** `routes/hostWebhookRoutes.js` → `controllers/hostWebhookController.js` at `/api/host-webhooks` (NOT `/api/webhooks`, which is incoming provider hooks); `services/hostWebhooks.js` (store, sign, send, retry; `enqueueBookingEvent` is called in the background from the booking code); `lib/webhookHttp.js` (the one outbound helper; refuses private addresses at connection time); retry job in `server.js` every 5 min.
- **Client:** `pages/settings/WebhooksPanel.jsx` + `webhooksModel.js` (Settings → Integrations).
- **Rules:** limit from `subscription_plans.limits.webhooks`, never hardcoded; a webhook failure never blocks a booking; no commission, GST, TDS/TCS, payout or Razorpay data in the payload; guest phone IS sent at booking time (founder, 2026-12-16; exception noted in `lib/contactVisibility.js`).
- **DB:** `host_webhooks`, `host_webhook_deliveries` (v3.263, applied 2026-12-17, see `database-schema.md`).
- **Erasure:** when erasing a guest by hand, also remove their rows from `host_webhook_deliveries`: their name, email and phone are in `payload`, kept for up to 30 days.
- **Before launch (checklist; only the migration in step 1 is done):**
  1. Done 2026-12-17: `v3.263` applied, `limits.webhooks` is 3 on `premium` and `premium_founding`, the service role can read both tables. Still to confirm after the ship: the next `host-webhooks-prune` run in `job_runs` says `ok`. Until the migration it says `skipped:no_table`, and the next run can be up to 24 hours later.
  2. Privacy page: the new sentence is approved (2026-12-16). Set the page's "Last updated" date (`Privacy.jsx`, currently 10 December 2026) and decide whether users need extra notice of the change (policy section 12, "Changes to this Policy").
  3. Publish the help article: `git mv docs/drafts-help/webhooks.md docs/help/webhooks.md`; add `{ slug: 'webhooks', category: 'Hosts' }` to `client/src/content/helpDocsList.js`; add `'webhooks'` to `HELP_DOC_SLUGS` in `server/services/sitemapService.js` (and check `sitemapService.test.js`); optionally add it to the top-articles list in `client/scripts/llmsTxt.mjs`. Re-check the Make / Pabbly / Zapier steps and bump `last_verified`.
  4. Fix text that says the opposite once live: `docs/help/feature-overview.md:30` ("No Zapier, public API, or webhooks"), `docs/help/whats-not-supported-yet.md:9-11`, `server/scripts/data/botFaqs.json:63-64` ("do you integrate with zapier?" answered "Not yet"). Other live text found by search: `client/src/pages/enterprise-v2/components/FAQ.jsx:34,46`, `FeatureHighlights.jsx:31`, `Integrations.jsx:27` (Webhooks `planned: true`), `SolutionsTabs.jsx:120` (all say webhooks are "planned" on /enterprise); `client/src/pages/ProfileSetup.jsx:109` (Zapier in `MORE_INTEGRATIONS`, "Coming soon"); `client/src/pages/for/ArchitectPage.jsx:565` ("through our API and Zapier": there is no public API); `client/src/data/blogPosts.js:6205` (comparison row, check it still reads right). Note `IntegrationsPane.jsx` no longer lists Zapier as coming later (already done).
  5. Reseed the bot: merging doc/FAQ changes to `main` triggers `.github/workflows/reseed-bot-kb.yml` (runs `seedKnowledgeBase.js` for `kb_chunks` from `docs/help/*.md`, and `seedBotFaqs.js` for `bot_faqs` from `botFaqs.json`, against the prod DB); or run by hand from `server/` with `.env`: `node scripts/seedKnowledgeBase.js`, `node scripts/seedBotFaqs.js`. Needs `VOYAGE_API_KEY` for vector search.
  6. Check pricing and plan copy that lists Pro features or integrations (`client/src/data/plans.js` and the pricing page) and add webhooks if wanted.
  7. Try the Webhooks card on a real phone (Settings → Integrations).
  8. Confirm the release is live on both Render (API) and Vercel (site).
  9. Turn the `host_webhooks` flag ON. It is global: every host sees the card at once, and every Pro host can use it. So do step 10 straight away, and be ready to turn the flag off again.
  10. Send one real test from a Pro account into Make or similar and confirm it arrives and is signed.

## 22. Public badge pages (`/badges`) — built 2026-12-17

`/badges` lists every badge a host can hold; `/badges/:slug` shows the first three hosts to earn it on a podium, then every holder in order.

| Piece | File |
|---|---|
| Who is listed, order, SEO payload | `server/services/badgeDirectory.js` |
| Words for each badge (API + crawler HTML) | `server/config/badgeCopy.js` (change it when a `badge_rules` row changes) |
| API `GET /api/badges`, `/api/badges/:slug`, and `/prerender/badges` HTML | `server/controllers/badgeDirectoryController.js` |
| Pages | `client/src/pages/badges/` |
| One host's badges, `/:username/badges` | `HostProfile.jsx` with `tab="badges"` (host card left, badges right, Services tab lit); grid + popup in `client/src/components/profile/ProfileBadges.jsx` |
| Crawler routing | `client/middleware.js` (same branch as `/lists`) |
| Sitemap | `sitemap-lists.xml` (index + badges with 5 or more holders) |

Founder rulings (2026-12-17): places go to whoever earned the badge first; hosts hidden from the karma leaderboard are still listed here; a reschedule is not a cancellation; a free booking counts. Not shown: `needs-improvement`, the team-member badge, negative and archived badges, and holders with no public page.

**Rarity (founder, 2026-12-25):** the share of listed hosts who hold the badge: over 50% Common, 20 to 50% Uncommon, 5 to 20% Rare, 1 to 5% Very rare, under 1% Legendary (`rarityOf` in `badgeDirectory.js`, worked out on each read). The number of hosts behind it is not shown or sent. Badges given by hand, and badges nobody holds yet, show the label set in Admin → Badges. That admin value also sets the karma bonus, which does **not** follow the live rarity: otherwise hosts would lose karma when a badge became common.

## 23. Course checkout — on the shared checkout frame, 2026-12-18

`/:username/courses/:slug/checkout` and `/enrolled` use `CheckoutFrame` like service booking ("Courses by <name>", no site navbar/footer: App.jsx `isBookingPage`).

| Piece | File |
|---|---|
| Checkout steps: details → 6-digit code (guests) → Razorpay opens by itself → mascot crew → `/enrolled` | `client/src/pages/CourseCheckout.jsx` |
| Success screen (ticket, two boxes, what next; course picture across the summary) | `client/src/pages/CourseEnrolled.jsx` |
| Confirming screen (one slot per mascot), shared with service booking | `client/src/components/checkout/CheckoutCrew.jsx` |
| Money (unchanged) | `courseController.js`: `createCourseOrder`, `verifyCoursePayment`, `enrollFreeCourse`, `validateCourseCoupon` |
| Buyer message, email + WhatsApp (`COURSE_ENROLLED`, v3.267) | `server/services/courseEmails.js` |

- **Code:** WhatsApp first (`sendOtp {phone:+91…, purpose:'login'}` → `loginWithOtp`, the phone sign-in of /login and memberships). When the server says WhatsApp can't deliver (`channels.whatsapp` false: no live provider), the code goes to the email (`purpose:'course_email'` → `loginWithCourseEmail`).
- **Free course:** no State, no GSTIN. Paid: State required, GSTIN + one billing-address line optional.
- `getCoursePublic` sends `profiles.show_branding` (plan read server-side, never sent) for the "Powered by" pill.


## 24. Link in bio: `/links`, 2026-12-23

Meeticulous's own page for the Instagram, LinkedIn and YouTube bios. Design: `designs/link-in-bio/HANDOFF.md` (local prototype).

| Piece | File |
|---|---|
| Page (own top bar and footer: App.jsx `isLinksPage` drops the site's navbar, footer and bot) | `client/src/pages/links/Links.jsx` |
| Every link, tile and social URL | `client/src/pages/links/linksData.js` |
| Live times, today and tomorrow, for one service (`username` + `slug` props) | `SlotCard.jsx`, `slotDays.js` in the same folder |

- Reserve opens the normal booking page with `?slot=`; there is no second booking flow.
- To show real posts, add tiles with `href` to `FEEDS`. Guide tiles must be live `/blog` slugs (`linksPage.test.jsx`).
- Meeticulous's own page only: no host version (`/:username/links`), founder call 2026-12-24.
