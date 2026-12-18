# Plan Fixes A — Security and Billing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the paths that grant Pro without payment, leak guest phone numbers, or silently move a paying host onto Starter.

**Architecture:** Server-only fixes plus one migration. The billing fixes stay inside `subscriptionService` and the two places that call it from outside the webhook (sync endpoint, reconciler). The renewal grace is stored as data (`plan_expires_at = cycle end + 3 days`) so the many `resolveVendorPlan` callers stay unchanged.

**Tech Stack:** Node 22, Express 4, Jest, Supabase (PostgREST + SQL migrations applied by hand), Razorpay Subscriptions.

**Spec:** Host plans audit, sections D and F (findings F1, F2, F5, F12, F17, F18), https://claude.ai/artifact/ND92DVNrqEAdsmZHTZiQeb. Founder decisions on 2026-12-18: renewal grace = **3 days**.

## Global Constraints

- Branch from `origin/release/2026-12` in a worktree; PR base `release/2026-12`; stop at the PR.
- Money / auth / subscription code: write the failing test first (superpowers:test-driven-development).
- Plan limits and prices come from `subscription_plans`; never hard-code them.
- Every new migration: next free number is `v3.268`; record it in `docs/database-schema.md` → "Migration Status Log"; apply to live only after the founder says so.
- Server tests: `cd server && npx jest <path>`; full suite `npm test` before the PR.
- Do not touch withholding (TDS/TCS) or commission-rate code.

## Review Focus

1. A host switching monthly → annual (deferred `start_at`) must keep the access they already paid for while the new mandate sits in `authenticated` — test in Task 1.
2. A cancelled subscription must not keep the 3-day grace — test in Task 3.
3. A gifted Pro host (no mandate) must keep its gift end date exactly — test in Task 3.
4. A guest (not host) reading their own bookings through the app must be unaffected by the grant revoke — the app reads bookings only via the service role; confirm with the grep in Task 2.
5. The onboarding flow for a brand-new host (no plan yet) must still activate Starter — test in Task 4.

---

### Task 1: Grant Pro only after a real charge (F1, Critical)

**Files:**
- Modify: `server/services/subscriptionService.js` (`ACTIVE_STATES`, `activateFromSubscription`)
- Modify: `server/controllers/paymentController.js:853` (`syncVendorSubscription`)
- Modify: `server/services/subscriptionReconciler.js:80`
- Test: `server/tests/unit/subscriptionService.test.js`, `server/tests/unit/subscriptionReconciler.test.js`

**Interfaces:**
- Produces: `ACTIVE_STATES = ['active']` (exported, same name). New export `PENDING_AUTH_STATES = ['authenticated']`.
- `activateFromSubscription({ rzpSub, rzpPayment })` keeps its signature. New rule: when `rzpSub.status !== 'active'` **or** the payment is a mandate-auth token (`amount / 100 <= AUTH_TOKEN_MAX_RUPEES`), it records `razorpay_subscription_id` and `subscription_status: 'authenticated'` on the profile but does **not** change `plan`, `plan_expires_at` or `current_period_end`; returns `{ activated: false, reason: 'awaiting first charge' }`.

- [ ] **Step 0: Confirm Razorpay behaviour in test mode (no code)**

In the Razorpay test dashboard create a subscription with `start_at` 2 days ahead, authorise it with a test UPI handle, then fetch it. Record `status`, `current_start`, `current_end`, `charge_at` in the PR description. Expected: `status: "authenticated"`, `current_end: null`. If Razorpay reports `active` instead, stop and report back — the finding is then smaller than the audit says.

- [ ] **Step 1: Write the failing tests**

In `subscriptionService.test.js`, replace the two tests that currently assert access on an auth token / missing payment:

```js
test('authenticated mandate (no charge yet) records the sub but grants nothing', async () => {
  const { profileUpdate, insert } = wireSupabase();
  const r = await svc.activateFromSubscription({ rzpSub: { ...RZP_SUB, status: 'authenticated', current_end: null } });
  expect(r).toEqual({ activated: false, reason: 'awaiting first charge' });
  const patch = profileUpdate.mock.calls[0][0];
  expect(patch).toMatchObject({ razorpay_subscription_id: 'sub_123', subscription_status: 'authenticated' });
  expect(patch).not.toHaveProperty('plan');
  expect(patch).not.toHaveProperty('plan_expires_at');
  expect(insert).not.toHaveBeenCalled();
});

test('UPI auth-token payment (₹1.18) grants nothing', async () => {
  const { profileUpdate } = wireSupabase();
  const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_auth', amount: 118 } });
  expect(r.activated).toBe(false);
  expect(profileUpdate.mock.calls[0][0]).not.toHaveProperty('plan');
});

test('active sub with a real charge still activates', async () => {
  const { profileUpdate } = wireSupabase();
  const r = await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'pay_1', amount: 19900 } });
  expect(r.activated).toBe(true);
  expect(profileUpdate.mock.calls.at(-1)[0].plan).toBe('creator');
});
```

Keep the existing "activation without a payment entity grants access" test only for `status: 'active'` (the `subscription.activated` webhook fires after the first charge).

In `subscriptionReconciler.test.js` change the mocked `ACTIVE_STATES` to `['active']` and add: `test('authenticated sub is left pending, not activated')` asserting `activateFromSubscription` is not called and the row is not released while inside the grace window.

- [ ] **Step 2: Run them — expect FAIL**

Run: `cd server && npx jest tests/unit/subscriptionService.test.js tests/unit/subscriptionReconciler.test.js`
Expected: the three new tests fail (current code grants on `authenticated` and on the auth token).

- [ ] **Step 3: Implement**

`subscriptionService.js`: `ACTIVE_STATES = ['active']`; at the top of `activateFromSubscription`, after the notes check, branch to the record-only update described in Interfaces. In `syncVendorSubscription` and the reconciler, call `activateFromSubscription` for `ACTIVE_STATES` as today; for `PENDING_AUTH_STATES` do nothing (sync returns `{ status: 'authenticated' }`). Leave the switch credit logic (`paymentController.js:771-808`) alone: the old plan's `plan_expires_at` already covers the credit days.

- [ ] **Step 4: Run them — expect PASS**, then `npx jest tests/unit/createVendorSubscription.test.js tests/unit/verifySubscription.test.js` stays green.

- [ ] **Step 5: Commit** — `fix(billing): grant Pro only after the first real charge`

---

### Task 2: Stop the guest-phone leak (F2, High) and public availability read (new, Low)

**Files:**
- Modify: `server/controllers/vendorController.js` (`getTransactions`, lines 20-66)
- Create: `server/migrations/v3.268_revoke_browser_reads.sql`
- Test: `server/tests/unit/vendorTransactionsRedaction.test.js` (new), `server/tests/unit/revokeBrowserReadsMigration.test.js` (new)
- Modify: `docs/database-schema.md` (Migration Status Log, "Not applied" entry)

**Interfaces:**
- Consumes: `redactBookingContact(booking, { role: 'host', plan }, now)` from `server/lib/contactVisibility.js`; `planService.resolveVendorPlan`.
- Produces: `getTransactions` response rows carry `guest_phone: null` unless the 15-minute window is open; `limit` is clamped to 1..100.

- [ ] **Step 1: Write the failing tests**

`vendorTransactionsRedaction.test.js` (mock `config/supabase` like `crmCap.test.js`): two paid bookings, one `scheduled_at` 3 days ahead, one 5 minutes ahead; call `getTransactions` with `req.query = { limit: '100000' }`.

```js
expect(body.limit).toBe(100);
expect(byId.future.guest_phone).toBeNull();
expect(byId.soon.guest_phone).toBe('9876543210');
```

`revokeBrowserReadsMigration.test.js` (pattern of `lockdownAnonWritesMigration.test.js`):

```js
expect(sql).toMatch(/REVOKE\s+SELECT\s+ON\s+(TABLE\s+)?public\.bookings\s+FROM\s+anon,\s*authenticated;/i);
expect(sql).toMatch(/REVOKE\s+SELECT\s+ON\s+(TABLE\s+)?public\.availability\s+FROM\s+anon,\s*authenticated;/i);
expect(sql).not.toMatch(/GRANT[^;]*\bSELECT\b[^;]*(bookings|availability)[^;]*TO[^;]*(anon|authenticated)/i);
```

- [ ] **Step 2: Run — expect FAIL** (`npx jest tests/unit/vendorTransactionsRedaction.test.js tests/unit/revokeBrowserReadsMigration.test.js`).

- [ ] **Step 3: Implement**

`getTransactions`: clamp `limit` with `Math.min(100, Math.max(1, parseInt(limit) || 20))`; read the host's `plan, plan_expires_at` once; map rows through `redactBookingContact(row, { role: 'host', plan: resolveVendorPlan(host) }, Date.now())`. Also select `services(title, price, duration, meeting_mode)` because the redactor reads `meeting_mode`.

Migration: the two `REVOKE` lines, plus a header comment that the browser never reads these tables (verified: no `supabase.from(` in `client/src`) and how to roll back.

Check before committing: `grep -rn "supabase.from(\|\.from('bookings')\|\.from('availability')" client/src` returns nothing outside tests.

- [ ] **Step 4: Run — expect PASS.**

- [ ] **Step 5: Record** `v3.268_revoke_browser_reads` under "Not applied" in `docs/database-schema.md`.

- [ ] **Step 6: Commit** — `fix(privacy): redact guest phone in transactions, revoke browser reads on bookings/availability`

---

### Task 3: Three-day renewal grace, no grace after cancel (F5, High)

**Files:**
- Modify: `server/services/subscriptionService.js` (`activateFromSubscription`, `markCancelled`, `markHalted`; add `markPending`)
- Modify: `server/controllers/paymentController.js:1526-1550` (route `subscription.pending` for Pro to `markPending`)
- Modify: `server/services/subscriptionExpiry.js` (date shown = `current_period_end`)
- Modify: `client/src/pages/UpgradePlan.jsx:150` (renewal/expiry date = `current_period_end || plan_expires_at`)
- Test: `server/tests/unit/subscriptionService.test.js`, `server/tests/unit/subscriptionHaltedNotify.test.js`

**Interfaces:**
- Produces: exported const `RENEWAL_GRACE_DAYS = 3` in `subscriptionService.js`.
- On activation: `current_period_end = cycle end`, `plan_expires_at = cycle end + RENEWAL_GRACE_DAYS` (the never-shrink and gift rules keep working on `plan_expires_at`).
- `markCancelled(rzpSub)`: also sets `plan_expires_at = current_period_end` (drops the grace).
- `markHalted(rzpSub)`: also sets `plan_expires_at = least(plan_expires_at, now())` — retries are exhausted, access ends.
- `markPending(rzpSub)`: sets `subscription_status: 'pending'`, touches nothing else.

- [ ] **Step 1: Write the failing tests**

```js
test('activation stores the cycle end and a 3-day grace', async () => {
  const { profileUpdate } = wireSupabase();
  await svc.activateFromSubscription({ rzpSub: RZP_SUB, rzpPayment: { id: 'p1', amount: 19900 } });
  const patch = profileUpdate.mock.calls.at(-1)[0];
  expect(patch.current_period_end).toBe('2025-02-01T00:00:00.000Z');
  expect(patch.plan_expires_at).toBe('2025-02-04T00:00:00.000Z');
});
test('cancel removes the grace', ...)            // plan_expires_at === current_period_end
test('halted ends access now', ...)              // plan_expires_at <= Date.now()
test('pending only marks status', ...)           // patch === { subscription_status: 'pending', updated_at: any }
test('a gift conversion still does not carry the gift end', ...) // keep the existing gift test passing
```

- [ ] **Step 2: Run — expect FAIL.**
- [ ] **Step 3: Implement** as in Interfaces. `markCancelled` needs `current_period_end`: select it in the update's `.select()`, or update with a SQL-equivalent two-step (read then write) scoped by `razorpay_subscription_id`.
- [ ] **Step 4: Run — expect PASS**; then the full `npx jest tests/unit/subscription*`.
- [ ] **Step 5: Commit** — `fix(billing): 3-day renewal grace for live mandates; none after cancel or halt`

---

### Task 4: `activate-free` must not downgrade a paying host (F12)

**Files:**
- Modify: `server/controllers/vendorOnboardingController.js:328` (`activateFreePlan`)
- Test: `server/tests/unit/onboardingCompletion.test.js` (add cases) 

**Interfaces:**
- `activateFreePlan(vendorId)`: if `getActivePlan(vendorId)` returns a non-free slug, skip the plan write and just `advanceToLive(vendorId)`.

- [ ] **Step 1: Failing test** — a host with `plan: 'premium'`, `plan_expires_at` next month: after `activateFreePlan`, no `profiles.update` call contains `plan`. A host with `plan: null`: update contains `{ plan: 'free' }`.
- [ ] **Step 2: Run — FAIL.** `npx jest tests/unit/onboardingCompletion.test.js`
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `fix(onboarding): activate-free never overwrites a paid plan`

---

### Task 5: Retire the legacy one-time annual purchase (F17)

**Files:**
- Modify: `server/routes/paymentRoutes.js:32-33` (delete both routes)
- Modify: `server/controllers/paymentController.js` (delete `subscribePlan`, `verifySubscription` and their exports, lines ~397-622)
- Modify: `client/src/services/api.js:530-531` (delete `subscribePlan`, `verifySubscription`)
- Delete: `server/tests/unit/verifySubscription.test.js`; trim `server/tests/unit/verifyPaymentLoadStub.test.js` to what remains

- [ ] **Step 1: Prove no caller** — `grep -rn "subscribePlan\|verifySubscription\|/payment/subscribe\b\|verify-subscription" client/src server --include=*.js --include=*.jsx` lists only the lines being deleted and their tests. Paste the output in the commit message.
- [ ] **Step 2: Delete**, run `cd server && npm test` (green) and `cd client && npx vite build` (green; do NOT run `npm run build` — its prerender hits prod and can IP-ban us).
- [ ] **Step 3: Commit** — `chore(billing): remove unused one-time annual purchase routes`

---

### Task 6: Admin plan assignment guard (F18)

**Files:**
- Create: `server/services/planAssignGuard.js`
- Modify: `server/controllers/planAdminController.js` (`assignPlan`), `server/controllers/host360Controller.js` (`assignHostPlan`)
- Test: `server/tests/unit/planAssignGuard.test.js` (new); keep `planAssignmentAudit.test.js` green

**Interfaces:**
- Produces: `checkPlanAssignment({ admin, plan, profile }) -> { ok: true } | { ok: false, status: 403|409, message: string }`
  - `plan.active === false` and not a free slug → requires `admin.permissions.includes('*')`, else 403 `"Only a super admin can assign <plan.name>."`
  - free slug while `profile.subscription_status === 'active' && profile.razorpay_subscription_id` → 409 `"This host has a live Pro mandate. Cancel it first, or it will re-grant Pro at the next charge."`
- Both controllers read `subscription_status, razorpay_subscription_id` with the existing pre-update profile read and call the guard before writing.

- [ ] **Step 1: Failing tests** — the three branches above plus `{ ok: true }` for an `active` row by a non-super admin.
- [ ] **Step 2: Run — FAIL.** `npx jest tests/unit/planAssignGuard.test.js`
- [ ] **Step 3: Implement** the guard and wire both controllers.
- [ ] **Step 4: Run — PASS**, plus `npx jest tests/unit/planAssignmentAudit.test.js tests/unit/planGiftAdmin.test.js`.
- [ ] **Step 5: Commit** — `fix(admin): super-admin only for hidden tiers; refuse free over a live mandate`

---

### Task 7: Verify and open the PR

- [ ] `cd server && npm test` — all green (report any pre-existing failure separately, with its output).
- [ ] `cd client && npx vitest run --maxWorkers=2` and `npx vite build` — green.
- [ ] PR to `release/2026-12`, title `fix(plans): billing + privacy entitlement fixes (audit A)`. Body lists F1, F2, F5, F12, F17, F18, the Step 0 Razorpay evidence, and **"v3.268 not applied — apply on live after merge, on the founder's go"**.
- [ ] After the founder applies v3.268: re-run the live probe `GET /rest/v1/bookings?select=guest_phone` with a host token — expect `42501`.
