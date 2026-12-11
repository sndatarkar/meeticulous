# Course page v2 + course checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/:username/courses/:slug` on the ServiceDetail shell (Udemy-style structure, Loop & Slot) and add `/:username/courses/:slug/checkout`, for two delivery modes: `watch` (video lessons played on Meeticulous) and `online` (a Google Drive folder the host shares to the buyer's Google email).

**Architecture:** One additive migration (v3.247) adds the delivery mode, the hidden access link, per-lesson free preview and the buyer's Google email. `courseController` keeps paywalled fields server-side (`access_url`, non-preview `video_url`), with schema fallbacks while v3.247 is unapplied. The client page reuses ServiceDetail's CSS classes (`sd-*`) and icons; checkout mirrors MembershipJoinSheet's login-OTP pattern (guest verifies WhatsApp code → real session → existing protected order/verify endpoints).

**Tech Stack:** Express 4 + Supabase JS (server, Jest), React 18 + Vite + Tailwind + react-router v6 (client, Vitest), Razorpay checkout.js, lucide-react icons.

**Spec:** Design canvas `f6d8864a-750a-43b4-9e2f-c4e989af7e74` boards `project/Course.dc.html`, `project/CourseScrolled.dc.html`, `project/Checkout.dc.html`, `project/Main.dc.html`, plus the task brief (honesty rules, current-code facts). Founder chose **mode 1 + mode 2 + checkout** (2026-12-11). Coupons and offline batches are out of scope.

## Global Constraints

- PR base `release/2026-12`. Never touch `main`.
- Migration file `server/migrations/v3.247_course_delivery.sql` (v3.246 is taken by product-system). Additive only. Every read/write of a new column has a fallback for "column does not exist / Could not find the".
- `video_url` is NEVER in a public payload except on lessons with `is_preview = true`. `access_url` is NEVER public; only host or paid buyer via `GET /courses/:id/content`.
- No platform fee on courses: card and checkout say "No platform fee added"; checkout summary row "Platform fee — None".
- Learner count shown only when `purchase_count >= 10`; else "Just launched" / "Be one of the first".
- Ratings: no course reviews exist → show "New course" badge + "No ratings yet". No stars, no rating numbers.
- No strike-through price, no countdown, no "Bestseller".
- No emoji anywhere (remove the `🫤` toast icon). Icons: lucide-react or `components/service/ServiceDetailLoopParts`.
- Design tokens/classes only (`design-system/BRAND_RULES.md`): maroon hero, cream body, `mt-btn`, `mt-card`, `rounded-*` scale; no hard-coded colours. One `font-serif` phrase per layout max.
- Code copy: "We'll send a 6-digit code to your WhatsApp." (same as /login; prod `notification_providers` is empty — PR must say so).
- Checkout route is `noindex`. Guest auth = `sendOtp({ phone, purpose: 'login' })` + `loginWithOtp(phone, otp)` from AuthContext (MembershipJoinSheet pattern). No new auth flow.
- Delivery labels: `watch` → "Watch on Meeticulous" (strip cell "Watch here"); `online` → "Online access" (strip cell "Drive access").
- Client tests: `npx vitest run --maxWorkers=2`. Server: `npm test`. Client `npm run build` must pass.

## Review Focus

1. **v3.247 not applied in prod when this ships** → every endpoint still works with legacy shape (mode defaults to `watch`, no previews). Tests: Task 1 fallback test, Task 2 materialize fallback test.
2. **Online-mode buyer without a Google email** (API called directly) → 400, never a purchase the host cannot fulfil. Test in Task 2.
3. **Already-owned buyer opens checkout** (or order returns `already_owned`) → lands on the done/owned state, never a second payment. Test in Task 5.
4. **Free course** → no Razorpay; `enroll-free` grants access, idempotent on a second call. Tests in Task 2.
5. **Host views own course / checkout** → page shows owner state; checkout says they own it (server already 400s). Test in Task 5.

---

### Task 1: Migration + public/host course payloads (server)

**Files:**
- Create: `server/migrations/v3.247_course_delivery.sql`
- Modify: `server/controllers/courseController.js` (createCourse, updateCourse, replaceLessons, PUBLIC_COLS/getCoursePublic, getCourseContent, hasAccess)
- Modify: `docs/database-schema.md` (Migration Status Log: v3.247 **NOT APPLIED**)
- Test: `server/tests/unit/courseDeliveryV2.test.js`

**Interfaces:**
- Produces (public payload `GET /courses/p/:username/:slug`): adds `delivery_mode: 'watch'|'online'` (default `'watch'`), `profiles.bio`, lessons `{ id, title, is_preview: boolean, video_url?: string }` — `video_url` only when `is_preview` and http(s). No `access_url` key.
- Produces (`GET /courses/:id/content`): adds `delivery_mode`, `access_url` (string|null), `google_email` (buyer's `buyer_google_email`, null for host).
- Produces (create/update body): accepts `delivery_mode`, `access_url`, lessons `[{ title, video_url, is_preview }]`.

- [ ] **Step 1: Write the migration** — columns: `courses.delivery_mode TEXT NOT NULL DEFAULT 'watch' CHECK (delivery_mode IN ('watch','online'))`, `courses.access_url TEXT`, `course_lessons.is_preview BOOLEAN NOT NULL DEFAULT false`, `course_purchases.buyer_google_email TEXT`. `ADD COLUMN IF NOT EXISTS`. Header: purpose, "apply by hand", verify query, rollback (`DROP COLUMN IF EXISTS` ×4). No grants needed (RLS on, service role only).

- [ ] **Step 2: Write failing tests** in `courseDeliveryV2.test.js` (mock style of `courseController.test.js`):
  - `getCoursePublic strips video_url except on preview lessons and never sends access_url`: lessons `[{id:'a',title:'One',video_url:'https://v/1',is_preview:true,sort_order:0},{id:'b',title:'Two',video_url:'https://v/2',is_preview:false,sort_order:1}]`, course has `access_url:'https://drive/x'` → `json.course_lessons[0].video_url === 'https://v/1'`, `'video_url' in json.course_lessons[1] === false`, `'access_url' in json === false`, `json.delivery_mode === 'online'`.
  - `getCoursePublic falls back to legacy columns when v3.247 is missing`: first select returns `{ error: { message: 'column courses.delivery_mode does not exist' } }`, second returns legacy row → 200, `delivery_mode === 'watch'`, lessons have no `video_url`.
  - `createCourse rejects online mode without an https access link`: body `{title:'X',price:100,delivery_mode:'online',access_url:'drive.google.com/x'}` → 400.
  - `createCourse stores delivery fields and lesson previews`: online + `https://drive.google.com/x` → inserted course has `delivery_mode:'online'`, `access_url`; lessons insert rows carry `is_preview` and keep a title-only lesson (`video_url: ''`).
  - `getCourseContent returns access_url and the buyer google email to a paid buyer`.

- [ ] **Step 3: Run** `cd server && npx jest tests/unit/courseDeliveryV2.test.js` → FAIL.

- [ ] **Step 4: Implement.**
  - `const MISSING_COL_RE = /Could not find the|column .* does not exist/i;` and `isMissingCol(err)`.
  - `normalizeDelivery({ delivery_mode, access_url })` → `{ delivery_mode, access_url }` or `{ error }`: mode ∉ {watch, online} → `'watch'`; `access_url` trimmed, must match `/^https:\/\//i` when present ("Access link must start with https://"); mode `online` with no link → error "Add the folder link buyers get after paying." `access_url` capped 2000 chars.
  - create/update: apply normalizeDelivery only when `delivery_mode !== undefined || access_url !== undefined` (update) / always (create). On `isMissingCol` retry insert/update without `delivery_mode`/`access_url`.
  - `replaceLessons`: keep rows with a title; `video_url: String(l.video_url || '').slice(0, 2000)`, `is_preview: !!l.is_preview`; on `isMissingCol` retry without `is_preview`.
  - `PUBLIC_COLS` adds `delivery_mode`, profile `bio`, lessons `video_url, is_preview`; `LEGACY_PUBLIC_COLS` = today's string. Map lessons explicitly (never spread a lesson row).
  - `hasAccess` returns `{ ok, isHost, googleEmail }` (select `id, buyer_google_email`, fallback `id`). Content select adds `delivery_mode, access_url` with legacy fallback.

- [ ] **Step 5: Run** the new test file + `npx jest tests/unit/courseController.test.js tests/unit/catalogSlug.test.js` → PASS.

- [ ] **Step 6: Commit** `feat(courses): delivery mode, access link and free-preview lessons (v3.247)`.

### Task 2: Orders, free enroll, host buyers list (server, TDD)

**Files:**
- Modify: `server/controllers/courseController.js` (createCourseOrder, materializeCoursePurchase, new enrollFreeCourse, new getCourseBuyers)
- Modify: `server/routes/courseRoutes.js`
- Modify: `client/src/services/api.js` (two exports)
- Test: `server/tests/unit/courseDeliveryV2.test.js` (append), keep `courseOrderNoFee.test.js` green

**Interfaces:**
- Consumes: `normalizeDelivery`, `isMissingCol` (Task 1).
- Produces: `POST /api/courses/create-order` body `{ course_id, google_email?, buyer_name?, buyer_email? }` (unchanged response). `POST /api/courses/enroll-free` (protect, requireFeature('course_purchase')) body `{ course_id, google_email?, buyer_name?, buyer_email? }` → `{ course_id, already_owned?: true }`. `GET /api/courses/:id/buyers` (protect, requireHost) → `[{ buyer_name, buyer_email, buyer_phone, buyer_google_email, created_at }]`. Client: `enrollFreeCourse(data)`, `getCourseBuyers(id)`.

- [ ] **Step 1: Failing tests:**
  - `create-order for an online course without a valid google_email is 400` (message contains "Google email"); no `razorpay.orders.create` call.
  - `create-order puts google_email, buyer_name, buyer_email, buyer_phone (req.user.phone) in order notes` (names ≤100 chars, emails lowercased ≤200).
  - `materializeCoursePurchase writes buyer details + buyer_google_email from notes`.
  - `materializeCoursePurchase retries without buyer_google_email, then without commission columns, on missing-column errors` → a row is still inserted with `payment_status:'paid'`.
  - `enroll-free grants a paid-status 0-amount purchase for a free active course`; `enroll-free on a priced course is 400`; `enroll-free twice returns already_owned without a second insert`; `enroll-free online course needs google_email`.
  - `getCourseBuyers 404s for a course the host does not own`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Course lookups select `delivery_mode` with legacy fallback (treat missing as `'watch'`). Shared `EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/`. `enrollFreeCourse` inserts `{ course_id, host_id, buyer_id, buyer_name, buyer_email, buyer_phone, buyer_google_email, amount_paid: 0, platform_fee: 0, payment_status: 'paid' }` (null `razorpay_order_id`), then `increment_course_purchase_count`, `auditLog('COURSE_ENROLLED_FREE', …)`. Route order: declare `/enroll-free` and `/:id/buyers` before `/:id` handlers.
- [ ] **Step 4: Run** `cd server && npm test` → PASS.
- [ ] **Step 5: Commit** `feat(courses): google email on online orders, free enroll, host buyers list`.

### Task 3: Delivery-aware FAQ + sections, both SEO paths

**Files:**
- Modify: `client/src/utils/profileFaqs.js` (course item FAQ + sections)
- Modify: `server/services/seo/pageContentModel.js` (mirror)
- Modify: `server/controllers/prerenderController.js` (~line 784 course cols: add `delivery_mode`, lessons `is_preview`; legacy fallback on missing column)
- Test: existing parity tests (`server/tests/unit/prerenderGraphParity.test.js`, `prerenderCatalog.test.js`, client `catalogModel.test.js`) + one new case each side

**Interfaces:**
- Produces: `catalogFaqs({kind:'course', item})` / `catalogSections` read `item.delivery_mode`; `'online'` uses:
  - FAQ access answer: `After you pay, ${name} shares the course's Google Drive folder with the Google email you give at checkout. Open it any time from Your courses.`
  - FAQ included answer uses `part`/`parts` instead of `video lesson(s)`, suffixed ` in a shared Google Drive folder`.
  - Access steps: `['Enter your details and the Google email to share the folder with.', 'Verify with the one-time code sent to your WhatsApp.', paid ? 'Pay securely with UPI, card or netbanking through Razorpay.' : 'Unlock the course for free.', `${name} shares the Drive folder with that Google email.`, 'Open it any time from Your courses.']`.
  - `watch` / missing → today's copy unchanged (JSON-LD unchanged: `courseMode: 'online'` is correct for both).
- [ ] **Step 1: Failing tests:** client + server: online-mode course FAQ answer contains "Google Drive folder"; watch-mode output deep-equals today's; parity test gets an online-mode fixture.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** identically in both files. **Step 4: Run** server `npm test` + client `npx vitest run src/tests --maxWorkers=2` → PASS.
- [ ] **Step 5: Commit** `feat(seo): online-access course copy in FAQ and sections (client + prerender)`.

### Task 4: Course page v2 (client)

**Files:**
- Rewrite: `client/src/pages/CoursePage.jsx`
- Create: `client/src/components/course/CourseBuyCard.jsx` (desktop sticky card + mobile bottom bar), `client/src/components/course/CourseSections.jsx` (learn, includes, content, host, FAQ)
- Create: `client/src/styles/course-detail.css` (trust strip, slim scroll bar; tokens only; imported after `service-detail-upgrade.css`)
- Test: `client/src/tests/CatalogItemPages.test.jsx` (keep all existing assertions), new `client/src/tests/CoursePageV2.test.jsx`

**Interfaces:**
- Consumes: public payload (Task 1), `getHostCourses(username)` (More from host), `courseFaqs/sections` (Task 3), `getCourseContent`.
- Produces: "Enroll now" → `navigate(coursePath(username, slug) + '/checkout')`.

Layout (mirror Course.dc.html / CourseScrolled.dc.html with ServiceDetail mechanics):
- Maroon hero (reuse ServiceDetail backdrop markup idea: `bg-maroon` band + `/brand/ds/02-ee/mt-ee-pink.svg`): breadcrumb `Host name / Courses / Title` (links `/${u}`, `/${u}/courses`), `h1` title, subtitle = first paragraph of description (≤220 chars), "Created by" avatar + linked name + `MtVerifiedIcon` when `is_verified`, meta row: `Updated Mon YYYY` (from `updated_at`), `N parts`, mode label. No language (no data).
- Trust strip (white card, overlapping hero via negative margin): maroon-strong cell with mode icon + strip label; line (`watch`: "Every part plays on this page once you enroll. No new app, no extra login." / `online`: "Shared with the Google email you give at checkout, so the folder opens only for you."); "New course" badge + "No ratings yet"; learners cell per Global Constraints.
- Section nav (`sd-section-nav`, scrollspy as ServiceDetail): What you'll learn, Course content (count), How you get it, Host, FAQ (count). No Reviews section.
- Sections: What you'll learn (description paragraphs + lesson titles as check list, from `catalogSections` `learn`), This course includes (`N video parts`|`N parts in a Google Drive folder`, `Access on phone and laptop`, `Instant access after payment` for watch / `Folder shared to your Google account` for online), Course content (numbered rows; preview lessons get a "Preview" button, others a Lock icon with `aria-label="Unlocks after enrolling"`), How you get it (`access` steps), Host (avatar, name, role, bio, link to profile; More from host = other active courses from `getHostCourses`, max 4, excluding this one), FAQ (`FaqAccordion` with `catalogFaqs`).
- Sticky card (`sd-booking-card` classes): 16:9 cover (thumbnail or maroon block) with pill `N parts`; if a preview lesson exists, overlay button "Preview this course" (white play disc). Collapses with `!heroInView` exactly like ServiceDetail BookingCard. Price (`Free` or `₹x,xxx`), "No platform fee added", primary `Enroll now` (free: `Get it free`), secondary `Watch the free preview` only if a preview lesson exists, Guest Policies note (`/terms`), trust list (watch: "Watch on phone or laptop, at your pace", "Yours for as long as it is on Meeticulous", "Instant access after payment"; online: "Folder shared to your Google account", "Open it any time from Your courses", "Host notes and updates in one place"), footer: copy-link button (`navigator.clipboard`, toast "Link copied") + share (`navigator.share` when present else copy).
- Slim maroon bar: fixed under the site header when `!heroInView` (lg+ only): title, "New course" pill, `by Host · N parts · mode`.
- Mobile: card content renders inline after the hero (lg:hidden); `sd-floating-bar` bottom bar with price + Enroll now.
- Preview player: `components/community/Dialog` with 16:9 iframe of the preview lesson's `video_url` (http(s) only).
- Owned state (`getCourseContent` ok): card swaps to "You own this course"; watch → player block above sections (existing iframe player + lesson list, active lesson) ; online → card with "Open the course folder" (`access_url`, new tab) and "Shared with {google_email}" line, or for host "Buyers get this link after paying".
- Keep: canonical redirect for legacy/old slug, `Seo` with `courseGraphJsonLd`, `catalogRobots`, `RenamedHostRedirect`.

- [ ] **Step 1: Failing tests** (`CoursePageV2.test.jsx`, mocks like CatalogItemPages): `shows "Just launched" under 10 learners and "64 learners" at 64`; `never renders a rating number, only "No ratings yet"`; `Enroll now goes to /jane/courses/ux-101/checkout`; `preview button only when a lesson is_preview`; `online mode shows "Drive access" strip`; `no element text contains an emoji` (regex `/\p{Extended_Pictographic}/u` on `document.body.textContent`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `npx vitest run src/tests/CoursePageV2.test.jsx src/tests/CatalogItemPages.test.jsx --maxWorkers=2` → PASS.
- [ ] **Step 5: Commit** `feat(course): course page v2 on the service-detail shell`.

### Task 5: Course checkout (client)

**Files:**
- Create: `client/src/pages/CourseCheckout.jsx`
- Modify: `client/src/App.jsx` (lazy import, route `/:username/courses/:slug/checkout` declared beside the course route; extend the minimal-footer path regex at ~line 704 to `(products?|courses?)`)
- Test: `client/src/tests/CourseCheckout.test.jsx`

**Interfaces:**
- Consumes: `getCoursePublic`, `getCourseContent`, `sendOtp`, `useAuth().loginWithOtp/setMode/user`, `createCourseOrder`, `verifyCoursePayment`, `enrollFreeCourse` (Task 2), `loadRazorpay`.

Layout (Checkout.dc.html): left summary card (Back to the course link, cover 72px, "Course · Watch on Meeticulous|Online access", title, "By Host", rows Course ₹x / Platform fee None / Total ₹x, after-note per mode); right card with step dots `Details · Code · Paid` (signed-in: `Details · Paid`).
- Details: Name, WhatsApp number (+91; guests only; signed-in shows "Signed in as …"), Email ("Your receipt goes here"), and for online "Google email to share the course folder with" ("The Drive folder opens only for this account"). Validation: name required, phone ≥10 digits (guest), email optional but valid if set, google email required + valid for online. Continue → guest: `sendOtp({ phone, purpose:'login' })` → Code; signed-in → pay/enroll directly.
- Code: "Check it's you" + "We'll send a 6-digit code to your WhatsApp. It signs you in, so this course lands in Your courses." One numeric input (autocomplete one-time-code), auto-verify at 6 digits (MembershipJoinSheet effect), Resend / Change number. Button label `Pay ₹x` / `Get it free` after verify.
- Pay: free → `enrollFreeCourse`; paid → `createCourseOrder({ course_id, google_email, buyer_name, buyer_email })` → Razorpay (prefill name/email/contact, `theme.color` from host accent or brand maroon token value via `DEFAULT_THEME_COLOR`) → `verifyCoursePayment`. `already_owned` (400 with that flag, or enroll response) → Done. Dismiss → toast "Payment cancelled." (no emoji).
- Done: "Paid ₹x · Razorpay" (paid only), `h1` "It's yours." + `font-serif` "See you inside.", body (watch: "Every part is unlocked on the course page." / online: "{Host} shares the folder with {google}. Open it any time from Your courses."), primary button "Start the course" → course page, links "Open your library" `/user/courses`.
- Host viewing own course → message "This is your course." + back link, no form.
- `Seo` robots `noindex`, canonical to the course page. `useMinimalFooter(true)`.

- [ ] **Step 1: Failing tests:** `guest sees Details then Code after Continue (sendOtp called with purpose login)`; `signed-in buyer skips the code step and creates the order`; `online course blocks Continue until a valid Google email`; `free course calls enrollFreeCourse, not createCourseOrder`; `already_owned order error shows the It's yours screen`; `checkout is noindex`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** test file → PASS.
- [ ] **Step 5: Commit** `feat(course): /checkout with guest WhatsApp code, free enroll and It's yours`.

### Task 6: Host editor — delivery mode, folder link, previews, buyers

**Files:**
- Modify: `client/src/pages/catalog/CourseEditor.jsx`
- Test: `client/src/tests/hostDashboardBrand.test.js` stays green; new `client/src/tests/CourseEditorDelivery.test.jsx`

**Interfaces:** Consumes create/update body (Task 1), `getCourseBuyers` (Task 2).
- "How buyers get it" section: two-option segmented control (`Watch on Meeticulous` / `Online access (Google Drive)`), `fromRow` reads `delivery_mode`, `access_url`, lesson `is_preview`.
- Online: "Folder link" input (https) with hint "Buyers never see this link before paying. Share the folder with each buyer's Google email, listed below."; lessons become "Parts" with title only (video link hidden, not required).
- Watch: lesson video link required (today's rule); per-lesson checkbox "Free preview" (hint under list: "Anyone can watch preview parts before buying.").
- Edit mode, online: "Buyers to share with" list from `getCourseBuyers(id)`: name · Google email (copy button) · date; empty state "No buyers yet."
- Submit validation: online needs an https folder link and ≥1 part title; watch needs ≥1 lesson with title + link.
- [ ] **Step 1: Failing tests:** `online mode hides lesson video inputs and requires the folder link`; `payload carries delivery_mode, access_url and is_preview`.
- [ ] **Step 2–4:** run → FAIL, implement, run → PASS.
- [ ] **Step 5: Commit** `feat(course-editor): delivery mode, folder link, free previews, buyers list`.

### Task 7: Verify + PR

- [ ] `cd server && npm test`; `cd client && npx vitest run --maxWorkers=2`; `cd client && npm run build` — all pass.
- [ ] Local check: client dev server with `VITE_API_URL=https://meeticulous-api.onrender.com/api` on port 5173, open `http://localhost:5173/sndatarkar/courses/booked-out-60-days` and `/checkout`; desktop + mobile (375) screenshots; scroll state shows collapsed cover + slim bar. No real payment.
- [ ] Update `docs/current-work.md` (one entry). PR to `release/2026-12` noting: v3.247 NOT applied (code falls back; previews/online mode inert until applied), WhatsApp codes need AiSensy (`notification_providers` empty), coupons + offline batch deferred.
