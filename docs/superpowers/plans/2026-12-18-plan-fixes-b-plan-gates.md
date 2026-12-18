# Plan Fixes B — Plan Gate Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every Starter limit hold on every path, and remove the client-side locks that block things Starter or Pro is meant to have.

**Architecture:** Each limit gets fixed in the one function all its callers route through (`crmService`, `canAddFreeService`, `checkBookingCaps`, the AI quota). Client fixes read limits from the server instead of hard-coded slug lists.

**Tech Stack:** Node 22 / Express 4 / Jest; React 18 / Vite / Vitest; Tailwind with the Loop & Slot design system.

**Spec:** Host plans audit, findings F3, F4, F7, F8, F9, F10, F11, F15 — https://claude.ai/artifact/ND92DVNrqEAdsmZHTZiQeb. Founder decisions on 2026-12-18: **social links free for everyone** (drop the Pro row, render every saved link); **testimonials unlimited on Starter**.

## Global Constraints

- Branch from `origin/release/2026-12` in a worktree; PR base `release/2026-12`; stop at the PR.
- Limits come from `subscription_plans.limits` via `planService`; never hard-code a plan slug or number in a gate.
- Starter CRM limit is the live `limits.crm` (50 today) — tests use the value passed in, never 50 literally in code.
- UI follows `design-system/BRAND_RULES.md`: tokens only, no new one-off styles; upgrade links go to `/dashboard/upgrade?src=<surface>`.
- Client tests: `cd client && npx vitest run --maxWorkers=2 <path>`. Build check: `npx vite build` (never `npm run build`).
- Copy is plain and specific; no "simply", no exclamation marks.

## Review Focus

1. A Starter host with exactly 50 clients sees all 50 unmasked by name/email but masked phones; with 51, client #51 is reachable by no endpoint — tests in Task 1.
2. A Starter host searching the last 4 digits of a phone still finds that client (search keeps working on the masked value) — test in Task 1.
3. A Pro host's reschedule of their own booking onto a full day still succeeds (caps bind guests, not the host) — test in Task 3.
4. A Starter host who reached 10 AI writes and whose AI call then fails gets the write back — test in Task 4.
5. A Pro host who lapsed to Starter with 3 categories can still save (drop to 1) and is not stuck — test in Task 5.

---

### Task 1: CRM — cap first, opaque key, cap on every endpoint (F3, High)

**Files:**
- Modify: `server/services/crmService.js` (`listClients`, `getClient`, add `publicKey`, `isWithinCap`, `keyFromPublic`)
- Modify: `server/controllers/crmController.js` (`getCustomer`, `resolveCustomer`, `ownedCustomer` and its callers `addNote`, `listNotes`, `deleteNote`, `patchAttributes`)
- Test: `server/tests/unit/crmCap.test.js` (extend), `server/tests/unit/crmCapEndpoints.test.js` (new)

**Interfaces:**
- `listClients(hostId, opts)` — same options. Order of work becomes: aggregate → sort by recency → apply `maxClients` cap → (if `maskPhones`) mask `phone` **and** replace `customer_key` with `publicKey(hostId, key)` → apply `q` / `filter` → page. `hidden_count` unchanged in meaning.
- `publicKey(hostId: string, key: string) -> string` — `'h:' + HMAC-SHA256(process.env.SUPABASE_JWT_SECRET, hostId + '|' + key)` base64url, first 22 chars.
- `keyFromPublic(hostId, publicKey, maxClients) -> Promise<string|null>` — resolves an `h:` key back to the real key among the host's capped clients; null if not in the cap.
- `isWithinCap(hostId, customerKey, maxClients) -> Promise<boolean>` — true when `maxClients === -1` or the key is in the most-recent `maxClients`.
- Controller helper `capOf(req) = req.vendorPlanData?.limits?.crm ?? -1` used by every handler.
- `resolveCustomer`: accepts `p:` / `e:` keys only when `capOf(req) === -1`; accepts `h:` keys for capped hosts via `keyFromPublic`; 404 `"Client not found."` when out of cap.
- `getCustomer` and `ownedCustomer`: after `resolveClientHandle`, return 404 when `!isWithinCap(host, row.customer_key, capOf(req))`.

- [ ] **Step 1: Failing tests** (`crmCap.test.js`, existing mock style)

```js
test('search cannot reach clients beyond the cap', async () => {
  mockBookings = [paid('Old', '9000000001', 300), paid('New', '9000000002', 1)];
  const out = await listClients('h1', { q: 'old', maxClients: 1, maskPhones: true });
  expect(out.clients).toHaveLength(0);
});
test('lapsed filter stays inside the cap', ...);
test('masked rows carry an opaque key, never the phone', async () => {
  const out = await listClients('h1', { maxClients: 5, maskPhones: true });
  for (const c of out.clients) { expect(c.customer_key).toMatch(/^h:/); expect(c.customer_key).not.toMatch(/\d{10}/); }
});
test('last-4 search still works when masked', ...);  // q: '0002' finds 'New'
test('Pro (maxClients -1) keeps real keys', ...);
```

`crmCapEndpoints.test.js`: with `limits.crm = 1` and two clients, `GET /customers/<guest_id of the older client>` → 404; `POST /customers/<id>/notes` → 404; `POST /customers/resolve { customer_key: 'p:9000000001' }` → 404 for Starter, 200 for Pro; `resolve` with the `h:` key of the visible client → 200.

- [ ] **Step 2: Run — FAIL.** `cd server && npx jest tests/unit/crmCap.test.js tests/unit/crmCapEndpoints.test.js`
- [ ] **Step 3: Implement** per Interfaces. Fix the stale "10" comments at `crmController.js:21` and `crmService.js:88` to say "the live limits.crm value".
- [ ] **Step 4: Run — PASS**, plus `npx jest tests/unit/requireCrm.test.js tests/unit/crmAggregate.test.js`.
- [ ] **Step 5: Client check** — `client/src/pages/ClientsV2.jsx` and `ClientsList.jsx` pass `c.customer_key` straight to `crmResolveCustomer`; no change needed. Run `npx vitest run --maxWorkers=2 src/tests/Clients*`.
- [ ] **Step 6: Commit** — `fix(crm): Starter cap and phone mask hold on search, detail, notes and resolve`

---

### Task 2: Free-service cap on every activate path (F7)

**Files:**
- Modify: `server/controllers/vendorController.js:181-217` (`toggleService`)
- Modify: `server/middleware/validate.js` (`serviceWriteRules`)
- Test: `server/tests/unit/canAddFreeService.test.js` (extend), `server/tests/unit/vendorToggleFreeCap.test.js` (new)

**Interfaces:**
- `toggleService`: on inactive → active, also call `canAddFreeService(req.user.id, { excludeId: req.params.id })` when the row's `price` is 0 (select `price` with the row).
- `serviceWriteRules`: add `body('is_active').optional().isBoolean({ strict: true })` — a string `"true"` now gets 422.

- [ ] **Step 1: Failing tests** — vendor toggle of an inactive ₹0 service with 2 active free services → 403 with `upgrade_required: true`; `PUT /api/host/services/:id` with `{"is_active":"true"}` → 422.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** The count-then-insert race stays: add `// ponytail: count→insert race lets parallel creates pass; add a DB trigger if anyone exploits it` beside `canAddFreeService`.
- [ ] **Step 4: Run — PASS**, plus `npx jest tests/unit/canAddFreeService.test.js`.
- [ ] **Step 5: Commit** — `fix(services): free-service cap on the vendor toggle; reject non-boolean is_active`

---

### Task 3: Booking caps hold on guest reschedule; per-guest = upcoming (F10)

**Files:**
- Modify: `server/lib/bookingCaps.js` (`checkBookingCaps`)
- Modify: `server/controllers/bookingController.js` (`rescheduleBooking`, after `validateSlot` at ~line 1634)
- Modify: `client/src/pages/AvailabilityV2.jsx:381, 403` (copy)
- Test: `server/tests/unit/bookingCaps.test.js`, `server/tests/unit/rescheduleBooking.test.js`

**Interfaces:**
- `checkBookingCaps({ ..., excludeBookingId = null })` — day/week counts add `.neq('id', excludeBookingId)` when set; per-guest count adds `.gte('scheduled_at', new Date().toISOString())` (upcoming only, matching "at a time").
- `rescheduleBooking`: when `isGuestReschedule`, call `checkBookingCaps({ supabaseAdmin, hostId: booking.host_id, hostProfile: hostOf(booking), avail, scheduledAt: scheduled_at, excludeBookingId: req.params.id })` without guest identity (the guest count does not change on a move) → 409 with its message when not allowed. Host reschedules skip caps.
- Copy: line 381 stays "Each guest can hold N at a time" (now true); line 403 becomes "When a day or week is full, guests who pick it are asked to choose another time."

- [ ] **Step 1: Failing tests** — guest reschedule onto a day at `cap_per_day: 1` → 409; the same move by the host → 200; per-guest cap 1 with one completed past booking → allowed.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(bookings): caps apply to guest reschedules; per-guest cap counts upcoming bookings`

---

### Task 4: AI writing quota counts every write and reserves first (F11)

**Files:**
- Modify: `server/controllers/aiController.js` (`generateAiListing`, `countGeneratesInWindow`)
- Test: `server/tests/unit/aiController.test.js`, `server/tests/unit/planService.aiQuota.test.js`

**Interfaces:**
- For a capped plan (`limit !== -1`): `countGeneratesInWindow` counts both `kind` values; a regenerate is quota-checked like a generate. Pro (`-1`) keeps the free per-session regenerates.
- Reserve: insert the usage row (`logUsage`) **before** `generateListing`; on any error branch (503/422/502) delete that row by id. `logUsage` returns the inserted id and stops swallowing errors silently (log them).

- [ ] **Step 1: Failing tests** — Starter at 9 generates + 1 regenerate → next regenerate 429; Starter at 9, AI call throws `AI_UNAVAILABLE` → usage count back to 9; Pro regenerate never 429s on the quota.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(ai): Starter quota counts regenerates; reserve before the AI call`

---

### Task 5: Category rules from the plan limit (F4, High)

**Files:**
- Modify: `server/controllers/hostController.js:565` (`getMyCategories` adds `limit`)
- Modify: `server/routes/hostRoutes.js:24` (add `attachPlan` to the GET)
- Modify: `client/src/utils/categoryUtils.js` (`getCategoryRules`)
- Modify: `client/src/components/dashboard/CategoriesSection.jsx`
- Test: `client/src/tests/categoryUtils.test.js`, `client/src/tests/ProfileCategories.test.jsx`

**Interfaces:**
- `GET /api/host/categories` → adds `limit: number` (`planService.getLimit(req.vendorPlan, 'categories')`: 0 locked, N, -1 unlimited).
- `getCategoryRules(limit: number) -> { locked: boolean, max: number }` — `locked = limit === 0`, `max = limit === -1 ? Infinity : limit`. The `plan` prop on `CategoriesSection` is removed; it reads `limit` from the GET response.

- [ ] **Step 1: Failing tests** — `getCategoryRules(-1)` → `{ locked: false, max: Infinity }`; `getCategoryRules(1)` → `{ locked: false, max: 1 }`; `getCategoryRules(0)` → locked. Component: with `limit: -1` the "Fixed on your plan" text is absent.
- [ ] **Step 2: Run — FAIL.** `cd client && npx vitest run --maxWorkers=2 src/tests/categoryUtils.test.js src/tests/ProfileCategories.test.jsx`
- [ ] **Step 3: Implement.** Starter (limit 1) sees "Swap your category" rather than a lock.
- [ ] **Step 4: Run — PASS**; `cd server && npx jest tests/unit/hostCategoriesCap.test.js` stays green.
- [ ] **Step 5: Commit** — `fix(categories): unlock categories from the plan limit, not retired slugs`

---

### Task 6: Testimonials unlimited on Starter (F9)

**Files:**
- Modify: `client/src/pages/grow/GrowReviews.jsx` (remove `FREE_CAP`, `atCap`, the Starter hint and the "Starter shows 3 quotes" upsell row; fix the header comment at line 4)
- Test: `client/src/tests/GrowReviews.test.jsx` (new)

- [ ] **Step 1: Failing test** — a Starter user with 3 quotes still sees the "Add a quote" control and no "Starter shows" text.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement** (delete code; grep `FREE_CAP` for any other importer).
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(reviews): testimonials are unlimited on every plan, as /pricing says`

---

### Task 7: Social links free for everyone, all 15 rendered (F8)

**Files:**
- Modify: `client/src/pages/ProfileSetup.jsx:66-83` (drop every `pro: true`), `:579` and `:664,705` (remove `creator` branches)
- Modify: `client/src/pages/grow/YourPage.jsx:238-262` (drop the Pro filter and the "N more on Pro" row)
- Create: `client/src/utils/socialLinks.js` — `SOCIAL_ORDER` (all 15 keys, in `SOCIAL_PLATFORMS` order) and `socialIcon(key)` (falls back to lucide `Link2` for keys without a brand glyph)
- Modify: `client/src/pages/HostProfile.jsx:981-994`, `client/src/pages/ServiceDetail.jsx:115` (import `SOCIAL_ORDER`, render every saved key)
- Modify: `client/src/data/plans.js` (`PLAN_MATRIX` "Social links" row → `free: "All 15", premium: "All 15"`; or delete the row — pick delete, both plans equal)
- Test: `client/src/tests/HostProfile.test.jsx` (extend), `client/src/__tests__/commissionRates.test.js` stays green

- [ ] **Step 1: Failing test** — a host with `social_links.tiktok` and `.telegram` set renders both links on the public profile.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** `safeUrl` stays the single sanitiser for every key.
- [ ] **Step 4: Run — PASS**, plus `npx vite build`.
- [ ] **Step 5: Commit** — `feat(profile): every social link free on every plan and shown on the page`

---

### Task 8: Cancellation presets hidden while their flag is off (F15)

**Files:**
- Modify: `client/src/pages/services/ServiceForm.jsx:601-607` (wrap in `<FeatureGate flag="pro_cancellation_policy">`)
- Modify: `server/controllers/hostController.js:926-935` (`getServiceBySlug`: replace `service.cancellation_policy` with `resolveCancellationPolicy({ service, isPro, flagOn })` before responding)
- Test: `client/src/tests/ServiceForm.test.jsx`, `server/tests/unit/cancellationPolicyPublic.test.js` (new)

**Interfaces:**
- Consumes: `resolveCancellationPolicy({ service, isPro, flagOn }) -> { tiers }` from `server/lib/cancellationPolicy.js`; flag via `isFeatureEnabled('pro_cancellation_policy')`; `isPro = !planService.isFreeSlug(planService.resolveVendorPlan(host))` — read `plan_expires_at` **before** line 923 deletes it.

- [ ] **Step 1: Failing tests** — flag OFF: ServiceForm shows no policy picker; public service payload's `cancellation_policy.tiers` equals `DEFAULT_TIERS` even when the row stores strict tiers.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(services): checkout shows the policy the booking will use; hide presets while flag is off`

---

### Task 9: Verify and open the PR

- [ ] `cd server && npm test`; `cd client && npx vitest run --maxWorkers=2 && npx vite build` — green.
- [ ] PR to `release/2026-12`, title `fix(plans): Starter limits hold everywhere (audit B)`, listing F3, F4, F7, F8, F9, F10, F11, F15 and the two founder decisions.
- [ ] After merge and ship: read-only live probe from a Starter test host — `GET /api/crm/customers` rows show `customer_key` starting `h:`.
