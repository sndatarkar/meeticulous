# The Collective, release 1: safe money and access

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Test first for every task.

**Goal:** paid access follows verified payment, plan changes never lose or double billing, and members-only content reaches members only.

**Architecture:** one plan-change module replaces the order-based upgrade. A change is a new Razorpay subscription whose `notes` say what it replaces; one idempotent `settlePlanChange` is called by the browser return, the webhook and an hourly reconciler. Content uses one entitlement check in `store.js`.

**Tech Stack:** Express 4, Supabase, Razorpay Subscriptions, Jest; React 18, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-the-collective-design.md`

## Global constraints

- Upgrade price: `(new - old) x days left / days in cycle`, at least ₹1.
- Access needs a captured payment. `authenticated` is not payment.
- Grace after a failed renewal stays 3 days. No grace for a membership set to cancel.
- Migration is a file only. It is not applied to the live database in this work.
- Before the migration is applied, a plan change must stop before any payment opens.
- No withheld amount, rate or commission changes.

## Proven in Razorpay test mode, 2026-12-23

A subscription with `start_at` at period end plus one `addons` item: checkout says "₹200 will be charged now, then ₹499 every month". After payment by card: subscription `authenticated`, `current_end` null, one invoice `paid` for 20000 paise, payment `captured` with `invoice_id` and empty `notes`. UPI is offered in the same checkout; a UPI payment could not be completed in test mode.

## Review focus

1. The tab closes after paying an upgrade: the webhook or reconciler finishes it.
2. The same event arrives three times: one charge row, one tier move.
3. An old mandate that failed to cancel charges again: it must not move the member back.
4. A member who cancelled then sees the old mandate's `cancelled` webhook early: paid time stays.
5. The database is down during an entitlement read: gated content stays locked.

## Tasks

### 1. Migration `v3.272_membership_plan_changes.sql`
- Subscriptions: `pending_subscription_id`, `pending_tier_id`, `pending_cadence`, `pending_approved_at`.
- `tier_id` foreign key becomes `NO ACTION`. Tier status accepts `archived`.
- Private bucket `community-private`.

### 2. Price: `lib/membershipProration.js`
- `quoteUpgrade({ currentPriceInr, newPriceInr, periodEndIso, now, cycleDays }) -> { dueNowInr, remainingDays }`. The client `previewUpgrade` mirrors it.

### 3. Changes: `services/membershipPlanChange.js`
- `planChange({ current, tier, cadence, now }) -> { kind, dueNowInr, startAt, remainingDays }`, `kind` is `upgrade`, `period_end` or `restart`.
- `startPlanChange({ current, tier, cadence, memberId, hostId, consent }) -> { subscription, change }`.
- `settlePlanChange({ rzpSub }) -> { settled, pending, reason, tierId }`.
- Routes: `/subscribe` decides join or change; new `/renew-mandate` for undo cancel and new payment method; `/upgrade/verify` is removed.

### 4. Access and ending: `membershipBillingService.js`, `entitlement.js`
- `activateFromSubscription` ignores a mandate without a charge and refuses to replace a different live mandate.
- `markCancelled` keeps paid time. `endMembership` closes the row and falls back to the free tier.
- `cancelForMember({ memberId, hostId, now })`. Sync activates only an `active` subscription.

### 5. Tier safety and MRR: `membershipController.js`
- Delete refused when a tier has subscriptions or posts; `archived` accepted and not counted in limits. Yearly price / 12.

### 6. Reconciler: `services/membershipReconciler.js`, job `membership-reconcile` in `server.js`, 60 minutes.

### 7. Content: `store.js`, `communityController.js`, `prerenderCommunity.js`, `notify.js`, `entitlement.js`, `indexable.js`, `institutionalMemory.js`, `membershipNotify.js`
- `store.unlockedPostIds(rows, viewerId) -> Set`, used on every path.

### 8. Images: `services/community/privateMedia.js`, `scripts/moveGatedMedia.js` (dry run by default)

### 9. Client: checkout, member page, tier editor, policy text

### 10. Full tests, build, review, PR to `release/2026-12`
