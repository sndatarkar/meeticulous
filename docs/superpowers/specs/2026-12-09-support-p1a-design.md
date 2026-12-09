# Support Phase 2a (P1a, host chat): design

**Date:** 2026-12-09 · **Source:** `docs/host-support-audit-2026-12-09.md`, rows 6–11, 14, 14a · **Branch:** `feat/support-p1a`, stacked on `feat/support-p0` (PR #559)

## Intent
- After P0, hosts hear back and agents see messages live. P1a fixes the host chat itself.
- Hosts know who they are talking to and when to expect a reply.
- The data behind the KPIs stops being junk: subjects, categories, no empty threads, CSAT people actually see.
- Nobody gets stuck: if the bot fails, there is always a way to a person.
- New messages make a sound.

## Decisions taken with the founder
- **Tithi = a named AI assistant** in the support chat.
  - Header: "Tithi · AI assistant".
  - Humans always appear under their own name.
  - The `tithi@meeticulous.com` admin login replies as **"Support Team"**: its persona entry is removed, so it falls back.
  - The "Talk to a human" button is renamed **"Talk to a person"**.
  - Scope: the support chat and Help hub strings only. The community bot and the `/help` widget copy are untouched (separate surfaces, not decided here).
- **Ships as two PRs.** P1b (admin side) is designed separately: AI brief on assign, quick replies that insert, private attachments, and widget handoffs into Help chat.

## Goals (each is an audit row)
1. **Subject + category (B3/U3).**
   - Intake gets 5 chips above the "describe your problem" box: Payout · KYC · Bookings · Plan & billing · Something's broken. Stored as `support_threads.category` (`payout|kyc|bookings|billing|bug`).
   - `subject` = the first host message, trimmed to 80 characters, set once.
   - The admin inbox computes priority and team from `category` first, then falls back to the existing subject regex.
2. **No empty threads (B5).**
   - Opening Help with no open topic creates nothing. `GET /support/thread` returns `{ thread: null, messages: [] }` and the client shows the greeting locally.
   - The first send creates the thread: `POST /support/thread/new`, which no longer posts a system greeting, then posts the message.
   - Existing threads are untouched.
3. **CSAT after resolution (B4/A4).**
   - The resolved email's link already deep-links to the topic (P0), and the existing 1–5 strip shows there.
   - New: if the host's most recent topic was resolved in the last 7 days and is unrated, `GET /support/thread` returns it in place of "no thread", so the strip is seen on their next Help visit.
   - The `/help` widget's at-handoff rating is no longer counted as CSAT in `supportReportService`. It is reported separately as "handoff rating".
4. **Lighter host polling (B6).**
   - Replace the fixed 1.5 s poll: 3 s while waiting for the bot (typing indicator on), 10 s otherwise, 30 s once a Realtime message has arrived on this topic (the same health flag as admin).
   - Visible tab only.
   - Full refetch merged by id: no time cursor (the P0 review showed a cursor loses messages).
5. **Bot-failure fallback (B7).**
   - If the bot errors or returns nothing, the server posts a Tithi message: "I couldn't answer that one. Tap 'Talk to a person' and the team will pick it up."
   - The client typing indicator times out after 30 s.
   - "Talk to a person" shows during the whole bot phase, not only after the bot has replied once.
6. **Reopen and resolve guards (B8/B9).**
   - A host message on a resolved topic that had a human agent reopens it to `waiting` (not `bot`), alerts the team (adminAlert + `support:admin` ring) and restarts the SLA clock.
   - A topic with no human agent still reopens to `bot`.
   - Resolve is refused (409) when the last non-system message is from the host, unless `force: true`. The admin UI shows "The host spoke last. Resolve anyway?".
7. **Expected reply time (U2).**
   - In-hours waiting banner: "Usually replies within 2 business hours · Mon–Fri 10–6 IST".
   - Off-hours: "We're back {next opening, e.g. Monday 10am}".
   - `GET /support/hours` adds `next_open` (ISO) and `next_open_label`.
8. **Tones, title badge, mute (M10).** Both ends.
   - A soft two-note chime made with Web Audio, so no new asset.
   - It plays when a message from the other side arrives and the tab is hidden or the user isn't scrolled to the bottom.
   - Host title becomes "(1) New reply · …".
   - Admin: a host message in the open thread, or a queue poll that finds more host-unread messages than before.
   - A mute toggle in each header, stored in `localStorage`.
   - The existing escalation ringer stays as is.

## Non-goals
WhatsApp, the AI brief, private attachments, widget routing (all P1b), 👍/👎, notes and transfer (P2).

## Anti-goals
- No message is ever lost by the polling change.
- The chime never plays for your own message.
- Never auto-close a topic the host spoke last on.

## Constraints
- Migration `v3.238_support_category.sql` adds `support_threads.category text` with a CHECK on the 5 values. Code degrades without it: the category is ignored on insert errors and subject-based routing is kept.
- The founder approves applying it.
- Stop at the PR. Base is `feat/support-p0` until #559 merges, then retarget to `release/2026-12`.

## Approaches
- **Lazy threads.** Chosen: server returns `null` and the client creates on first send.
  - Rejected: create the thread with a `draft` status. That means a new status in every query, and still writes rows.
- **CSAT visibility.** Chosen: surface the recent unrated resolved topic, plus the email deep link.
  - Rejected: a separate CSAT email-only flow, which needs a token-auth rating page.
- **Tones.** Chosen: Web Audio chime.
  - Rejected: a new mp3 asset (brand/audio sourcing) or reusing the loud escalation ring.

## Left to the builder
Exact chime notes and volume, the chip styling (design-system `.mt-tag`-style chips), test names, and where the mute toggle sits in each header.

## Builder's calls (settled after the builder check — founder can override)
1. **"Had a human agent"** = `hasAdminMessage()` minus the auto-intro (same test the SLA nudge uses: an admin message that isn't `isIntroMessage`). Reopen to `waiting` keeps `assigned_admin` and `agent_name`, so it lands back in that agent's "Mine" and their queue; the reopen alert names the agent.
2. **Resolved-topic surfacing.** `GET /support/thread`: an open topic always wins; else the newest topic resolved ≤ 7 days ago with `rating IS NULL`; else `null`. The composer stays enabled on a resolved topic and sending reopens it per call 1. `/support/unread` keeps counting open topics only.
3. **Lazy creation contract.** `POST /support/thread/new` takes optional `{ body }` and, when present, posts it as the first host message atomically (subject set, Bolt triggered, same path as `sendMessage` via a shared helper) and returns `{ thread, messages }`. The client calls it once on first send; Realtime subscribes when `thread.id` appears. "Start new topic" in the switcher just clears to the local greeting (no thread until a send).
4. **Category is chosen at escalation**, in the existing "describe your problem" intake (chips above the textarea, one required pick, "Something else" not offered — "Something's broken" is the catch-all). The bot phase needs no category. `subject` comes from the first host message, independently.
5. **Category → routing** (client `supportTeams`/`supportSla`): payout → high/CXO, kyc → high/CXO, billing → high/CXO, bug → normal/CXO, bookings → normal/Support. Thread without category → existing regex on subject. Widget escalations unchanged (no category).
6. **CSAT split** — `bot_escalations.rating` is already a separate line; change is the label ("Handoff rating (widget)") and making sure no total blends it into thread CSAT. Report selects `category` and adds a by-category count.
7. **Chime detection.** Only messages that arrive after initial load (Realtime or a poll that adds a new id) from the other side chime; history never does. AudioContext is created lazily and resumed on the first user gesture in the chat (any click/keypress); if it can't play, it silently doesn't. Scroll ref already exists on host (`atBottomRef`); admin gets the same. Admin queue chime: sum of `admin_unread` across the loaded threads increases between polls.
8. **Typing timeout.** After 30 s the indicator hides and the poll drops to 10 s; a late bot reply still renders (poll/Realtime unaffected).
9. **Bot fallback** posts from both the empty-answer path and the catch, only if no bot message was posted for this turn and `escalate` didn't run. The legacy action-failure string is renamed to "Talk to a person" too.
10. **Resolve guard.** Last non-system message = last message with sender in (user, admin, bot). Host (`user`) last → 409 `{ code: 'HOST_SPOKE_LAST' }`; bot last does not block. Client re-sends with `force: true` after a confirm; reason_code still required either way.
11. **Hours.** New `supportHours.nextOpen(now)` (skips closed days; holidays not modelled — stated in a comment). `next_open_label` formatted in IST by the server ("Monday, 10am IST") and shown verbatim. In-hours banner uses `LABEL` from `/hours`, and "2 business hours" comes from the SLA P1 constant exposed on `/hours` as `reply_target_label`.
12. **Persona.** Remove `tithi@` from PERSONAS (→ "Support Team"); old messages keep their stored sender name. Update HelpHub's "never described as an AI" comment and the related test fixtures.
13. **Migration degrade.** `createThread` retries without `category` on a missing-column error (setAgentName precedent); escalate's category write is best-effort.
