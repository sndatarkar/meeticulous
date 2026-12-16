# Host Booking Webhooks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pro hosts receive signed booking events (confirmed, rescheduled, cancelled) at URLs they choose, with retries and a visible delivery log.

**Architecture:** Booking code calls one function, `enqueueBookingEvent`, in the background. It stores one delivery row per webhook and sends it at once; a 5-minute job retries what failed. All outbound requests go through one helper that refuses private addresses at connection time.

**Tech Stack:** Node 22, Express 4, Supabase (Postgres), Jest; React 18, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-16-host-webhooks-design.md`

## Global Constraints

- Worktree `../mt-wt-host-webhooks`, branch `feat/host-webhooks`, PR base = the open `release/YYYY-MM`. Stop at the PR; do not merge.
- A webhook failure never blocks, delays or fails a booking, payment, reschedule or cancellation.
- Never send commission, GST, TDS/TCS, payout figures, Razorpay IDs or guest notes.
- HTTPS only, default port, 10 second timeout, redirects not followed.
- Retry delays in minutes: 5, 15, 60, 240, 1120. Six attempts, then failed.
- Pause after 3 days without success. Delete delivery rows after 30 days.
- Plan limit is read from `subscription_plans.limits.webhooks`; never hardcode 3 in app code.
- Flag `host_webhooks` ships OFF and fails closed.
- API path is `/api/host-webhooks`. `/api/webhooks` is already used by incoming provider webhooks.
- UI follows `design-system/BRAND_RULES.md`; no ring or frame around a checkbox (`.mt-check`).
- Do not run `npm run build` in `client` (its prerender can ban the office IP). Use `npx vite build`.
- Applying the migration to the live DB is a separate step that needs the founder's yes.

## Review Focus

1. A booking moved A → B → A: the host expects two separate reschedule events (Task 3).
2. The confirmation reconciler re-runs a paid booking: the host expects one event, not two (Task 3).
3. The first send and the retry job overlap: the receiver expects one request (Task 3).
4. A saved hostname later points at a private address: the send is refused (Task 2).
5. An unpaid hold is cancelled: the host expects nothing, as in the dashboard (Task 4).

---

### Task 1: Tables, plan limit and switch

**Files:**
- Create: `server/migrations/v3.260_host_webhooks.sql` (use the next free number on the release branch at the time)
- Modify: `server/config/featureRegistry.js`, `server/services/featureFlags.js` (`FAIL_CLOSED_KEYS`), `client/src/pages/admin/AdminPlans.jsx` (`LIMIT_KEYS`), `docs/database-schema.md`
- Test: `server/tests/unit/hostWebhooksFlag.test.js`

**Interfaces:**
- Produces: tables `host_webhooks`, `host_webhook_deliveries`; flag `host_webhooks`; plan key `limits.webhooks`.

- [ ] **Step 1: Set up the worktree.** Junction `server/node_modules` and `client/node_modules` from the main clone and copy `client/.env`, as in `CLAUDE.md`. Run `cd server && npx jest tests/unit/requireCrm.test.js`. Expected: PASS.

- [ ] **Step 2: Write the failing tests** (mock Supabase as `featureRegistrySync.test.js` does)

```js
test('host_webhooks is seeded OFF', async () => {
  await syncRegistry();
  expect(inserted.find((r) => r.key === 'host_webhooks').enabled).toBe(false);
});
test('host_webhooks stays off when its row is missing', async () => {
  expect(await isFeatureEnabled('host_webhooks')).toBe(false);
});
```

- [ ] **Step 3: Run** `npx jest tests/unit/hostWebhooksFlag.test.js`. Expected: FAIL.

- [ ] **Step 4: Add the flag** to the registry (`scope: 'vendor'`, `enabled: false`) and to `FAIL_CLOSED_KEYS`. Add `['webhooks', 'Webhook URLs']` to `LIMIT_KEYS`.

- [ ] **Step 5: Write the migration.** Additive, idempotent, with a rollback comment.

```sql
CREATE TABLE IF NOT EXISTS host_webhooks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  url           text NOT NULL CHECK (char_length(url) <= 2000),
  secret_enc    text NOT NULL,
  events        text[] NOT NULL,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  failing_since timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS host_webhooks_host ON host_webhooks (host_id);

CREATE TABLE IF NOT EXISTS host_webhook_deliveries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id       uuid NOT NULL REFERENCES host_webhooks(id) ON DELETE CASCADE,
  host_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event            text NOT NULL,
  event_key        text NOT NULL,
  payload          jsonb NOT NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts         int NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  last_status_code int,
  last_error       text,
  delivered_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webhook_id, event_key)
);
CREATE INDEX IF NOT EXISTS host_webhook_deliveries_due ON host_webhook_deliveries (next_attempt_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS host_webhook_deliveries_host ON host_webhook_deliveries (host_id, created_at DESC);

ALTER TABLE host_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE host_webhook_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON host_webhooks, host_webhook_deliveries FROM anon, authenticated;

UPDATE subscription_plans SET limits = COALESCE(limits, '{}'::jsonb) || '{"webhooks":3}'::jsonb
 WHERE slug IN ('premium', 'premium_founding', 'creator', 'professional', 'supreme');
```

Also insert the `HOST_WEBHOOK_PAUSED` row into `notification_events` with email and in-app on, WhatsApp off, following `v3.226`.

- [ ] **Step 6: Run** the flag test and `npx jest tests/unit/lockdownAnonRpcMigration.test.js`. Expected: PASS. Record the migration as **pending** in the Migration Status Log.

- [ ] **Step 7: Commit** `feat(webhooks): tables, plan limit and switch`

---

### Task 2: Safe outbound POST

**Files:**
- Create: `server/lib/publicHttp.js`
- Test: `server/tests/unit/publicHttp.test.js`

A parallel branch, `fix/link-preview-ssrf`, may already have added an address check under `server/lib/`. Look first. If it has merged, import its check and write only what is missing here.

**Interfaces:**
- Produces:
  - `isPublicAddress(ip: string): boolean`
  - `parseWebhookUrl(raw: string): { ok: true, url: string } | { ok: false, message: string }`
  - `postJson(url: string, body: string, headers: object, opts?: { timeoutMs?: number, lookup?: Function, request?: Function }): Promise<{ ok: boolean, statusCode: number|null, error: 'timeout'|'blocked_address'|'redirect'|'http_error'|'network'|null }>`. Never rejects.

- [ ] **Step 1: Write the failing tests**

```js
test.each(['127.0.0.1', '10.0.0.5', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1',
  '0.0.0.0', '224.0.0.1', '::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1',
  '64:ff9b::7f00:1', 'not-an-ip', ''])('%s is not public', (ip) => expect(isPublicAddress(ip)).toBe(false));
test.each(['8.8.8.8', '2606:4700:4700::1111'])('%s is public', (ip) => expect(isPublicAddress(ip)).toBe(true));

test.each(['http://a.com/x', 'https://a.com:8443/x', 'https://u:p@a.com/x', 'https://127.0.0.1/x',
  'https://[::1]/x', 'https://localhost/x', 'ftp://a.com', 'nope'])('rejects %s', (u) => expect(parseWebhookUrl(u).ok).toBe(false));
test('accepts a normal hook URL', () => expect(parseWebhookUrl(' https://hook.make.com/abc ').url).toBe('https://hook.make.com/abc'));

test('refuses a hostname that resolves to a private address', async () => {
  const lookup = (h, o, cb) => cb(null, [{ address: '10.0.0.5', family: 4 }]);
  expect(await postJson('https://evil.example/x', '{}', {}, { lookup })).toEqual({ ok: false, statusCode: null, error: 'blocked_address' });
});
```

With a fake `request`, also assert: 204 gives `ok: true`; 302 gives `error: 'redirect'` and only one request; 500 gives `error: 'http_error', statusCode: 500`; no reply within `timeoutMs` gives `error: 'timeout'`; a response that trickles past `timeoutMs` also gives `'timeout'`.

- [ ] **Step 2: Run** `npx jest tests/unit/publicHttp.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** Use `net.BlockList` for the ranges and fail closed on anything `net.isIP` rejects. Use `https.request` with a custom `lookup` that resolves, rejects if **any** returned address is not public, and passes on the checked address, so the checked address is the one connected to. IP-literal hosts skip `lookup`, so check them before connecting. The timeout covers the whole exchange; discard the response body. Do not change `isPrivateOrReservedIp` in `ipBlocklist.js`: it decides IP bans.

- [ ] **Step 4: Run** the test. Expected: PASS. **Commit** `feat(webhooks): outbound POST that refuses private addresses`

---

### Task 3: Store, sign and send events

**Files:**
- Create: `server/services/hostWebhooks.js`
- Test: `server/tests/unit/hostWebhooks.test.js` (use `tests/integration/fakeSupabase.js`; add the unique key `host_webhook_deliveries: webhook_id + event_key` to it)

**Interfaces:**
- Consumes: `postJson` (Task 2); `encrypt`/`decrypt` from `utils/cryptoTokens`; `planService.resolveVendorPlan`, `getPlan`; `isFeatureEnabled`.
- Produces:
  - `EVENTS = ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled']`
  - `webhookLimit(hostId: string): Promise<number>`
  - `buildPayload({ id, type, createdAt, booking, timezone, previousStart, cancelledBy }): object`
  - `sign(secret: string, timestamp: number, body: string): string`
  - `enqueueBookingEvent(type: string, bookingId: string, opts?: { previousStart?: string, cancelledBy?: string, changeKey?: string }): Promise<{ queued: number }>`. Never rejects.
  - `attemptDelivery(deliveryId: string): Promise<'delivered'|'retry'|'failed'|'skipped'>`
  - `processDue(limit = 50): Promise<{ sent: number, failed: number }>`
  - `newSecret(): string` (`whsec_` + 32 random bytes, base64url)

- [ ] **Step 1: Write the failing payload and signature tests**

```js
test('payload matches the spec and leaks no money internals', () => {
  const p = buildPayload({ id: 'd1', type: 'booking.confirmed', createdAt: 'T', booking: bookingRow, timezone: 'Asia/Kolkata' });
  expect(p.id).toBe('evt_d1');
  expect(p.data.guest).toEqual({ name: 'Asha K', email: 'asha@example.com', phone: '+919876543210' });
  expect(p.data.amount_paid).toBe(510);
  expect(p.data.previous_start).toBeNull();
  expect(JSON.stringify(p)).not.toMatch(/commission|tds|tcs|gst|vendor_amount|razorpay|notes/i);
});
test('signature', () => {
  const v1 = crypto.createHmac('sha256', 'whsec_x').update('1700000000.{}').digest('hex');
  expect(sign('whsec_x', 1700000000, '{}')).toBe(`t=1700000000,v1=${v1}`);
});
```

Give `bookingRow` non-null commission, TDS, Razorpay and notes fields, so the leak check means something.

- [ ] **Step 2: Write the failing delivery tests**, one per line:
  - flag off, limit 0, paused webhook, or event not selected: `queued` is 0 and `postJson` is not called
  - the same `booking.confirmed` enqueued twice: one row, one request
  - reschedules A → B → A with different `changeKey`: two rows
  - two concurrent `attemptDelivery` calls for one row: one request; the loser returns `'skipped'`
  - failures 1 to 5 set `next_attempt_at` to +5, +15, +60, +240, +1120 minutes; failure 6 sets `failed`
  - a retry sends a byte-identical body and the same `id`
  - success clears `failing_since`; the first failure sets it; a later failure keeps the original value
  - a database error inside `enqueueBookingEvent` resolves to `{ queued: 0 }`

- [ ] **Step 3: Run** `npx jest tests/unit/hostWebhooks.test.js`. Expected: FAIL.

- [ ] **Step 4: Implement.** Decisions the tests leave open:
  - Check in this order, cheapest first: flag, webhooks for the host, plan limit, then load the booking with its service and the host's timezone.
  - `event_key` is `<type>:<bookingId>`, plus `:<changeKey>` when given. A 23505 on insert means already queued.
  - Insert with `next_attempt_at` 2 minutes ahead, so the job does not race the first send.
  - Claim a row with a conditional update: `attempts` n → n+1 and `next_attempt_at` = now + 2 min, where `status = 'pending'` and `attempts = n`. Only the caller that gets the row back sends. A crash mid-send is retried after the 2 minutes.
  - `last_error` holds the `postJson` error code only. Never log the URL, secret or payload.

- [ ] **Step 5: Run** the test. Expected: PASS. **Commit** `feat(webhooks): store, sign, send and retry booking events`

---

### Task 4: Fire events from bookings

**Files:**
- Modify: `server/controllers/bookingController.js` (`createBooking` free path, `rescheduleBooking`, `cancelBookingRecord`), `server/services/bookingConfirmation.js`, `server/controllers/adminController.js` (`updateBooking`)
- Test: `server/tests/unit/hostWebhookTriggers.test.js`; extend `bookingConfirmation.test.js` and `rescheduleBooking.test.js`

**Interfaces:**
- Consumes: `enqueueBookingEvent` (Task 3), always through `runInBackground`.

| Place | Call |
|---|---|
| `createBooking`, after the 201, only when `pricing.customerTotal === 0` | `('booking.confirmed', booking.id)` |
| `sendBookingConfirmation`, right after the calendar step so the meeting link is saved | `('booking.confirmed', bookingId)` |
| `rescheduleBooking`, after the response | `('booking.rescheduled', id, { previousStart: booking.scheduled_at, changeKey: updated.updated_at })` |
| `cancelBookingRecord`, after the update, only if `booking.payment_status` is `paid` or `refunded` | `('booking.cancelled', id, { cancelledBy })` |
| admin `updateBooking`, when status moves to `cancelled` from another status, same payment rule | `('booking.cancelled', id, { cancelledBy: 'admin' })` |

- [ ] **Step 1: Write the failing tests:** one per table row with the exact arguments; an unpaid booking cancelled sends nothing; `expireStalePendingBookings` sends nothing; `confirmReschedule` sends nothing; the free-booking event does not depend on the `confirmation_emails` flag; with `enqueueBookingEvent` rejecting, cancel and reschedule still return 200.

- [ ] **Step 2: Run** `npx jest tests/unit/hostWebhookTriggers.test.js`. Expected: FAIL.

- [ ] **Step 3: Add the five calls.** The free-booking call sits outside the `confirmation_emails` block. Change nothing else in these functions.

- [ ] **Step 4: Run** `npm test` in `server`. Expected: PASS. **Commit** `feat(webhooks): send events when bookings change`

---

### Task 5: Retry job, pausing and clean-up

**Files:**
- Modify: `server/services/hostWebhooks.js`, `server/server.js`, `server/config/emailTemplates.js`
- Test: `server/tests/unit/hostWebhooksPause.test.js`

**Interfaces:**
- Produces: `pruneDeliveries(): Promise<number>`; template `HOST_WEBHOOK_PAUSED`.

- [ ] **Step 1: Write the failing tests:** a failure with `failing_since` 3 days and 1 minute ago pauses the webhook, marks its pending rows `failed`, and sends one email and one in-app notice; two concurrent failures still send one email; at 2 days 23 hours it stays active; `pruneDeliveries` deletes a 31-day-old row and keeps a 29-day-old one; `processDue` with the flag off makes no delivery query.

- [ ] **Step 2: Run** them. Expected: FAIL.

- [ ] **Step 3: Implement.** Pause with a conditional `active` → `paused` update; only the caller that gets the row back notifies. In `server.js`, add `host-webhooks` next to the follow-up worker (`scheduleCron` + `runLocked`, every 5 minutes) and `host-webhooks-prune` to `SCHEDULED_JOBS` (daily, `retryOnError: true`). The email says which host name the URL points to, never the full URL, and links to `/dashboard/settings/integrations`.

- [ ] **Step 4: Run** the tests and the existing email template tests. Expected: PASS. **Commit** `feat(webhooks): retry job, auto-pause and 30-day clean-up`

---

### Task 6: Host API

**Files:**
- Create: `server/routes/hostWebhookRoutes.js`, `server/controllers/hostWebhookController.js`
- Modify: `server/server.js` (mount `/api/host-webhooks`)
- Test: `server/tests/integration/hostWebhooks.test.js`

**Interfaces:**
- Consumes: Tasks 2, 3 and 5.
- Produces (all behind `protect, requireHost, requireFeature('host_webhooks')`; host id always from `req.user.id`):

| Route | Body | Reply |
|---|---|---|
| `GET /` | | `{ limit, webhooks: [{ id, url, events, status }], deliveries: [{ id, event, guest_name, status, attempts, created_at }] }`, newest 20 deliveries |
| `POST /` | `{ url, events }` | 201 `{ webhook, secret }` |
| `PATCH /:id` | any of `{ url, events, status: 'active' }` | `{ webhook }`; resuming clears `failing_since` |
| `DELETE /:id` | | 204 |
| `POST /:id/secret` | | `{ secret }` |
| `POST /:id/test` | | `{ ok, status_code, error }` |

- [ ] **Step 1: Write the failing tests:** signed out gives 401; flag off gives 503; a limit of 0 gives 403 with `upgrade_required: true` on POST, PATCH and test, while GET and DELETE still work; a fourth URL at limit 3 gives 403; two concurrent POSTs at 2 of 3 leave 3 rows; another host's id gives 404 on every `/:id` route; a private or `http` URL, an empty `events` or an unknown event gives 400; GET never contains `secret`; test sends `type: 'booking.test'` with sample data, never a real guest; the 11th test in an hour gives 429.

- [ ] **Step 2: Run** `npx jest tests/integration/hostWebhooks.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement.** Count and insert inside `runExclusive('host-webhooks:<hostId>', …)`, as booking quotas do. The test limiter follows `hourly()` in `middleware/communityGate.js`, 10 per host. A test send is not stored and does not touch `failing_since`.

- [ ] **Step 4: Run** the test. Expected: PASS. **Commit** `feat(webhooks): host API`

---

### Task 7: Settings card

**Files:**
- Create: `client/src/pages/settings/WebhooksPanel.jsx`, `client/src/pages/settings/webhooksModel.js`
- Modify: `client/src/pages/settings/IntegrationsPane.jsx`, `client/src/services/api.js`
- Test: `client/src/tests/webhooksPanel.test.jsx`

**Interfaces:**
- Consumes: the Task 6 API.
- Produces: `deliveryLabel({ status, attempts })` returns `'Delivered' | 'Retrying' | 'Sending' | 'Failed'`; `eventLabel(type)` returns `'Booked' | 'Rescheduled' | 'Cancelled'`.

- [ ] **Step 1: Load** the `meeticulous-design` and `emil-design-eng` skills, as `CLAUDE.md` requires for UI work.

- [ ] **Step 2: Write the failing tests:** nothing renders with the flag off; a limit of 0 shows an upgrade link to `/dashboard/upgrade` and no URL field; saving calls the API with the typed URL and ticked events; the secret appears once after creating, with a copy button; a paused webhook shows Resume; a failed test shows a plain reason; `pending` with 0 attempts is "Sending", with 1 or more is "Retrying"; delete asks for confirmation.

- [ ] **Step 3: Run** `npx vitest run src/tests/webhooksPanel.test.jsx --maxWorkers=2`. Expected: FAIL.

- [ ] **Step 4: Build the card** to the sketch in the spec. Fixed copy:
  - Title "Webhooks", subtitle "Send bookings to Make, Pabbly, Zapier or your CRM"
  - "We send your guest's name, email and phone to this address. Only use tools you trust."
  - Secret note: "Copy this now. We will not show it again."
  - Paused: "Paused after 3 days of failed sends. Fix the address, then resume."

- [ ] **Step 5: Run** the test and `npx vite build`. Expected: PASS. Check the pane in the preview at 375px and desktop width, with the API stubbed. **Commit** `feat(webhooks): settings card`

---

### Task 8: Privacy wording, help and docs

**Files:**
- Create: `docs/help/webhooks.md`
- Modify: `client/src/pages/Privacy.jsx` (section 4, "Between hosts and guests"), `server/lib/contactVisibility.js` (header comment only), `docs/feature-map.md`, `docs/current-work.md`

- [ ] **Step 1: Add to the privacy policy**, flagged in the PR for the founder's review: "Hosts on our Pro plan can also connect their own tools (for example a spreadsheet, CRM or automation service), and your booking details, including name, email and phone, are then sent to the tool the host chose. The host is responsible for how that tool is used."

- [ ] **Step 2: Note the exception** in the `contactVisibility.js` header: webhook payloads include the guest phone at booking time, by founder decision of 2026-12-16.

- [ ] **Step 3: Write the help page:** setup in Make and Pabbly, the payload example from the spec, ignoring repeats by `id`, and a Node signature check that compares with `crypto.timingSafeEqual`. Check each tool's current steps and plan needs before writing them, including whether Zapier needs a paid plan to receive webhooks.

- [ ] **Step 4: Final check.** `npm test` in `server`, `npx vitest run --maxWorkers=2` and `npx vite build` in `client`. Expected: PASS. Commit, push, and open the PR against the release branch. List in its description: migration pending, flag OFF, privacy text for review.

---

## Switching it on (founder, after merge)

1. Approve the privacy wording and let it go live.
2. Approve applying the migration to the live DB.
3. After the release ships, turn on `host_webhooks`.
4. Send a test to a real Make or Pabbly URL, then make, move and cancel one free booking and check that three events arrive.
