# Support Phase 1 (P0): design

**Date:** 2026-12-09 · **Source:** `docs/host-support-audit-2026-12-09.md` (P0 rows 2–5) · **Branch:** `feat/support-p0` → PR to `release/2026-12`

## Intent
A host who asks for a person must always hear back, and the team must always notice them. Today, replies reach hosts only if they reopen Help (B1). Widget escalations raise no SLA alarm, and 0 of 10 were ever answered (B2). Agents see host messages only after a refresh (B15). The `/support` link is a dead end (B12).

## Goals
1. When an admin replies on a support thread, the host gets an in-app notification and an email: "<Agent> replied to SUP-XXXX", the first ~200 characters, and an "Open Help" link. At most one per thread per 10 minutes.
2. Resolving a thread notifies the host the same way: "Your request SUP-XXXX was resolved".
3. Open widget escalations (`bot_escalations.status='open'`) go through the same SLA nudge (P1 at 2 business hours, P2 at 1 business day) and the same waiting digest as threads. They are de-duplicated durably.
4. The admin's open thread shows a new host message within 5 s, and the queue refreshes every 30 s, with no manual refresh. The cause of the realtime failure is diagnosed. If realtime joins, the admin poll backs off to 30 s.
5. `/support` sends logged-in hosts to `/dashboard/chat` and everyone else to `/help`.

## Non-goals
WhatsApp delivery (AiSensy is not wired; the event row exists with `whatsapp_enabled=false`), message tones, AI brief, CSAT, and the host-side poll rate. All are later phases.

## Anti-goals
- A notification failure must never block or fail the admin's reply (fire-and-forget).
- Never email the host on bot or system messages.
- Never put more than the preview in the email.

## Constraints
- Stop at the PR; the founder merges.
- Migration `v3.237` is applied by hand only after founder approval, and recorded in `docs/database-schema.md`.
- `seedEmailTemplates.js` must not be run (it overwrites every template); rows are inserted singly with `ON CONFLICT DO NOTHING`.
- Code keeps working before the migration is applied: missing columns or rows degrade to no-op, never throw.

## Approaches (decided)
- **Live admin updates: C.** A poll safety net (open thread every 5 s with an `after` cursor; queue every 30 s) plus a realtime diagnosis in the same phase. Rejected: poll-only (permanent cost) and realtime-only (unknown cause, and failure means refreshing again).
- **Widget SLA dedupe: A.** Add `sla_alerted_level` + `sla_alerted_clock` to `bot_escalations`, mirroring v3.191. Rejected: an in-memory key, which re-alerts after every Render restart.
- **Reply email content:** a preview plus a link (founder choice). Rejected: full text (account details travel by email) and nudge-only (too little to act on).

## Design

**Host notifications: new `server/services/supportNotify.js`**
- `notifyHostOfReply(thread, msg)` and `notifyHostResolved(thread)`.
- They skip when the thread has no `user_id` (guest-phone-only) or the profile has no email.
- Dedupe: an `in_app_notifications` row with `dedupe_key = support-reply:<threadId>:<floor(now/10min)>` (resolve: `support-resolved:<threadId>:<resolvedAt>`). The row is written first, and an existing key means skip. The pattern follows `kycEarningNudge` / `proTasteNudges`.
- In-app via `inAppNotify` (role from `participant_type`, link `/dashboard/chat?thread=<id>`). Email via `NotificationEngine.send` with events `SUPPORT_REPLY` / `SUPPORT_RESOLVED`, so WhatsApp later is a flag flip.
- Called fire-and-forget from `supportAdminController.reply` (not from the assign intro) and `.resolve`.

**Deep link:** `SupportChat` reads `?thread=<id>` once on mount and opens that topic (the existing `switchTo`).

**Widget SLA**
- `supportSlaNudge.run` also loads open `bot_escalations`. The clock is `created_at`. A row counts as answered when it has any non-note reply after its creation; then it is skipped.
- Same LEVELS. It stamps `sla_alerted_*` on `bot_escalations`.
- `sendWaitingDigest` appends open escalations (`CHAT-XXXX · Host/Anon · summary`).
- Pre-migration, the escalation query errors and that half is skipped with a log line. The thread half still runs.

**Admin live updates**
- Server: `GET /api/admin/support/thread/:id?after=<iso>` returns only newer messages, and skips `markRead` when none are new.
- Client `AdminSupportChat`: a 5 s interval on the open thread while the tab is visible (merge by id), and a 30 s interval on `loadQueue` while visible.
- When a realtime `message` event arrives, mark the channel healthy and stretch the thread poll to 30 s.
- Diagnosis: check the channel `subscribe()` status callback and Supabase Realtime settings. Record the cause and the fix (or "config change needed") in the PR.

**`/support` redirect:** `Support.jsx` becomes `<Navigate>` to `/dashboard/chat` for a logged-in host, else `/help`. The `Seo` block is dropped; `/support` should not be indexed.

**Migration `v3.237_support_p0.sql`**
- `bot_escalations` gets the two SLA columns.
- `notification_events` gets rows `SUPPORT_REPLY` / `SUPPORT_RESOLVED` (email on, WhatsApp off).
- `email_templates` gets the two branded templates.
- All `IF NOT EXISTS` / `ON CONFLICT DO NOTHING`.

## Tests
Unit tests:
- `supportNotify`: dedupe, skip rules, never throws.
- SLA nudge with escalations: answered rows skipped, level stamping.
- Digest includes escalations.
- Admin `after` filter.
- Client: `?thread=` deep link; admin poll merges without duplicates.

Then `npm test` (server) and `npm run build` (client).

## Left to the builder
Exact email copy (brand voice, Tithi-branded template like `KYC_EARN_NUDGE`), the poll hook shape, and test file names.
