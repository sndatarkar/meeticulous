# Host Support Audit: host → admin support experience

**Date:** 2026-12-09 · **Scope:** Host Dashboard support (Help hub chat, Tithi, the human handoff, the admin Support Inbox, alerts, reporting) · **Code base:** `origin/main` @ `d6694469` · **Live data:** read-only SELECTs on prod DB `spquowzrefozmrzoszkf`, aggregates only, no message bodies read.

---

## 0. Summary

**The verdict in one line:** the support *software* is well built, but the *loop* is open. A host who asks for a person has no reliable way to hear back, and the team has no reliable way to notice them.

| Headline (live DB, 2026-12-09) | Value |
|---|---|
| Tithi widget escalations ever answered by a person | **0 of 10** (8 from logged-in hosts). All still `open`; oldest 28 days, median 11 days |
| Dashboard chat threads (lifetime) | 16 across 6 accounts; 3 ever reached a human |
| Empty threads (only the auto-greeting, no host message) | **5 of 16 (31%)**, created just by opening Help |
| Threads with a `subject` | **0 of 16**, so inbox priority + team routing never fire on chat threads |
| CSAT responses on chat threads | **0**. The rating prompt is hidden by design (bug B4) |
| Only resolved chat thread | Last 2 host messages (3 Nov, 14 Nov) were never answered; closed 9 Dec with no reply |
| SLA monitor | Has existed since v3.191, but only works from 2026-12-09 (the migration was applied today) |

**Top 5 fixes, in order:**
1. **Tell the host when a person replies.** Email + in-app now, WhatsApp later (B1). Today a reply sits unseen unless the host happens to reopen Help.
2. **Put widget escalations on the same SLA alarm as chat threads** (B2), then clear the 10 that are open now.
3. **Fix the CSAT and topic plumbing:** set `subject` at intake (B3), show CSAT on resolved threads (B4), stop creating empty threads (B5).
4. **Drop the 1.5-second poll** to ≥10 s with back-off (B6). Each open Help tab makes 40 requests/min against a 100/min per-IP limit, on a Render plan that was already suspended once for bandwidth.
5. **One SLA definition everywhere, plus `first_response_at`/`resolved_at`/`reopen_count` columns**, so KPIs stop being guessed from message scans (A3, K-section).

Volume is tiny (≈4 real-host conversations plus 8 host widget escalations). That makes this the cheapest moment to close the loop, before paid-host volume arrives once KYC unblocks.

---

## 1. Scope, method, limits

**Traced end to end:**
- **Host UI:** `client/src/pages/help/HelpHub.jsx`, `components/chat/SupportChat.jsx`, `hooks/useSupportUnread.js`, `components/common/BotWidget.jsx` (the `/help` widget), `pages/Support.jsx`.
- **API:** `server/routes/supportRoutes.js`, `controllers/supportController.js`, `controllers/supportAdminController.js`, `/api/admin/bot/escalations*` (adminRoutes.js:199-202).
- **Engine:** `services/supportChatService.js`, `supportContextService.js`, `supportActions.js`, `bot/escalationService.js`, `botService.js` (handoff paths).
- **Ops:** `supportSlaNudge.js`, `sendWaitingDigest`, `supportInsightsService.js`, `supportInsightsDigest.js`, `supportReportService.js`, crons at `server.js:630-634`, `utils/supportHours.js`.
- **Admin UI:** `pages/admin/AdminSupportChat.jsx`, `bolt/EscalationDetail.jsx`, `AdminEscalationRinger.jsx`, `AdminTickets.jsx`, `SupportInsights.jsx`, `utils/supportSla.js`, `supportTeams.js`.
- **Schema:** migrations v3.89, v3.90, v3.115–117, v3.134, v3.191.

**Live data:** `support_threads`, `support_messages` (sender + timestamps only), `bot_escalations`, `bot_escalation_replies`, `job_runs`, `feature_flags`.

**Not done:**
- No click-through as a real host. Host login is Google/LinkedIn OAuth, which I can't complete.
- No Render env inspection (e.g. whether `SUPPORT_DIGEST_ENABLED` is set; `job_runs` shows the digest job ran `ok`, which it also reports when it skips).
- No inbound-email audit of team@ (it lives outside the system).

**Data caveat:** at least 5 threads belong to internal/test accounts. Most activity is from the last 48 hours. The numbers show *system behaviour*, not statistically meaningful rates.

---

## 2. How support works today (system map)

A host has **three separate doors**, and each one ends somewhere different:

| Door | Where | Store | How the host hears back | Admin surface |
|---|---|---|---|---|
| **A. Help chat** (primary) | `/dashboard/chat` → HelpHub → SupportChat | `support_threads` / `support_messages` | In-app only, if they reopen Help | Support Inbox `/admin/support/chat` |
| **B. Tithi widget** | `/help` public pages (BotWidget, App.jsx:1205) | `bot_escalations` | Email or a manual wa.me message from an admin | Same inbox (rows marked "Tithi widget") + `/admin/support/bolt/escalations` |
| **C. Email / feedback** | team@meeticulous.com; Help → "Send feedback" | Mailbox / `feedback` | Email / in-app feedback replies | Mailbox / feedback admin |

**Door A lifecycle:** `bot` (Tithi answers) → host taps *Talk to a human* → intake (≥15 chars) → `waiting` (ring + email in hours; morning digest off-hours) → admin *Assign to me* (auto-intro posted) → `assigned` → admin *Resolve* (reason code required) → `resolved`. A host message on a resolved thread sends it back to `bot`.

---

## 3. Wins (keep these)

| # | Win | Evidence |
|---|---|---|
| W1 | **Tithi is the first line around the clock and grounded in the host's own data.** Answers use the verified identity (plan, KYC, payouts, bookings) and thread history, with a confirmation gate before any action. | supportController.js:43-91; `bot_tool_loop` ON |
| W2 | **Sensitive topics skip the bot.** Refunds, disputes, "hacked", account deletion hand off straight away. | botService.js:56 `SENSITIVE_RE`, :979-1017 |
| W3 | **Structured intake before handoff.** The host must describe the problem (≥15 chars), with a prompt to include booking IDs. The team opens with context. | SupportChat.jsx:283-297 |
| W4 | **Honest hours messaging.** Off-hours handoff says "offline, ticket logged, we'll reply here". | supportController.js:229-234 |
| W5 | **Agent context rail.** Profile, plan, KYC, payout link, recent bookings, previous tickets, Host360 link. | AdminSupportChat.jsx:91-182 |
| W6 | **Claim-before-reply** with a warm one-time intro, so two agents can't answer at once. | supportAdminController.js:77-105 |
| W7 | **Reason code required at close**, with a product-vs-expected taxonomy that powers a "support → product" digest. | supportReasons.js; supportInsightsDigest.js |
| W8 | **Off-hours waiting digest + business-hours SLA nudge** with durable de-duplication. | supportChatService.js:236-255; supportSlaNudge.js |
| W9 | **Unified inbox** across chat threads and widget escalations, sorted by wait time. | AdminSupportChat.jsx:241-258, supportSla.js:42-53 |
| W10 | **Security basics are right.** RLS on with no policies (service role only), ownership checks on every host route, image MIME sniffing, a 2 MB cap, a PII-free agent report. | v3.115; supportController.js:107-112, 209; supportReportService COLS |
| W11 | **Good test coverage.** About 20 support unit suites (reopen, SLA, hours, rating, multi-thread…). | server/tests/unit/support*.test.js |

---

## 4. Bugs

Severity: **Critical** = a host's issue can be lost; **High** = wrong behaviour or a wrong KPI that matters; **Medium** = a degraded experience; **Low** = polish.

### B1 · Critical: no notification to the host when a person replies or resolves
- **Evidence:**
  - `postMessage` only broadcasts to the open tab and bumps `user_unread` (supportChatService.js:167-190).
  - Nothing in `server/` sends email, WhatsApp or push for `support_messages` (searched every reference).
  - The off-hours copy promises "we'll reply here" (supportController.js:233).
  - The help doc promises "We'll follow up by WhatsApp or email" (docs/help/contact-support.md).
- **Impact:** a host who escalates and closes the tab learns of the reply only if they come back to Help. Off-hours tickets (Fri 6 pm → Mon 10 am) are the worst case. This is the main driver of "no response" churn for paying hosts.
- **Fix:**
  - On every `sender='admin'` message and on resolve, send a transactional email (Resend `notify.*`): "Shubham replied to SUP-XXXX", with a short preview and a deep link to `/dashboard/chat?thread=<id>`.
  - Debounce to one email per thread per 10 minutes.
  - Add an `in_app_notifications` row (the table already exists for weekly recap).
  - Add WhatsApp once the AiSensy provider is wired (it is not, per `notification_providers`).
- **Priority:** P0. **Success:** 100% of admin replies trigger a notification within 1 minute (job log); host reply-after-admin rate goes up; zero "did anyone see my message" follow-ups.

### B2 · Critical: widget escalations have no SLA alarm, and none has ever been answered
- **Evidence:**
  - Live: `bot_escalations` has 10 rows, all `status='open'`, 0 non-note replies, oldest 28 days. 8 are logged-in hosts, 3 of those with a verified contact.
  - `supportSlaNudge.run` reads only `support_threads` (supportSlaNudge.js:39-42).
  - `sendWaitingDigest` reads only threads (supportChatService.js:237).
  - The only alert is one email at creation (escalationService.js:166-190).
- **Impact:** the widget tells the host "Support Request Sent", then nothing happens. 8 hosts have a silent failure on record.
- **Fix:**
  - Extend `supportSlaNudge` and `sendWaitingDigest` to include `bot_escalations` where `status='open'`. Use `created_at` as the clock; add `sla_alerted_*` columns.
  - Today: triage the 10 open escalations manually.
  - Medium term: B8, so a logged-in host's widget escalation becomes a dashboard thread.
- **Priority:** P0. **Success:** open widget escalations older than 1 business day = 0; median first reply ≤ 4 business hours.

### B3 · High: `subject` is never set, so priority, team routing and topic names are dead on chat threads
- **Evidence:**
  - `createThread` accepts `subject`, but no caller passes it (supportChatService.js:53-86; supportController.js:119, 151). Live: 0 of 16 threads have one.
  - The inbox computes `priorityOf(t.subject)` and `teamForText(t.subject)` (AdminSupportChat.jsx:46, 353), so every chat thread is "normal" priority and team "support". The CXO filter never shows a chat thread.
  - The host's topic switcher shows only `SUP-8F92AB` codes (SupportChat.jsx:348).
- **Fix:**
  - Set `subject` to the first host message, trimmed to 80 chars, in `sendMessage` when it is null.
  - Pass `ai_summary || subject || last_message` into `priorityOf`/`teamForText`.
- **Priority:** P1 (small change). **Success:** 100% of new threads have a subject; CXO filter shows money/bug threads.

### B4 · High: the CSAT prompt is almost never seen
- **Evidence:**
  - CSAT shows only when the *loaded* thread is `resolved` (SupportChat.jsx:309).
  - Opening Help loads `getOrCreateOpenThread`, which skips resolved threads (supportChatService.js:79) and creates a fresh one. So after resolution the host lands in a new empty chat. They see CSAT only if they had the panel open live or dig the old topic out of "Chats".
  - Live: 0 ratings on threads.
- **Fix:**
  - On resolve, include the 1–5 rating in the B1 notification (one-click links to `/api/support/thread/:id/rating?r=N`, signed).
  - In-app: if the newest thread was resolved within 7 days and is unrated, show the CSAT strip above the new chat.
- **Priority:** P1. **Success:** CSAT response rate ≥ 30% of resolved threads.

### B5 · High: opening Help creates junk threads, which pollutes every KPI
- **Evidence:**
  - Desktop HelpHub mounts SupportChat on page load (HelpHub.jsx:160). Its first call `GET /api/support/thread` creates a thread and posts a greeting if none is open (supportController.js:115-135).
  - Live: 5 of 16 threads (31%) contain only the greeting. The agent report counts these as `bot_only` "conversations".
- **Fix:** make `GET /thread` read-only and return `{thread:null}` when none is open; the client shows the greeting locally. Create the thread on the first `sendMessage`.
- **Priority:** P1. **Success:** threads with 0 user messages = 0.

### B6 · High: the 1.5-second poll burns API budget and bandwidth
- **Evidence:**
  - SupportChat polls `GET /thread/:id/messages` every 1.5 s while the tab is visible (SupportChat.jsx:214-220). The comment says realtime usually fails ("anon channel join fails silently").
  - Each poll returns the *full* message list and runs a `markRead` UPDATE (supportController.js:164-171).
  - That is 40 requests/min per open tab, against `apiLimiter` = 100/min per IP, DB-backed (security.js:97-100). Two Help tabs plus normal dashboard use can hit 429s.
  - Render free has a 5 GB bandwidth cap and the API was already suspended once (25 Nov).
- **Fix:**
  - Poll every 10 s, and every 3 s only while `botTyping` or the status is `waiting`.
  - Send `?after=<last created_at>` so the server returns only new rows.
  - Don't `markRead` on poll unless new non-user rows arrived.
  - Separately, find out why realtime join fails (anon key / channel config). That is the real fix.
- **Priority:** P1. **Success:** support API calls per active host-minute ≤ 6; no 429s on `/api/support`.

### B7 · High: a host can get stuck with no way to reach a person
- **Evidence:**
  - "Talk to a human" appears only after Tithi has replied at least once (`canEscalate = isBotPhase && botHasReplied`, SupportChat.jsx:313-315).
  - If `botAutoReply` fails or returns empty, it logs and posts nothing (supportController.js:84, 88-90). The UI then shows "Tithi is typing…" forever (`botTyping`, SupportChat.jsx:237) and never offers a person on a first message.
- **Fix:**
  - Server: on any `botAutoReply` failure, post a system message ("I couldn't answer that just now") and escalate.
  - Client: show "Talk to a human" if no bot reply arrives within 20 s; always allow it after the first host message.
- **Priority:** P1. **Success:** typing indicator never lasts more than 30 s (client metric); escalations with reason `bot_error` are logged.

### B8 · High: a host message on an assigned thread can sit unanswered, and was never alarmed before today
- **Evidence:**
  - Live, SUP-ED10BD (internal account): admin replied 3 Nov 03:33; host replied 3 Nov 13:36 and 14 Nov 12:24; no admin reply; resolved 9 Dec 07:30 without one. The host opened a *new* topic 8 seconds after their unanswered message (SUP-6567BE).
  - No ring or email fires when a customer replies on an `assigned` thread; only the SLA nudge, which ran only from v3.191 (applied 2026-12-09; see CLAUDE.md).
- **Fix:**
  - When a `user` message lands on an `assigned` thread, email the assigned agent after 30 minutes unanswered in hours.
  - Inbox: auto-refresh the queue (A1).
  - Block *Resolve* when the last non-system message is from the host, unless the agent ticks "No reply needed".
- **Priority:** P1. **Success:** resolved threads whose last message is from the host = 0.

### B9 · Medium: a resolved thread reopens to the bot, not to the agent who owned it
- **Evidence:** a host message on `resolved` sets status `bot` (supportController.js:181-184). Tithi answers a follow-up to a human conversation. `assigned_admin` stays set, so the thread shows in that agent's "My inbox" with status `bot`, and nobody is alerted.
- **Fix:** if the thread had a human (`hasAdminMessage`), reopen to `waiting`, keep `assigned_admin`, and alert the agent. Add `reopen_count += 1` and `reopened_at`.
- **Priority:** P1. **Success:** reopen rate measurable; reopened threads answered by a person.

### B10 · Medium: the unread badge counts only the newest open thread
- **Evidence:** `/api/support/unread` reads `getOpenThread`, which is the single most recently *created* non-resolved thread (supportController.js:246-251; supportChatService.js:107-117). A reply on an older open topic shows no badge. `useSupportUnread` also subscribes to only that one channel.
- **Fix:** `SELECT sum(user_unread) FROM support_threads WHERE user_id=$1`.
- **Priority:** P2. **Success:** the badge matches the sum across topics (unit test).

### B11 · Medium: support screenshots are public URLs
- **Evidence:** attachments upload to the public `images` bucket and return `getPublicUrl` (supportController.js:212-216). Hosts send payout, bank and KYC screenshots here. A private `kyc` bucket already exists.
- **Fix:** a private `support` bucket plus signed URLs (1 h) minted on `GET messages`.
- **Priority:** P1 (privacy). **Success:** no `support/` objects in a public bucket.

### B12 · Medium: `/support` is a "Coming soon" page that real links point at
- **Evidence:** `pages/Support.jsx` renders "Coming soon". The community composer says "Problem with a booking? Support can help →" and links to `/support` (ComposerForm.jsx:301). The AiSensy support deep-link also lands there.
- **Fix:** redirect `/support` to `/help` (public), or to `/dashboard/chat` when logged in as a host.
- **Priority:** P1 (one line). **Success:** 0 dead-end support links.

### B13 · Low: three SLA clocks that disagree
- **Evidence:**
  - Inbox: wall-clock, warn at 60 min, breach at 240 min, measured from `last_message_at`, which includes bot and admin messages (supportSla.js:8-9; AdminSupportChat.jsx:46).
  - Server nudge: business hours, P1 at 120, P2 at 1 business day, from handoff or the host's last message (supportSlaNudge.js:18-36).
  - Agent report: wall-clock, and counts the auto-intro as the "first response" (supportReportService.js:113, 238).
- **Fix:** one shared `slaClock(thread)` on the server, returned in the queue payload. Exclude the intro from FRT.
- **Priority:** P1 (bundled with K-columns).

### B15 · High: chat updates are one-way, so agents see host messages only after a refresh
- **Evidence:** the admin's replies reach the host instantly, because the host panel polls every 1.5 s (SupportChat.jsx:214-220). The admin's open thread relies only on the Supabase realtime broadcast (AdminSupportChat.jsx:291-308), which the code itself notes usually fails to join with the anon key (SupportChat.jsx:211-213). The queue reloads only on a filter change or the agent's own action (241-258); the only interval is a 60 s clock tick (235).
- **Fix:** fix the realtime join first, since both sides need it. Until then, poll the open thread every 5 s with an after-cursor (only new rows) and the queue every 30 s. Show a "new message" pill when the agent has scrolled up.
- **Priority:** P0. **Success:** a host message is visible to the agent within 5 s, with no refresh.

### B14 · Low: smaller defects
- `rateThread` accepts a rating at any status and overwrites it (supportController.js:254-262). Guard it with `status='resolved'`.
- `escalateThread` has no status guard, so a double submit posts two handoff notes (supportController.js:224-238).
- Dead code: `existingCount` / `unused` (supportController.js:118, 133).
- Support hours count public holidays as open (supportHours.js:33). Add a holiday list env.
- Insights window filters on `updated_at`, which any later write bumps (supportInsightsService.js:22). Use `resolved_at` once it exists.

---

## 5. UX improvements (host side)

| # | Issue | Evidence | Proposal | Pri |
|---|---|---|---|---|
| U1 | **Who am I talking to?** The bot signs as "Tithi". A human admin persona is also "Tithi" (`tithi@meeticulous.com` → 'Tithi', supportAgents.js:22). HelpHub says Tithi is never described as AI (HelpHub.jsx:10), yet the chat header says "Tithi assistant · replies instantly" (SupportChat.jsx:326) and offers "Talk to a human". | as cited | **Founder decision needed.** Make one rule and apply it to all strings. Minimum: never let a human persona share the bot's name, so "Talk to a human" can't land on "Tithi". | P1 |
| U2 | No expected-reply time shown after handoff | Banner: "You're in the queue" (SupportChat.jsx:44) | "Usually replies within 2 business hours · Mon–Fri 10–6 IST". Off-hours: "Back Monday 10am". Same numbers as the SLA. | P1 |
| U3 | No category at intake | Intake is free text only (SupportChat.jsx:414-438) | 5 chips above the textarea (Payout · KYC · Bookings · Plan/billing · Something's broken). Stamp as `category`, which drives priority + team (fixes the B3 routing root cause). | P1 |
| U4 | The host can't see what happened to widget requests | Door B replies go to email/WA only | For logged-in hosts, create the handoff as a `support_threads` row so history lives in one place (A4). | P2 |
| U5 | No "this solved it / still stuck" on Tithi answers in dashboard chat | Only the human handoff exists | 👍/👎 under each bot reply. 👎 offers a human. This gives a real containment metric. | P2 |
| U6 | The resolved banner says "Send a message to reopen" but the composer opens a *new* topic on revisit (B4/B5) | SupportChat.jsx:46 | Fixed by B4/B5; show the last resolved topic with a "Reopen" button. | P2 |
| U7 | Typing indicator with no timeout | SupportChat.jsx:237 | Covered by B7. | — |

---

## 6. Missing capabilities

| # | Capability | Why it matters at our stage | Cost | Pri |
|---|---|---|---|---|
| M1 | **Outbound reply notification** (email now, WA later) | B1, the core of the loop | S | P0 |
| M10 | **Message tones and attention signals at both ends.** Host: a soft chime plus a "(1)" in the tab title when a reply arrives and the chat is hidden or unfocused. Admin: a short ping, distinct from the escalation ring, for a new host message on threads assigned to them, plus a title flash and an optional browser notification. Mute toggle; never for your own messages. | The only sound today is the escalation ring (AdminEscalationRinger.jsx:12, 77). Replies on assigned threads make no sound and change no title on either side. Needs B15 so the event arrives; admin pings ride a `support:admin` "message" broadcast carrying `assigned_admin`. | S | P1 |
| M11 | **AI brief on "Assign to me".** A 4-line brief from the full transcript and context rail: the issue, what Tithi already said or tried, relevant account state, and what the host wants. Pinned above the transcript; refreshed on reassign and reopen. | The "Tithi:" banner is not a summary: it is the host's intake text, or their last question verbatim on auto-handoff (supportController.js:87, 235; AdminSupportChat.jsx:382-386). SUP-93BAAB had 15 host and Tithi messages before the first agent reply. Reuse the budget-gated Haiku summariser (escalationService.js:43-73). | S | P1 |
| M2 | **Lifecycle timestamps:** `first_human_response_at`, `resolved_at`, `reopened_at`, `reopen_count`, `category`, `priority` on `support_threads`; `closed_at`, `first_reply_at` on `bot_escalations` | Every KPI is guessed from message scans today (supportReportService.js:100-127). Needs a migration on both DBs and an entry in the schema log. | S | P1 |
| M3 | **Internal notes on chat threads** | Escalations have notes (`channel='note'`); chat threads don't. Agents hand over in their heads. | S | P2 |
| M4 | **Transfer / unassign** | Only "Assign to me" exists; a second agent can't hand off. Matters once there is more than one agent. | S | P2 |
| M5 | **Resolved-thread search/history in the admin** | `listQueue` never returns resolved threads (supportChatService.js:273-275). The only view is the context rail per customer. | S | P2 |
| M6 | **Auto-close + "still need help?"** | An `assigned` thread whose last message is from the agent gets a nudge to the host after 48 h and auto-resolves after 5 days, which keeps the queue honest. | M | P2 |
| M7 | **Holiday calendar for support hours** | B14 | XS | P2 |
| M8 | **Saved replies, editable, with insert-not-send** | Quick replies are hard-coded and **send on click** (AdminSupportChat.jsx:71-85, 413). A misclick sends "I'm glad we could get this sorted out" mid-issue. | S | P1 (switch to insert) |
| M9 | **Delete `AdminTickets` placeholder** | `/admin/support/tickets` is an empty "coming soon" state (AdminTickets.jsx) that duplicates the Inbox | XS | P2 |

Deliberately **not** recommended now: a full helpdesk (Zendesk/Freshdesk), multi-level escalation tiers, or AI auto-drafting of agent replies. With fewer than 20 conversations a month, the in-house inbox is the right tool once the loop is closed.

---

## 7. Admin efficiency

| # | Finding | Evidence | Fix | Pri |
|---|---|---|---|---|
| A1 | **The inbox doesn't refresh itself** (detailed in B15). The queue reloads only on filter change or own actions. An open thread relies on realtime with no poll fallback, the same mechanism the host side says usually fails. | AdminSupportChat.jsx:241-258, 291-308 vs SupportChat.jsx:211-213 | Poll the queue every 30 s and the open thread every 10 s (with `?after=`). | P1 |
| A2 | **The ring and escalation email fire only in hours.** Off-hours you get a single digest at the next window. Fine for the stated hours, but a weekend ticket waits 64 hours with no host-side expectation (U2). | supportChatService.js:210-226 | Keep, and add U2 copy. Optional founder "on-call" env to ring off-hours. | P2 |
| A3 | **Two stores, two reply mechanics.** Chat threads get in-app replies; widget escalations get email or a *manual* wa.me copy-paste logged after the fact. | EscalationDetail.jsx:127-146 | For logged-in hosts, route widget handoffs into `support_threads` (one inbox, one reply box, B1 notifies). Keep `bot_escalations` for anonymous visitors only. | P1 |
| A4 | **CSAT on escalations measures the handoff, not the outcome.** The widget asks for a rating right after "Support Request Sent". Live: 3 ratings, average 4.67, on escalations that were *never answered*. | BotWidget.jsx:33; DB | Move the rating to after close (in the close email). Exclude the handoff rating from CSAT. | P1 |
| A5 | **Reason coverage depends on closing.** 10 escalations were never closed, so 0 are tagged. | DB | Solved by B2 + daily triage. | — |
| A6 | **The weekly support → product digest** is gated by `SUPPORT_DIGEST_ENABLED` (off by default). `job_runs` says `ok`, but that is also what it reports when skipped. | supportInsightsDigest.js:67 | Confirm the Render env is set; log `skipped` to `job_runs`. | P2 |
| A7 | **The persona roster** has 8 placeholder emails "fill when provisioned". Any other admin shows as "Support Team". | supportAgents.js:23-31 | Prune to real accounts. | P2 |

---

## 8. KPI framework

All KPIs **per participant type = host**, IST, business-hours-adjusted where noted. "Today" = live DB on 2026-12-09. Most baselines are not meaningful yet (n is tiny); the point is to instrument now.

| KPI | Definition (formula) | Data source (after M2) | Baseline today | Target (next 90 days) |
|---|---|---|---|---|
| **Ticket volume** | Conversations that reached a human (`status≠bot`) + host widget escalations, per week | `support_threads`, `bot_escalations` | Lifetime: 3 chat + 8 host widget = 11 | Track; alert if > 5 per 100 active hosts/week |
| **Contacts per 100 bookings** | tickets ÷ non-pending bookings × 100 | supportReportService `per_100_bookings` | in agent report | Falling month on month |
| **Bot containment** | Bot-only threads with ≥1 host msg and 👍 or no escalation within 24 h ÷ threads with ≥1 host msg | threads + U5 votes | ~6/9 (unverified: no "did it help" signal) | ≥ 60% *with* 👍 evidence |
| **First human response time (FHRT)** | `first_human_response_at − sla_waiting_since`, business minutes, **intro excluded**; median + P90 | M2 columns | Chat: 15.5 min (SUP-93BAAB), ~6 business h (SUP-ED10BD). Widget: **∞ (0/10)** | Median ≤ 1 bh, P90 ≤ 4 bh |
| **SLA attainment** | % first responses within 2 business hours | same | n/a (monitor live since today) | ≥ 90% |
| **Time to resolution** | `resolved_at − sla_waiting_since` (human-handled only), business h, median | M2 | 1 thread: 39 days wall, with unanswered host messages | Median ≤ 1 business day |
| **Resolution rate** | Resolved or closed ÷ human-reached, 7-day cohort | threads + escalations | **1 of 13 (8%)** | ≥ 90% within 5 business days |
| **Backlog age** | Count of open human-reached items by age bucket (<1 bd, 1–3 bd, >3 bd) | same | Widget: 10 open, oldest 28 d | 0 items > 3 business days |
| **Reopen rate** | Threads with `reopen_count ≥1` ÷ resolved | M2 | not measurable | ≤ 10% |
| **Unanswered-last-message closes** | Resolved where the last non-system msg is from the host | messages | 1 of 1 | 0 |
| **CSAT** | Mean 1–5 and % 4–5, on *resolved* items only; response rate shown | `rating` after B4/A4 | Chat: no responses. Widget: 4.67 (n=3, invalid: rated at handoff) | ≥ 4.3, response rate ≥ 30% |
| **Product-caused rate** | Tagged product/UX reasons ÷ tagged | supportInsightsService | n=1 | Falling; feeds roadmap |
| **Tag coverage** | Resolved with reason ÷ resolved | same | 100% (1/1) | ≥ 95% |
| **Notification delivery** | Admin replies with a notification sent ≤ 1 min ÷ admin replies | B1 log | 0% (no notifications exist) | ≥ 99% |
| **Support efficiency** | Human-reached items per agent-hour; % first-contact resolution (resolved with ≤1 agent message after intro) | messages | n/a | Track |

**Where to show it:** extend `SupportInsights.jsx` (it already shows coverage, product-caused rate and CSAT) with FHRT, SLA attainment, backlog age and reopen rate from the M2 columns. Keep `supportReportService` as the single PII-free source for SEVA.

---

## 9. Prioritised action plan

| # | Action | Fixes | Effort | Owner | Success criteria |
|---|---|---|---|---|---|
| **P0 · this week** |||||
| 1 | Triage and reply to the **10 open widget escalations**; close each with a reason | B2 | 1–2 h, ops | Founder | `bot_escalations` open = 0 |
| 2 | **Reply notification email + in-app** on admin reply and resolve (debounced, deep link) | B1, M1 | S (½–1 day) | Eng | 100% of admin replies notify; host return rate after reply ≥ 70% |
| 3 | **SLA nudge + waiting digest include widget escalations** | B2 | S | Eng | No open escalation > 1 business day without an alert |
| 4 | Redirect `/support` → `/help` | B12 | XS | Eng | 0 dead-end links |
| 4a | Live host messages in the admin inbox (realtime fix; 5 s / 30 s poll until then) | B15, A1 | S | Eng | Host message visible to the agent within 5 s |
| **P1 · next 2 weeks** |||||
| 5 | Migration: lifecycle columns (`first_human_response_at`, `resolved_at`, `reopen_count`, `reopened_at`, `category`, `priority`; `closed_at`/`first_reply_at` on escalations), on both DBs, logged in database-schema.md | M2, B13 | S | Eng | KPIs computed from columns, not scans |
| 6 | Set `subject` from the first message + intake **category chips**; priority/team read category | B3, U3 | S | Eng | 100% subject/category coverage; CXO filter populated |
| 7 | Lazy thread creation (no thread until first message) | B5 | S | Eng | 0 empty threads |
| 8 | CSAT after resolution (in-app strip + email link); remove the handoff rating from CSAT | B4, A4 | S | Eng | CSAT response ≥ 30% |
| 9 | Poll 1.5 s → 10 s / 3 s adaptive with `?after=`; investigate the realtime join failure | B6, A1 | S | Eng | ≤ 6 support calls per host-minute |
| 10 | Bot-failure fallback + always-available human button | B7 | XS | Eng | No stuck typing > 30 s |
| 11 | Reopen to `waiting` + agent alert; block resolve when the host spoke last | B8, B9 | S | Eng | Unanswered-last-message closes = 0 |
| 12 | Private bucket + signed URLs for support attachments | B11 | S | Eng | No public support images |
| 13 | Quick replies insert instead of send | M8 | XS | Eng | — |
| 14 | **Decide the Tithi bot vs human naming rule** (U1); show the expected reply time (U2) | U1, U2 | Decision + XS | Founder | One consistent rule in all strings |
| 14a | Message tones, title badge and mute toggle on both ends | M10 | S | Eng | No reply goes unseen for more than 5 min while the tab is open |
| 14b | AI brief on Assign to me | M11 | S | Eng | First agent reply within 2 min of the claim |
| 15 | Route logged-in host widget handoffs into `support_threads` | A3, U4 | M | Eng | One inbox, one reply path for hosts |
| **P2 · next quarter** |||||
| 16 | Unread badge = sum across topics | B10 | XS | Eng | Badge correct |
| 17 | Internal notes, transfer/unassign, resolved-thread search | M3–M5 | M | Eng | — |
| 18 | 👍/👎 on Tithi answers → containment KPI | U5 | S | Eng | Containment with evidence |
| 19 | Auto-nudge/auto-close stale assigned threads; holiday calendar; delete `AdminTickets` | M6, M7, M9 | S | Eng | Backlog > 3 bd = 0 |
| 20 | KPI panel in SupportInsights (FHRT, SLA attainment, backlog age, reopen, CSAT response) | §8 | S | Eng | Weekly review uses it |
| 21 | WhatsApp reply notifications once AiSensy is wired | B1 | S | Eng | — |

**Review rule:** the founder checks the backlog-age row each morning until P0 #2–3 ship. After that, the weekly digest (A6) carries it.

---

## Appendix A · Benchmarks used (practical, small-team SaaS)

- **Close the loop on every channel:** every human reply reaches the customer through a channel they will see (email at minimum). This is table stakes in Intercom, Crisp and HelpScout.
- **Say the reply time** after handoff, and meet it. 2 business hours first response is a reasonable target for a founder-staffed team.
- **Measure from timestamps, not inference:** `first_response_at` / `resolved_at` columns.
- **CSAT after resolution, never at handoff.** Report the response rate next to the score.
- **One inbox per customer identity:** channels feed one thread.
- **Don't build tiers or routing engines before volume justifies them.** At under 20 a month, the founder plus a daily backlog check is the right operating model.

## Appendix B · Live queries (read-only, aggregates)

```sql
-- thread mix
select status, participant_type, count(*), count(*) filter (where rating is not null),
       count(*) filter (where reason_code is not null) from support_threads group by 1,2;
-- per-thread sender counts + first admin time (no bodies)
select t.reference, t.status, count(*) filter (where m.sender='user') u, ...
  from support_threads t left join support_messages m on m.thread_id=t.id group by t.id;
-- widget escalations + first non-note reply
select e.status, count(*), count(r.first_reply) from bot_escalations e
  left join (select escalation_id, min(created_at) first_reply from bot_escalation_replies
             where channel<>'note' group by 1) r on r.escalation_id=e.id group by 1;
-- cron health
select name, last_run_at, last_outcome from job_runs where name ilike '%support%';
```
All run inside `begin read only;`.
