# Plan Fixes C — Effective Plan and Upgrade Journey Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app shows each host the plan they actually have, every limit offers a way to upgrade, and billing emails and screens tell the truth.

**Architecture:** One server change makes `plan` in the profile payload the effective plan (expired Pro → `free`) and adds `billing_plan` for the billing screens; the 28 client call sites that read `user.plan` then become correct without edits. The rest are small, independent copy and notice fixes.

**Tech Stack:** Node 22 / Express 4 / Jest; React 18 / Vite / Vitest; Loop & Slot design system.

**Spec:** Host plans audit, findings F6, F13, F16, F19, F20, F21, F22, F23 and the section G UX items — https://claude.ai/artifact/ND92DVNrqEAdsmZHTZiQeb.

**Depends on:** Plan A Task 3 (3-day grace) should merge first, so "effective plan" already includes the grace. The tasks still work without it.

## Global Constraints

- Branch from `origin/release/2026-12` in a worktree; PR base `release/2026-12`; stop at the PR.
- New email templates go in `server/config/emailTemplates.js` on the `mt-marker` design, light only; never a hand-written DB row.
- UI uses design-system tokens and classes only; upgrade links go to `/dashboard/upgrade?src=<surface>`.
- Client tests: `npx vitest run --maxWorkers=2 <path>`; build check `npx vite build` (never `npm run build`).
- Keep WhatsApp claims in copy (founder rule 2026-12-17).

## Review Focus

1. A gifted Pro host (plan `premium`, gift end in the future) still sees Pro everywhere — test in Task 1.
2. A founding member (`premium_founding`) is shown as Pro and billed ₹899, not ₹1,199 — tests in Tasks 1 and 4.
3. A host whose Pro expired yesterday opens /dashboard/upgrade and gets the Starter offer with a working "Renew Pro" path, not a dead "Your plan" card — test in Task 1.
4. A 403 that is not a plan gate (someone else's resource) still shows the plain error, no upgrade link — test in Task 2.
5. A guest with only a phone number whose Starter host moves their booking is told about it — test in Task 5.

---

### Task 1: Send the effective plan to the client (F6, High)

**Files:**
- Modify: `server/controllers/authController.js:159` (`serializeProfile`)
- Modify: `server/controllers/paymentController.js:860-863` (`syncVendorSubscription` response)
- Modify: `client/src/pages/upgrade/PlanCheckout.jsx:137-144`
- Modify: `client/src/pages/UpgradePlan.jsx` (billing view reads `user.billing_plan` where it means "the plan on the mandate")
- Test: `server/tests/unit/serializeProfile.test.js`, `client/src/tests/PlanCheckout.test.jsx`, `client/src/tests/UpgradePlan.test.jsx`

**Interfaces:**
- Produces in every profile payload: `plan = planService.resolveVendorPlan(profile)` (effective), `billing_plan = profile.plan || 'free'` (raw, for billing screens only).
- `syncVendorSubscription` returns `profile.plan` effective and `profile.billing_plan` raw, same rule.
- `PlanCheckout` success: shows the done screen only when `!isFreePlan(fresh.plan)` (now effective) and calls `updateUser(fresh)` so AuthContext refreshes.

- [ ] **Step 1: Failing tests**

```js
test('expired Pro serializes as free, keeps billing_plan', async () => {
  const out = await serializeProfile({ id: 'h', plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z' });
  expect(out.plan).toBe('free');
  expect(out.billing_plan).toBe('premium');
});
test('live gift / founding keep their slug', ...); // premium + future expiry → 'premium'; premium_founding → 'premium_founding'
```

Client: `PlanCheckout` with a sync response `{ profile: { plan: 'free', billing_plan: 'premium' } }` shows the "still activating" state, not "You're on Pro"; `UpgradePlan` with `{ plan: 'free', billing_plan: 'premium', plan_expires_at: <past> }` renders the Starter offer with a "Renew Pro" CTA.

- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** Grep `billing_plan` afterwards: it is read only in `UpgradePlan.jsx` and `PlanCheckout.jsx`.
- [ ] **Step 4: Run — PASS**, then the whole client suite (many components read `user.plan`).
- [ ] **Step 5: Commit** — `fix(plans): the app shows the effective plan; billing keeps the mandate plan`

---

### Task 2: Every plan limit offers the upgrade (F16)

**Files:**
- Modify: `client/src/utils/toastError.js` (`toastError`)
- Modify: `server/controllers/aiController.js` (429 body adds `upgrade_required: true`)
- Test: `client/src/tests/toastError.test.jsx` (new)

**Interfaces:**
- `toastError(err, fallback, opts)` — when `err.response.data.upgrade_required === true`, renders the server message plus a `See Pro` link to `/dashboard/upgrade?src=limit` inside the toast (react-hot-toast custom render); otherwise unchanged.

- [ ] **Step 1: Failing test** — a 403 with `upgrade_required: true` renders a link with `href="/dashboard/upgrade?src=limit"`; a 403 without it renders no link.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** Callers already use `toastError` (`ServiceForm.jsx:367`, `CatalogV2.jsx:426`, `ProductEditor.jsx:174`, `CourseEditor.jsx:166`, `CategoriesSection.jsx:64`); switch any that call `toast.error(err.message)` directly on these responses to `toastError`.
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `feat(upgrade): every plan-limit error links to Pro`

---

### Task 3: Renewal email only for plans that will not renew (F13)

**Files:**
- Modify: `server/services/subscriptionExpiry.js` (select and filter)
- Modify: `server/config/emailTemplates.js:508-520` (`SUBSCRIPTION_EXPIRING` copy)
- Test: `server/tests/unit/subscriptionExpiry.test.js`

**Interfaces:**
- Scan selects `subscription_status`; skips `subscription_status === 'active'` (auto-renewing mandate). Sends to `cancelled`, `halted`, `pending`, or no mandate.
- Template copy: "Your Pro plan ends on {{end_date}}." and one line listing what changes on Starter: "After that, appointments carry 9% commission, the client list shows your 50 most recent clients with phone numbers masked, and Day-21 rebook stops." Numbers come from template variables filled from `getRate` and `limits.crm`, not literals.

- [ ] **Step 1: Failing tests** — active mandate 7 days out → no send; cancelled 7 days out → one send whose data carries `commission_pct: 9` and `crm_limit: 50` from mocked plan rows.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(billing): renewal warning only for plans that will not renew; honest copy`

---

### Task 4: Billing sheet and cancel dialog tell the truth (F21 + section G)

**Files:**
- Modify: `client/src/pages/UpgradePlan.jsx:411-429` (founding row), `:486-494` (cancel confirm copy), `:467` (dead "Upgrade to a higher plan" CTA: delete), `:156` (`hasActiveSub` compares to `'free'`)
- Test: `client/src/tests/UpgradePlan.test.jsx`

**Interfaces:**
- Renewal price: look up the plan by `user.billing_plan` without `normalizePlan` (so `premium_founding` finds its own row, ₹761.86 + GST = ₹899).
- Cancel confirm adds one line: "After {{date}} you move to Starter: 9% on appointments, 50 most recent clients, phone numbers masked." Values from the `/api/plans` rows already loaded on the page.

- [ ] **Step 1: Failing tests** — founding member sees "₹761.86 + ₹137.13 GST"; cancel dialog contains "9%" taken from the free row's `commission_rates.appointments`.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(billing): founding renewal price and what-changes line on cancel`

---

### Task 5: Guests always hear about a moved booking; no fee for a refused reschedule (F19, F20)

**Files:**
- Modify: `server/controllers/bookingController.js:1864-1868` (host-initiated reschedule notice)
- Modify: `server/controllers/paymentController.js:1007-1035` (`createRescheduleFeeOrder`)
- Test: `server/tests/unit/rescheduleBooking.test.js`, `server/tests/unit/rescheduleFee.test.js`

**Interfaces:**
- Reschedule notice: `phone = (rescheduleNotify || !booking.guest_email) ? booking.guest_phone : null` — the WhatsApp leg is a Pro perk only when email can carry the notice. Reminders stay plan-gated (unchanged).
- `createRescheduleFeeOrder`: select the host's `plan, plan_expires_at`; when `isFreeSlug(resolveVendorPlan(host))` → 403 `{ code: 'GUEST_RESCHEDULE_PRO_ONLY' }`, same as `rescheduleBooking`.

- [ ] **Step 1: Failing tests** — Starter host moves a phone-only guest's booking → `NotificationEngine.send` called with that phone; fee order for a Starter host's booking → 403 `GUEST_RESCHEDULE_PRO_ONLY`.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(bookings): phone-only guests get reschedule notices; no fee when reschedule is refused`

---

### Task 6: Admin plan editor matches what the server reads (F22)

**Files:**
- Modify: `client/src/pages/admin/AdminPlans.jsx:20-31` (`LIMIT_KEYS`)
- Test: `client/src/tests/AdminPlans.test.jsx` (new or extend)

**Interfaces:**
- `LIMIT_KEYS` adds `['crm', 'Client CRM (most-recent clients, -1 all)']`, `['ai_generations', 'AI writes per 30 days']`, `['insights', 'Creator Intelligence (-1 on, 0 off)']`. Keys the server never reads (`calendar_integrations`, `profile_theme_colors`, `bookings_per_year`) get the suffix " — not enforced". The `features` JSON editor gets the heading note "Display only — no code reads these."

- [ ] **Step 1: Failing test** — the editor renders inputs for `crm`, `ai_generations`, `insights`.
- [ ] **Step 2: Run — FAIL.** **Step 3: Implement.** **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(admin): plan editor covers every enforced limit`

---

### Task 7: Small entitlement edges (F23)

**Files:**
- Modify: `server/services/proTaste.js:30-45` (`firstBookingAt`: any status except `pending`, so a cancelled first booking does not restart the 60 days)
- Modify: `server/services/hostWebhooks.js:260` (`attemptDelivery`: re-read `webhookLimit(host)`; drop the delivery when it is 0)
- Test: `server/tests/unit/proTaste.test.js`, `server/tests/unit/hostWebhooks.test.js`

- [ ] **Step 1: Failing tests** — first booking cancelled → anchor is still its `created_at`; a queued retry for a host now on Starter is not sent.
- [ ] **Step 2: Run — FAIL.** **Step 3: Implement.** **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(plans): WhatsApp trial anchor and webhook retries respect the plan`

Not in scope (YAGNI until a real case): revoking Pro on a refunded or charged-back subscription payment.

---

### Task 8: Verify and open the PR

- [ ] `cd server && npm test`; `cd client && npx vitest run --maxWorkers=2 && npx vite build` — green.
- [ ] PR to `release/2026-12`, title `fix(plans): effective plan, upgrade prompts, honest billing copy (audit C)`, listing F6, F13, F16, F19–F23.
- [ ] After ship: sign in as an expired-Pro test host (admin-assign Pro with yesterday's expiry on a test account) and confirm the dashboard shows Starter and /dashboard/upgrade offers "Renew Pro".
