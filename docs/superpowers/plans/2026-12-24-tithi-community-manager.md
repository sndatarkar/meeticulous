# Tithi community manager: plan

**Goal:** Tithi answers every kind of community post in one personality, and starts two conversations a day.
**Spec:** `docs/superpowers/specs/2026-12-24-tithi-community-manager-design.md`. Test first for every task; no migration.

1. **Voice.** `services/community/tithiVoice.js` → `STYLE`. Used by `freeTalk.js` (`PLACE.community`, `PLACE.post`) and `VOICE` in `tithi.js`.
2. **What she sees.** `services/community/tithiContext.js` → `postContext(post, { tithi, personId })` = `{ about, images, recent }`.
   Fails soft to empty. Photos only from public posts, two at most. `talk({ about, images, recent })`; a photo the AI cannot
   read is dropped and she answers without it.
3. **Replies.** `talk()` returns `like` (from `[[LIKE]]`), never with a case for a person. `replyToPost`: free talk on = no
   `replyGate`, no "someone answered" skip. Members-only = `{ skipped: 'members_only' }` unless tagged. A comment on her own
   post goes through `replyToMention({ continued: true })`.
4. **Her posts.** `services/community/tithiPosts.js` → `runPostSlot(now)`: 10:00 `tip`, 18:30 `talk` (India), slug
   `tithi-<date>-<slot>`, two-hour window, switch `tithi_posts` (fails closed). `problemWith(body, recent)` holds the checks.
5. **Ideas.** `tithi_post_ideas` in `platform_settings`; `GET/PUT /api/admin/community/tithi-ideas`; tab "Tithi" in Admin → Community.
6. **Title, daily email, noindex, docs.** 7. **Marks:** measure 13, 20 messages, 6 held back. 8. **A sample week** with the real AI.

**Review focus:** a member's name or poll option that carries instructions; a photo link that fails; two servers in one slot;
an idea edited while she posts; the founder's ship post on the same evening; a like on a sad post.
