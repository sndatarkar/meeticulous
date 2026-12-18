# Plan Fixes D — Deliver the Pro Promises Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make three /pricing Pro rows true — cohorts, lean weekly moves and priority support — give Starter community-first support, and take peer benchmarks off /pricing until there are enough hosts.

**Architecture:** Cohorts and moves are pure builders in `server/services/intel/`, computed on the fly from the bookings rows the Intelligence controller already loads; they ride the existing server-side gate (`gate.js`), so Starter payloads never contain them. Priority support reads `subscription_plans.support_type` (live: Starter `standard`, Pro `priority`) through the thread owner's effective plan; the inbox sorts and the SLA nudge use it. Starter's human handoff narrows behind a new flag that ships OFF.

**Tech Stack:** Node 22 / Express 4 / Jest; React 18 / Vite / Vitest; Loop & Slot design system.

**Spec:**
- Host plans audit, finding F14 — https://claude.ai/artifact/ND92DVNrqEAdsmZHTZiQeb
- Creator Intelligence design `docs/superpowers/specs/2026-11-16-creator-intelligence-design.md` §8.4 (retention cohorts), §9.3 (show small cohorts with their count), §10 (insight engine: six fields, nothing renders without evidence)
- Founder decisions 2026-12-18: build **cohorts**, **priority support** (Starter = community support, Pro = priority), **lean weekly moves**; **benchmarks** stay unbuilt and leave /pricing.

## Global Constraints

- Branch from `origin/release/2026-12` in a worktree; PR base `release/2026-12`; stop at the PR.
- Gated numbers are absent from a Starter payload, never hidden in CSS (`gate.js` header rule).
- A move renders only when its evidence is non-empty; a move never states a number the builder did not compute (§10).
- Estimates carry `isEstimate: true` and a `basis` string (§8.2).
- `support_type` is read from `subscription_plans`, never hard-coded per slug.
- UI: design-system tokens and existing Intelligence components (`InsightBand`, `GhostCard`); one serif phrase per layout.
- Client tests `npx vitest run --maxWorkers=2 <path>`; build check `npx vite build` (never `npm run build`).
- New flag rows go in through the feature registry (`server/config/featureRegistry.js`) and ship **OFF**.

## Review Focus

1. A host with zero or one paid booking: cohorts returns an empty table and moves returns no items, and the UI says so plainly — tests in Tasks 1 and 2.
2. Bookings with neither `guest_id`, phone nor email (walk-ins) never crash a builder and are left out of guest-based counts — test in Task 1.
3. An expired Pro host: the queue treats them as Starter, and their Intelligence payload has no `cohorts` / `moves` — tests in Tasks 2 and 3.
4. A Starter host with a payout problem can still reach a human when the community flag is ON — test in Task 4.
5. Month boundaries in IST: a booking at 23:30 IST on 31 Jan lands in the January cohort, not February — test in Task 1.

---

### Task 1: Retention cohorts (Pro)

**Files:**
- Create: `server/services/intel/cohorts.js`
- Modify: `server/controllers/intelligenceController.js` (`getDemand` builds `{ ...buildDemand(rows), cohorts: buildCohorts(rows) }`)
- Modify: `client/src/pages/intelligence/IntelDemand.jsx` (cohort table under Retention)
- Test: `server/tests/unit/intelCohorts.test.js` (new), `client/src/tests/IntelDemand.test.jsx` (new or extend)

**Interfaces:**
- Produces: `buildCohorts(rows, { now = Date.now(), months = 6 } = {}) -> { rows: Array<{ month: 'YYYY-MM', guests: number, returned: number[] }>, repeatCurve: Array<{ monthsSince: number, pct: number }>, medianDaysBetween: number|null }`
  - Guest key `r.client_id || r.guest_phone || r.guest_email`; rows without a key are skipped.
  - Only `payment_status === 'paid'` rows count; month is the guest's first paid booking month in IST.
  - `returned[k-1]` = guests of that cohort with a paid booking in month `k` after their first, for k = 1 up to the current month (the current month counts), capped at `months - 1` entries.
  - Cohorts under 5 guests are shown with their count (§9.3) — no suppression.
- Gate: Demand is already a `gatedBlock`, so Starter never receives `cohorts`.

- [ ] **Step 1: Failing tests**

```js
test('guests land in their first paid month (IST) and return counts per month', () => {
  const rows = [
    paid('g1', '2026-01-31T18:00:00Z'), // 23:30 IST, 31 Jan
    paid('g1', '2026-02-10T06:00:00Z'),
    paid('g2', '2026-02-05T06:00:00Z'),
  ];
  const out = buildCohorts(rows, { now: Date.parse('2026-03-15T00:00:00Z'), months: 3 });
  expect(out.rows.find((r) => r.month === '2026-01')).toEqual({ month: '2026-01', guests: 1, returned: [1, 0] });
  expect(out.rows.find((r) => r.month === '2026-02')).toEqual({ month: '2026-02', guests: 1, returned: [0] });
});
test('unpaid and keyless rows are ignored', ...);
test('no paid bookings → empty rows, null median', ...);
```

Client: with `cohorts.rows` of two months, the table shows a row per month with "Guests" and month columns; with empty rows it shows "Cohorts appear after your first paid bookings."

- [ ] **Step 2: Run — FAIL.** `cd server && npx jest tests/unit/intelCohorts.test.js`
- [ ] **Step 3: Implement** the builder (pure, no DB) and the table.
- [ ] **Step 4: Run — PASS**, plus `npx jest tests/unit/intelGate.test.js tests/unit/intelligenceTenancy.test.js`.
- [ ] **Step 5: Commit** — `feat(intel): retention cohorts for Pro`

---

### Task 2: Lean weekly moves (Pro)

**Files:**
- Create: `server/services/intel/moves.js`
- Modify: `server/services/intel/overview.js` (`buildOverview` returns `moves: buildMoves(...)` instead of the `unavailable` placeholder)
- Modify: `server/controllers/intelligenceController.js` (`getOverview` reads the host's `availability.weekly_schedule` once and passes it in)
- Modify: `client/src/pages/intelligence/IntelOverview.jsx` (Pro: "This week" card listing moves; Starter teaser: drop `soon` from the Weekly moves `GhostCard`)
- Modify: `client/src/pages/ClientsV2.jsx:243` (initial `segment` from `useSearchParams().get('segment')` when it matches a `SEGMENTS` value, else `'all'`)
- Test: `server/tests/unit/intelMoves.test.js` (new), `client/src/tests/IntelOverview.test.jsx`

**Interfaces:**
- Consumes: `winBack()` and `forecast()` outputs from `overview.js`; `buildDemand(rows).byWeekday`; `effectiveSchedule(weekly_schedule)` from `server/services/availabilityService.js`.
- Produces: `buildMoves({ winBack, forecast, byWeekday, schedule }) -> { week: 'YYYY-Www', items: Move[] }` where
  `Move = { id: 'win_back'|'unpaid_confirmed'|'closed_busy_day', happened: string, why: string, evidence: object, action: { label: string, href: string }, impact: { text: string, isEstimate: true, basis: string } | null, measure: string }`.
- The three v1 rules (each skipped when its evidence is empty):
  1. `win_back` — evidence `winBack.guests` (≥1). Happened: "{n} guests worth ₹{atStake} haven't booked in {staleDays}+ days." Action: "Open slipping-away clients" → `/dashboard/clients?segment=lapsing` (ClientsV2 change below). Measure: "Rebookings from these guests in 30 days."
  2. `unpaid_confirmed` — evidence `forecast.confirmedUnpaid` (`bookings ≥ 1`). Happened: "₹{value} across {n} confirmed bookings is not paid yet." Action: "See bookings" → `/dashboard/bookings` (add `?filter=unpaid` only if BookingsV2 already supports that filter; do not build one here). Measure: "Paid within 7 days."
  3. `closed_busy_day` — evidence: the weekday with the most bookings (≥ 3 bookings, and ≥ 20% of all) whose `schedule[day]` is empty. Happened: "{Day} brings {pct}% of your bookings, and you're closed on {Day}s." Action: "Open availability" → `/dashboard/availability`. Measure: "Bookings on {Day}s over the next 4 weeks."
- Order: `win_back`, `unpaid_confirmed`, `closed_busy_day`. Max 3 items. No persistence, no email in this version.
- Gate: `moves` is already in `GATED`, so Starter never receives it.

- [ ] **Step 1: Failing tests**

```js
test('no evidence → no moves', () => {
  expect(buildMoves({ winBack: { guests: [] }, forecast: { confirmedUnpaid: { bookings: 0 } }, byWeekday: [], schedule: {} }).items).toEqual([]);
});
test('win-back move carries its numbers from the winBack block', ...); // happened contains '₹14,200' when atStake 14200
test('closed busy day needs ≥3 bookings and ≥20% share', ...);       // 2 Sunday bookings → no move; 4 of 10 → move
test('a closed day with no history is not a move', ...);
```

Client: Pro payload with two moves renders two cards, each with its action link; Pro payload with `items: []` renders "Nothing needs your attention this week."

- [ ] **Step 2: Run — FAIL.** `cd server && npx jest tests/unit/intelMoves.test.js`
- [ ] **Step 3: Implement.** Rupee formatting uses the existing helper in `overview.js` (or `Intl.NumberFormat('en-IN')`), not string concatenation.
- [ ] **Step 4: Run — PASS**, plus `npx jest tests/unit/intelGate.test.js`.
- [ ] **Step 5: Commit** — `feat(intel): lean weekly moves (win-back, unpaid, closed busy day)`

---

### Task 3: Priority queue for Pro in the support inbox

**Files:**
- Modify: `server/services/supportChatService.js` (`listQueue` attaches `support_tier`)
- Modify: `client/src/utils/supportSla.js` (`inboxSort`)
- Modify: `client/src/pages/admin/AdminSupportChat.jsx` (queue row shows a `Pro` chip when `support_tier === 'priority'`)
- Modify: `server/services/supportSlaNudge.js` (`LEVELS` per tier)
- Test: `server/tests/unit/supportQueueTier.test.js` (new), `client/src/tests/supportSla.test.js` (extend), `server/tests/unit/supportSlaNudge.test.js` (extend or new)

**Interfaces:**
- `listQueue(...)` — after loading threads, one `profiles` read for all `user_id`s (`id, plan, plan_expires_at`), then `t.support_tier = (await planService.getPlan(planService.resolveVendorPlan(p))).support_type === 'priority' ? 'priority' : 'standard'`. Guests and visitors (no host plan) → `'standard'`.
- `inboxSort(a, b, nowMs)` — waiting rows split into a front lane (`support_tier === 'priority' || priority === 'high'`) and the rest; front lane first, then longest wait, then recency. A Starter payout thread (high) shares the front lane with Pro.
- `supportSlaNudge`: `LEVELS_BY_TIER = { priority: { 1: 60 min, 2: BUSINESS_DAY_MIN / 2 }, standard: { 1: 120, 2: BUSINESS_DAY_MIN } }` — the thread's tier comes from the same lookup. **Founder to confirm the Pro targets in PR review.**

- [ ] **Step 1: Failing tests** — `listQueue` returns `support_tier: 'priority'` for a live Pro owner, `'standard'` for an expired Pro and for a guest; `inboxSort` puts a Pro thread waiting 5 min above a Starter "how do I" thread waiting 60 min, but a Starter payout thread waiting 60 min above a Pro thread waiting 5 min; SLA nudge alerts a Pro thread at 61 business minutes and not a Starter one.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** Reuse the `planService` cache; no per-thread query.
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `feat(support): Pro threads lead the inbox and get a shorter reply target`

---

### Task 4: Community-first support for Starter (behind a flag, ships OFF)

**Files:**
- Modify: `server/config/featureRegistry.js` (add `starter_community_support`, scope `vendor`, default OFF)
- Modify: `server/controllers/supportController.js:286` (`escalateThread`)
- Modify: `client/src/components/chat/SupportChat.jsx` (handoff copy for Starter when refused)
- Test: `server/tests/unit/supportEscalateTier.test.js` (new), `client/src/tests/SupportChat.test.jsx` (extend)

**Interfaces:**
- Produces: `STARTER_HUMAN_CATEGORIES = ['payout', 'kyc', 'billing']` exported from `server/config/supportCategories.js` (kept beside the category list it filters).
- `escalateThread`: when the flag is ON and the thread owner's effective plan has `support_type !== 'priority'` and `req.body.category` is not in `STARTER_HUMAN_CATEGORIES` → 200 `{ community: true, community_url: '/community/s/host-corner', message: 'On Starter, Tithi and the host community answer this. Payout, KYC and billing questions still reach our team.' }` with no status change. Flag OFF → today's behaviour exactly.
- Client: on `community: true`, show the message and a button to the community link; keep "Ask Tithi" in place.

- [ ] **Step 1: Failing tests** — flag ON + Starter + `category: 'bookings'` → `{ community: true }` and `chat.escalate` not called; flag ON + Starter + `category: 'payout'` → escalated; flag ON + Pro + any category → escalated; flag OFF + Starter → escalated.
- [ ] **Step 2: Run — FAIL.**
- [ ] **Step 3: Implement.** Check the community space slug against `v3.185_community.sql` (`host-corner`) before hard-coding the path; if a route helper exists, use it.
- [ ] **Step 4: Run — PASS.**
- [ ] **Step 5: Commit** — `feat(support): community-first support for Starter behind starter_community_support (off)`

---

### Task 5: /pricing says what ships

**Files:**
- Modify: `client/src/data/plans.js` — line 99 → `"Creator Intelligence: forecast, win-back, cohorts, weekly moves"`; line 255 label → `"Creator Intelligence — forecast, win-back, audience, demand, cohorts, weekly moves"`; line 265 → `{ label: "Support", free: "Tithi + host community; our team for payouts, KYC & billing", premium: "Priority queue, faster reply target" }`
- Modify: `client/src/pages/intelligence/IntelOverview.jsx:243` (Starter teaser: remove the "Peer benchmarks" `GhostCard`)
- Modify: `server/services/intel/overview.js` (keep `benchmarks: { unavailable }`; comment that it is off /pricing until k ≥ 5 cohorts exist)
- Test: `client/src/__tests__/commissionRates.test.js` stays green; add an assertion in a new `client/src/tests/planMatrixHonesty.test.js` that no `PLAN_MATRIX` or `PREMIUM_PLAN.features` string contains `benchmark`.

- [ ] **Step 1: Failing test** — `planMatrixHonesty.test.js` fails on today's `plans.js`.
- [ ] **Step 2: Run — FAIL.** **Step 3: Implement.** **Step 4: Run — PASS.**
- [ ] **Step 5:** Note in the PR that the Starter support cell describes the flag-ON world; flip `starter_community_support` and ship this copy together, or hold Task 5's support line until the flip.
- [ ] **Step 6: Commit** — `fix(pricing): list what Pro ships; benchmarks off until enough hosts`

---

### Task 6: Verify and open the PR

- [ ] `cd server && npm test`; `cd client && npx vitest run --maxWorkers=2 && npx vite build` — green.
- [ ] PR to `release/2026-12`, title `feat(pro): cohorts, weekly moves, priority support (audit D)`. Body: founder decisions, the Pro SLA targets to confirm, and "`starter_community_support` ships OFF".
- [ ] After ship: as the Pro test host, open /dashboard/intelligence — Demand shows a cohort table (or its empty line), Overview shows "This week"; as a Starter host, both payloads lack `cohorts` and `moves` (network tab).
