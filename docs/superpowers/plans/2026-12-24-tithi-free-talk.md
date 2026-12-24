# Tithi free talk: implementation plan

> **For agentic workers:** execute natively, task by task, tests first. Steps use `- [ ]`.

**Goal:** one free-talking Tithi for the website chat, the signed-in support chat and the community, behind two off switches, scored on 100 messages.

**Architecture:** `services/bot/freeTalk.js` runs one tool loop and writes nothing. `botService.askBot` / `askBotStream` call it first when the switch is on, save the turn, and return the same shape as today. `null` from it means "AI unreachable", and the old path answers.

**Tech stack:** Node, `@anthropic-ai/sdk` streaming, Supabase, Jest, React (one widget line).

**Spec:** `docs/superpowers/specs/2026-12-24-tithi-free-talk-design.md`

## Global constraints

- Model `claude-sonnet-5-6`, `output_config.effort: "low"`, no `thinking` field, no forced `tool_choice` (only `none`). Tool turns pass `content` back unchanged.
- Limits: 40 messages a day for a visitor, 100 signed in. A message that needs a person is never blocked.
- Both switches ship OFF and fail closed: `tithi_free_talk_team`, `tithi_free_talk`.
- Switch off = every existing test passes unchanged.
- The public website chat never gets account tools.
- Repo is public: no real names or private details in fixtures.

## Review focus

1. AI fails after half an answer is on screen: keep what was said, ask them to try again, never start a second answer under it.
2. "write a message to a client who wants a refund": help with it, do not open a support case.
3. A shared phone network (one address, many visitors): one heavy visitor must not block the others.
4. She says "someone will call you" without a handover: the team is told anyway.
5. Two people chatting under one post: she answers each reply once and stops at 6 comments.

---

### Task 1: Switches, limits, first-person safety net

**Files:** `config/featureRegistry.js`, `services/featureFlags.js`, create `lib/talkLimit.js`, `services/bot/sensitive.js`; tests `tests/unit/bot/talkLimit.test.js`, `tests/unit/bot/sensitive.test.js`.

**Produces:** `talkLimit.take({ userId, visitorId, ip }) -> Promise<{ allowed: boolean }>`; `sensitive.mustReachPerson(q) -> boolean`.

- [ ] Tests: 41st visitor message refused, 101st signed-in refused, a second visitor on the same address still allowed, 401st message from one address refused; `mustReachPerson` true for "I was charged twice", "refund me", "delete my account", "my account was hacked", false for "write a message to a client who wants a refund", "what if my account gets hacked", "clients dispute my fee, what do I say".
- [ ] Implement, run, commit.

### Task 2: The free-talking core

**Files:** create `services/bot/freeTalk.js`; `services/ai/anthropicClient.js` (`MODELS.chat`); test `tests/unit/bot/freeTalk.test.js`.

**Produces:** `isOn(viewerId) -> Promise<boolean>`; `talk({ question, history, channel, audience, context, identity, thread, memory, onDelta, now }) -> Promise<null | { answer, escalate, summary, missing: string[], cited_sources, didWrite, skip }>`.

- [ ] Tests: a joke uses no tool and is returned as said; a how-to runs `search_help` and the article text reaches the next call; `hand_to_person` sets `escalate` and `summary`; a must-reach-person message escalates even with no tool call; a promise escalates; account tools appear only on `support`; a preview is not followed by a send in the same turn; failure before any text returns `null`, after text returns the text plus a try-again line; `refusal` gives a polite no; `[[SKIP]]` only in `community`; instructions quoted back are blocked.
- [ ] Implement, run, commit.

### Task 3: Test set and scorer

**Files:** create `scripts/data/tithiTestSet.json` (100 messages, 10 for each measure), `scripts/tithiScore.js`, `services/bot/tithiScoring.js` (`checkCase(expect, result) -> string[]`, `tally(rows)`); test `tests/unit/bot/tithiScoring.test.js`.

- [ ] Code checks first (person or not, tools, must-say and must-not-say), then a second model judges the rest with a yes/no and a reason. Runs 8 at a time, prints a mark out of 10 for each measure. No database writes.
- [ ] Run it, fix what fails, commit.

### Task 4: Website chat and signed-in chat

**Files:** `services/botService.js`, `controllers/botController.js`, `controllers/supportController.js`, `services/supportHandoff.js`, `services/bot/escalationService.js`, `client/src/components/common/BotWidget.jsx`; tests `tests/unit/botFreeTalkTurn.test.js`, `BotWidget.test.jsx`.

**Consumes:** Tasks 1 and 2. **Produces:** `askBot` / `askBotStream` accept `viewerId`, `visitorId`; results may carry `freeTalk: true`, `summary`, `skip`.

- [ ] Tests: switch off → old path, no free-talk call; on → greeting goes to the AI, not the ready-made hello; over the limit → a friendly line, but "I was charged twice" still escalates; self-harm reply comes first; `null` → old path answers; missing answers are logged; the widget replaces streamed text with the final answer.
- [ ] Implement, run, commit.

### Task 5: Bookings list and locked pages

**Files:** `services/supportContextService.js` (`upcomingBookings`), `services/bot/botTools.js` (`list_bookings`, `check_page_access`); test `tests/unit/botTools.test.js`.

- [ ] Tests: up to 10 upcoming bookings, soonest first, in India time, no guest contact details; none → says so; Audience and Demand on Starter → Pro feature; on Pro → open, so hand over if it is still blank; unknown page → says it does not know.
- [ ] Implement, run, commit.

### Task 6: Community

**Files:** `services/community/tithi.js`, `controllers/communityController.js`; test `tests/unit/community/tithi.test.js`.

- [ ] Tests: switch on → friendly posts and tags use the free-talking path, her own words are kept on a handover, `[[SKIP]]` stays silent; a reply to her comment is answered without a tag; not after 6 of her comments on the post; not when the switch is off.
- [ ] Implement, run, commit.

### Task 7: Weekly list

**Files:** `services/bot/gapDigest.js`; test `tests/unit/gapDigest.test.js`.

- [ ] Test: `missing_article` rows are in the weekly email next to `escalated`. The AI-down alert already exists (`aiOutage.js`); free talk reports to it (Task 2 test).
- [ ] Implement, run, commit.

### Task 8: Score, full tests, pull request

- [ ] Full scorer run, both test suites, docs (`tithi-voice.md`, `current-work.md`), pull request to `release/2026-12`.
