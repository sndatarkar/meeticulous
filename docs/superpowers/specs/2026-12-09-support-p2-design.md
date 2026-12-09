# Support Phase 3 (audit P2): design

**Date:** 2026-12-09
**Source:** `docs/host-support-audit-2026-12-09.md`: P2 rows 16–20, plus row 5 (M2 lifecycle columns, the part of P1 not yet built) and the B14 / A6 / A7 leftovers.
**Base:** `release/2026-12`, after #559, #560 and #568 merged.

## Intent
P0 and P1 closed the loop: every reply reaches the host, the agent works from one inbox, and nothing is lost. Phase 3 does three things:
- makes the work measurable, so the KPIs in the audit §8 become real numbers;
- gives a second agent the tools to share the load;
- keeps the queue honest without anyone babysitting it.

## Decisions taken with the founder (2026-12-09)
- **Auto-close (M6).**
  - An `assigned` chat where the agent spoke last and the host has been silent for **48 business hours** gets one nudge.
  - After **5 business days** of silence the chat auto-resolves with a system note.
  - Business-day aware.
  - Tagged with reason `auto_closed`.
- **Holidays (M7).** Admin-editable list (DB table + admin UI), no deploy needed.
- **WhatsApp reply notifications (row 21).** Deferred until the AiSensy support-reply campaign is approved.

## Delivery: three PRs, one after another, each subagent-driven
### P2a: measure (data + KPIs)
1. **M2 lifecycle columns** on `support_threads`:
   - `first_human_response_at`, `resolved_at`, `reopened_at`, `reopen_count` (int, default 0), `auto_closed_at`.
   - Written at the existing transition points:
     - first agent reply, excluding the assign intro;
     - resolve;
     - reopen-to-team.
   - On `bot_escalations`: `first_reply_at` and `closed_at`, written by the existing reply and close paths.
   - All writes are best-effort, so a missing column never fails the action.
   - A one-off backfill from message history is in the migration (SQL `UPDATE … FROM`).
2. **KPI panel in `SupportInsights.jsx`.** Add FHRT (median and P90, business minutes), SLA attainment (% of first responses within 120 business minutes), backlog age buckets (<1 bd / 1–3 bd / >3 bd) and reopen rate, beside the existing CSAT, coverage and product-caused cards.
   - Computed in `supportReportService` / `supportInsightsService`, which stays PII-free.
   - FHRT is counted from `sla_waiting_since`, falling back to the first escalation system note, and runs to `first_human_response_at`.
3. **B10 unread badge** = the sum of `user_unread` across all the user's threads. `/api/support/unread` returns `{ count, thread_id }`, where `thread_id` is the newest thread with unread. `useSupportUnread` keeps polling, and its Realtime channel follows `thread_id`.
4. **B14 small defects:**
   - `rateThread` only on `resolved`;
   - `escalateThread` ignores a thread already `waiting` or `assigned` (no second handoff note);
   - remove the dead `existingCount` / `unused` code.
5. **A6.** The weekly insights digest logs `skipped:<reason>` to `job_runs` instead of `ok`.

### P2b: share the load (agent tools)
1. **M3 internal notes on chat threads.**
   - Admin composer gets a "Note" toggle that posts `sender: 'note'`: a new sender value (CHECK updated in the migration).
   - Notes are never broadcast on the thread channel. They are excluded from every host-facing read (`listMessages` gets `{ forHost: true }` filtering) and are never counted as unread or as a human reply.
   - The admin sees them in amber, labelled "Internal note".
2. **M4 transfer / unassign.**
   - Admin thread header gets "Transfer to…", a dropdown of active admins from `admin_users`, and "Unassign" (back to `waiting`, clock restarts).
   - Transfer writes `assigned_admin` and `agent_name`, posts an internal note ("Transferred from X to Y"), and does **not** re-greet.
   - It refreshes the AI brief.
3. **M5 resolved search.**
   - Admin inbox gets a "Resolved" filter and a search box: reference, subject or the customer's name, matched server-side with `ilike` on `subject` / `reference` plus a profile name join.
   - 50 per page, newest first.
4. **M9.** Delete `AdminTickets.jsx` and its route. `/admin/support/tickets` redirects to the inbox.
5. **A7 roster prune.**
   - Remove the 8 placeholder emails.
   - Map the real admin logins: `sndatarkar@gmail.com` and `founder@meeticulous.com` → "Shubham", `nikhareaastha@gmail.com` → "Aastha".
   - This is my call, from `admin_users` on 2026-12-09. The founder can correct the names.

### P2c: keep the queue honest (host-facing + jobs)
1. **M7 holidays.**
   - Table `support_holidays(date date primary key, label text)`.
   - `supportHours` keeps its sync API and checks a cached `Set` of IST dates, loaded at boot and refreshed every 10 min; it is empty until loaded, so the current behaviour is the fallback.
   - `isOpen`, `businessMinutesBetween`, `nextOpen` and `nextOpenLabel` skip holidays.
   - Admin UI: a "Support holidays" card on `AdminBotSupport.jsx` (the existing support settings page) to add or remove dates.
   - Seeded with the 2027 Indian national holidays (Republic Day, Independence Day, Gandhi Jayanti) plus Diwali and Holi 2027. The founder edits the list from there.
2. **M6 auto-nudge / auto-close.** A new job `support-auto-close`, every 60 min, runs only when support is open.
   - **Nudge.** For an `assigned` thread whose last non-system, non-note message is from the agent:
     - after ≥ 2 business days (960 business minutes, `2 * BUSINESS_DAY_MIN`) with no host reply and no nudge yet;
     - posts a bot-voice system message: "Still need help with this? Just reply here and we'll pick it up.";
     - sends the existing reply notification (bell + email);
     - sets `nudged_at`.
   - **Close.** After ≥ 5 business days from the agent's last message with no host reply:
     - resolve with reason `auto_closed`, system note "Closed after 5 business days without a reply — send a message any time to reopen.";
     - sets `auto_closed_at`;
     - the existing resolved notification and CSAT surfacing apply.
   - A host reply at any point clears the clock.
   - Idempotent through `nudged_at` and status.
   - **Hours vs days.** "48 hours" from the founder decision is read as **2 business days** (`BUSINESS_DAY_MIN` = 480, so 960 business minutes). 48 business hours would be 6 business days, which is longer than the close. Builder's call: nudge at 2 business days, close at 5 (2,400 business minutes).
3. **U5 👍/👎 on Tithi answers in Help chat.**
   - Each Tithi reply in `SupportChat` gets 👍/👎 (the reply's `rating` stored on `support_messages.feedback` smallint −1 or 1, new column).
   - 👎 shows an inline "Talk to a person" prompt.
   - The containment KPI (P2a panel) gains "👍 share of rated Tithi answers"; the definition is in the report.
4. **U6.** A resolved topic shown to the host (P1a's 7-day surfacing) gets a "Reopen" button beside the CSAT strip. Sending already reopens it; the button just makes that explicit.

## Non-goals
WhatsApp notifications, saved-reply editing, SLA per category, multi-tier escalation.

## Anti-goals
- An internal note must never reach the host, by any path: broadcast, GET, email or unread.
- Auto-close must never close a thread where the host spoke last, and never during a holiday or weekend gap that doesn't count.
- No KPI may expose PII.

## Constraints
- **Migrations, each applied only on founder approval and logged:**
  - v3.240 (P2a): lifecycle columns + backfill;
  - v3.241 (P2b): `support_messages` sender CHECK + `note`;
  - v3.242 (P2c): `support_holidays`, `support_threads.nudged_at`, `support_messages.feedback`.
- The code degrades without each migration.
- Every PR targets `release/2026-12` and stops at the PR. The founder has authorised me to merge the support train.

## Approaches
- **Holiday storage.**
  - Chosen: DB table + cached Set. Keeps `supportHours` synchronous for the dozens of callers.
  - Rejected: making `supportHours` async, which ripples through every caller.
- **Notes.**
  - Chosen: a new `sender` value on `support_messages`. One timeline, ordering is free.
  - Rejected: a separate notes table, which needs a merge in the UI and a second query.
- **Auto-close.**
  - Chosen: an hourly job in the existing `server.js` job list, like the SLA nudge.
  - Rejected: per-thread timers, which don't survive restarts.

## Left to the builder
Exact copy beyond what's quoted above, the KPI card layout (design-system cards, existing SupportInsights style) and test names.

## Builder's calls (settled after the builder check; the founder can override)
1. **Notes are pure annotations.**
   - `postMessage` with `sender: 'note'` skips the whole thread patch: no `last_message_at`, no `updated_at`, no unread, no broadcast.
   - The admin client appends the returned note locally, and the admin poll picks it up from the admin read.
2. **Host-safe by default.**
   - `listMessages(threadId)` excludes notes.
   - Only admin reads opt in with `listMessages(threadId, { includeNotes: true })`: admin `getThread`, and the admin reply/note response.
   - The AI brief opts in too, because it is agent-facing only. Tithi's history (`recentThreadHistory`) does not, so a note can never shape a bot reply to the host.
   - Auto-close's "last message" query filters `sender in ('user','admin','bot')`.
3. **Sender CHECK.** The live constraint is `support_messages_sender_check` = `user|bot|admin|system`, verified 2026-12-09. v3.241 drops and re-creates it with `note` added.
4. **Business days.** The nudge is at `businessMinutesBetween(agentLastAt, now) ≥ 960`, the close at `≥ 2400`. `businessMinutesBetween` itself skips holidays from the cached Set (P2c), unit-tested against a seeded Set. A holiday on a weekend changes nothing.
5. **Cold start.** `supportHours` exposes `holidaysLoaded()`. The auto-close job returns `skipped: 'holidays_not_loaded'` until the first load succeeds. Every other caller keeps the empty-Set fallback.
6. **Job gating.** The job uses `when: isOpen()` (a holiday then counts as closed), with `min: 60`. A host reply clears `nudged_at` to null in `postHostMessage`. A threshold crossed on a holiday acts at the next open run, which is intended.
7. **Auto-close tagging.**
   - `reason_code = 'auto_closed'`, added to `config/supportReasons.js` and excluded from the product-caused and coverage maths.
   - `auto_closed_at` is set too.
   - The resolved notification and CSAT surfacing **do** fire, because the host should learn it closed and can reopen with one message.
8. **FHRT.**
   - `first_human_response_at` is written once: the first admin message that isn't the intro, and never overwritten.
   - FHRT = that minus `sla_waiting_since` as it stood at first handoff. Because reopen resets `sla_waiting_since`, P2a adds `first_waiting_at` (set once at first escalate) and FHRT uses it.
   - Backfill: from message history. Threads never escalated get none.
9. **`bot_escalations`.** `first_reply_at` is set once in `botAdminController.replyEscalation` on successful delivery; `closed_at` in `botAdminController.updateEscalation` when the status becomes closed or resolved.
10. **Unread.** The badge count is the sum. `useSupportUnread` keeps its poll as the source of truth; the Realtime channel follows the newest unread thread as a speed-up only. One channel is enough.
11. **Roster.**
    - Before removal, grep for every other reader of PERSONAS keys; `TITLES` and `introMessage` are both keyed by name, not email.
    - Placeholders are removed only from PERSONAS. The About page has its own data.
12. **👍/👎.** `POST /api/support/thread/:id/messages/:msgId/feedback { value: 1|-1 }` behind `protect` + the `owns()` check, so guests by phone are included. It only accepts a Tithi (`sender='bot'`) message in that thread and is separate from `rateThread`. The KPI reads `support_messages.feedback` and hides the card when the column is missing.
13. **Migration gating.**
    - KPI cards whose column is missing render "—" with "needs v3.240".
    - The auto-close job checks for `nudged_at` once per boot (a select with limit 0). If it is missing, the job returns `skipped: 'schema'`, so there is no re-nudge loop.
