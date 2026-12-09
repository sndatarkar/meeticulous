# Support Phase 2b (P1b, admin side): design

**Date:** 2026-12-09
**Source:** `docs/host-support-audit-2026-12-09.md`, rows 12, 13, 14b, 15 (B11, M8, M11, A3/U4)
**Branch:** `feat/support-p1b`, stacked on `feat/support-p1a` (PR #560)

## Intent
- After P1a the host's chat is honest and complete.
- P1b makes the agent's side fast and safe:
  - one inbox and one reply box for every logged-in person;
  - a brief that saves reading 15 messages;
  - no accidental canned sends;
  - no public screenshots of bank or KYC details.

## Decisions taken with the founder
- **Widget handoffs from ALL logged-in users route into Help chat** (hosts → `/dashboard/chat`, guests → `/user/chat`).
  - Only anonymous visitors stay as widget escalations (email / WhatsApp).
  - 8 of the 10 escalations so far were logged-in hosts.

## Goals
1. **Widget handoff → Help chat topic (A3/U4).**
   - A logged-in user's widget escalation creates a `support_threads` topic and does NOT create a `bot_escalations` row:
     - `participant_type` comes from `is_host`;
     - `subject` = the question (80 chars);
     - the widget transcript (last 12 turns) is copied in as `user` / `bot` messages;
     - a system note: "Handed over from the website chat";
     - then `escalate(thread, summary)`, with the summary from the existing budget-gated Haiku summariser, falling back to the question.
   - The SLA nudge, waiting digest, reply/resolve notifications and CSAT from P0/P1a all apply unchanged.
   - The widget's done state for these users says "Support request sent. The team will reply in your Help chat", with an **Open Help chat** link (`chat_url`), its `SUP-` reference and **no rating step** (rating now comes after resolve; audit A4).
   - If anything in the routing fails, fall back to today's `recordAndNotify` so a handoff is never lost.
   - Anonymous visitors are unchanged.
2. **AI brief on "Assign to me" (M11).**
   - On assign, and when a topic is reopened to the team, the server writes a 4-line brief to `support_threads.ai_brief` (+ `ai_brief_at`) in the background. Lines: *Issue* · *Tithi already said/tried* · *Account* · *They want*.
   - Source: the thread's messages (last 40, PII-redacted), the intake summary, and a few non-PII context facts (kind, plan, KYC/verified, onboarding, booking count / latest booking status).
   - Model: the budget-gated Haiku (`anthropicClient` + `botBudget`, same as the escalation summariser), max 220 tokens. No budget, no key or an error → no brief, and the UI keeps today's "Tithi:" intake line.
   - The admin pane pins the brief above the transcript, picked up by the existing 5 s thread poll or a status broadcast.
3. **Quick replies insert, never send (M8).** A chip puts its text into the composer (appended after any draft, with a space) and focuses it. The agent sends.
4. **Private attachments (B11).**
   - New uploads go to a private `support` bucket, under key `<threadId>/<ts>_<rand>.<ext>`.
   - The message stores `support://<key>`.
   - Every path that returns or broadcasts messages (`listMessages`, `postMessage` return and broadcast) swaps it for a signed URL valid 1 h, using one batched `createSignedUrls` call per list.
   - `sendMessage` accepts an `attachment_url` only if it is `support://<thisThreadId>/…`. Any other value is dropped, which closes today's "any URL as an image" hole.
   - Both clients refresh `attachment_url` on poll for messages they already have, so a long-open tab never keeps a dead link.
   - Legacy `https://` attachments still render.

## Non-goals
Editable saved replies, internal notes, transfer, WhatsApp delivery, lifecycle timestamps (all P2).

## Anti-goals
- A widget handoff must never be lost. Fallback to the old path on any failure.
- The brief must never block assign, and never invent account facts. The prompt says to use only what's given, and to write "unknown" otherwise.
- No new public object containing a support upload.

## Constraints
- **Migration `v3.239_support_p1b.sql`** (founder applies):
  - `support_threads.ai_brief text`, `ai_brief_at timestamptz`;
  - the private `support` storage bucket (2 MB limit, JPG/PNG/WEBP), created by inserting into `storage.buckets` with `ON CONFLICT DO NOTHING`.
- **Degrade before it is applied:**
  - The brief write fails quietly, so there is no brief.
  - Uploads fail with "Upload failed", because there is no bucket. This is accepted: there is deliberately no fallback to the public bucket.
- **The one existing public support attachment** (1 message) is moved into the private bucket and rewritten to `support://…` when the migration is applied. This is a data step, done with the founder's approval.
- Stop at the PR. Base is `feat/support-p1a` until it merges.

## Approaches
- **Routing.**
  - Chosen: create the thread at handoff in `botController`, reusing `supportChatService`.
  - Rejected: keep `bot_escalations` and mirror replies into a thread. That leaves two stores and two reply paths, which is exactly what A3 says to remove.
- **Brief storage.**
  - Chosen: new columns.
  - Rejected: overwriting `ai_summary`, which would lose the host's intake text (it lives only there).
  - Rejected: an admin-only message, since threads have no internal notes yet.
- **Attachment signing.**
  - Chosen: sign in the service layer (one place, covers broadcasts).
  - Rejected: sign in each controller (four call sites, and broadcasts would leak the key form).

## Left to the builder
Exact brief prompt wording, the brief card styling (design-system card, small "AI brief" label), and test names.

## Builder's calls (settled after the builder check — founder can override)
1. **Ack shape.** Routed response: `{ reference: 'SUP-…', escalationId: null, channel: 'chat', contact: null, chatUrl }` (ask + askStream `done`). The widget branches on `channel === 'chat'`: "Support request sent — the team will reply in your Help chat" + **Open Help chat** link, no rating step, no "we'll contact you on…".
2. **Existing topic.** If the user already has a topic in `waiting` or `assigned`, the widget question is posted there as a host message (no transcript copy, no second escalate; an `assigned` topic's agent sees it as unread) and that topic is returned. Otherwise a new topic. This is the dedupe for repeated escalate signals.
3. **Transcript copy.** New `supportChatService.importMessages(threadId, rows)`: one bulk insert, keeps `bot_messages.created_at` order, maps `user→user` / `assistant→bot` (`sender_name` 'Tithi' for bot, the user's name for user), no unread bump, no broadcast. Copied as stored (the user's own words to us, same as Help chat). The brief redacts before the model.
4. **Identity.** Routing needs `logged_in` + `user_id` + a boolean `is_host` from `resolveIdentity`; if the profile lookup failed (no `is_host`), use the old path. `createThread({ userId, guestPhone: null })` — `owns()` matches on `user_id`.
5. **Failure.** Order: find/create topic → import → system note → `escalate(thread, question)` (fast: intake = the question). Fallback to `recordAndNotify` if creating the topic OR escalate throws (a duplicate record beats a lost handoff). The Haiku summary runs in the background afterwards and replaces `ai_summary`.
6. **Downstream.** Thread-side reports, SLA nudge, digest and notifications already cover routed handoffs; `bot_escalations` numbers simply shrink to anonymous visitors. No report change.
7. **Brief trigger.** Fire-and-forget after the response, on every assign and every reopen-to-team (budget-gated, cheap). Written via an update + a `status` broadcast carrying `{ ai_brief, ai_brief_at }`; the admin pane merges it (status handler already does), and the 5 s poll picks it up anyway. Thread GET only (`select *`), not the queue. No pending spinner: the intake "Tithi:" line shows until the brief lands, then the brief card replaces it.
8. **Context facts for the brief.** Reuse `getSupportContext`, pass only: kind, plan, verified/KYC flag, onboarding done, number of recent bookings and the latest booking's status, plus host payout/KYC status fields when present. Never name, email, phone, amounts.
9. **Signing contract.** Upload returns `{ url: <signed preview>, path: 'support://<threadId>/<key>' }`; the client sends `attachment_url: path`. `postHostMessage` (used by both `sendMessage` and `startTopic`) keeps it only if it starts with `support://<thread.id>/`. Signing lives in `listMessages` and `postMessage` (return + broadcast), which covers admin getThread/reply and startTopic. Emails, previews and the queue carry bodies only. `sniffImage` enforces type; the bucket's 2 MB limit (and the client check) enforce size.
10. **Poll refresh.** Both clients: on poll, a message already held by id gets its `attachment_url` replaced when the fresh one differs (other fields untouched).
11. **Data step.** `server/scripts/moveSupportAttachments.js` (require.main-guarded, dry-run by default, `--apply` to act): copies each public `images/support/…` object into the private bucket, rewrites the row to `support://…`, deletes the public object. Run once by Claude after the founder approves, alongside v3.239.
12. **Quick replies.** Click → `body = draft ? draft.trimEnd() + ' ' + text : text`, focus the composer, caret at end; disabled while a send is in flight.
