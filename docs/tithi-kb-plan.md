# Tithi knowledge base — review and improvement plan

_2026-12-09. Source: every Tithi chat from 7–9 Dec (5 chats, 174 messages, read from the live
DB `spquowzrefozmrzoszkf`), the bot code on `release/2026-12`, and a doc-by-doc audit of
`docs/help/` + `server/scripts/data/botFaqs.json` against the code._

## 1. What went wrong in the chats

| # | Symptom users saw | Root cause | Fixed in this PR |
|---|---|---|---|
| 1 | "Forgets" after a few messages; "I can't reference earlier messages"; answers about cancelling when asked about hosting | `getRecentMessages` read the **oldest** 6 turns (`ascending` + `limit`), so every reply in a long chat was based on its opening exchanges. Retrieval also concatenated those stale turns. Same helper fed the support-email transcript. | Yes: newest-first + reverse; window 6 → 10 |
| 2 | "Getting this to a human", then nothing | Anonymous escalations were stored only after the visitor verified a WhatsApp/email by OTP. 6 of 8 handoffs in 48h were never saved. | Yes: recorded at once, one row + one support email per chat; the contact step fills the same row |
| 3 | On-topic questions refused: "I can only help with questions about Meeticulous" (time zone, refund) | The model wrote some text then `[[ESCALATE]]`; any sentinel after the first character flipped the whole reply to the off-topic refusal | Yes: keep grounded text before it, escalate when nothing real precedes it; token held back from the stream |
| 4 | "okay can you give me a contact number" → "Nice. I'm around…" | FAQ layer matched any substring (`okay`) | Yes: whole-word match covering ≥40% of the question |
| 5 | "No commission on Starter, you keep 100%" | `pricingReply` routed any priced question containing "host" to the Pro answer, and "commission" wasn't a pricing word so the model improvised; docs said "keep the full price" | Yes: routing, commission intent, docs |
| 6 | Contradictory refund answers (full refund / case by case / host's policy) | Docs + FAQs said refunds are "case by case / host's policy". Code refunds paid cancellations **automatically** (100% ≥24h, 50% 6–24h, 0 <6h; host cancel = full) | Yes: docs, FAQs, intent card, /help FAQ |
| 7 | "Reschedule from My Bookings" for every guest | Guest self-reschedule is **Pro-host only** in code | Yes: docs, FAQs |
| 8 | 6 vs 7 onboarding steps | Real flow is Google/LinkedIn sign-in + 3 screens (Your page → First service → Live) | Yes: doc + FAQs |
| 9 | "I'll pass your feedback to the team", "Hindi mein:", "The Sources cover…", "try booking again" to someone who had paid | Prompt gaps | Yes: prompt rules + "Sources" scrubbed from output |
| 10 | Answers cited the same 8 docs for every question | Retrieval runs **keyword-only in prod**: `VOYAGE_API_KEY` is not set on Render, so no query embedding, no vector search, no semantic cache. (Embeddings exist in `kb_chunks` — seeded locally with a key.) Combined with #1 the keyword query was always the same old booking questions. | **No — founder action**, see §3 |
| 11 | "Create a support ticket" button → "Coming soon" | Pill + intent card linked `/support`, a placeholder page | Yes: `/contact` |
| 12 | Follow-up answers could be served to other people | Streaming path cached every answer, including ones shaped by chat history ("You've asked me 4 questions…") | Yes: cache read/write on a first turn only (latent: the cache is empty today because of #10) |

Real product problems users reported (not Tithi's fault, not in this PR):
- **"account not created" on host sign-in**, reported 3× on 7–8 Dec. Likely the Supabase password-policy signup bug (hotfix PR #489, 2026-12-08). Confirm it is live.
- **No WhatsApp login code.** `/login` sends the code to WhatsApp only, and no WhatsApp provider is wired in prod — guest phone login cannot deliver a code. Booking codes still arrive by email.

## 2. Auto-resolve of knowledge gaps (shipped here)

`services/bot/gapResolver.js` re-asks each open `knowledge_gaps` question through the same
grounded pipeline (no chat history) and marks it resolved only when the model answers from a
cited `docs/help/` file. Never closes: sensitive questions (refunds, account deletion,
hacked accounts — those go to a human by design) or answers grounded only in community recall.
Budget-gated, one model call per distinct question, max 60 per run.

Runs automatically:
- **after every KB reseed** (`node scripts/seedKnowledgeBase.js`; `--no-gaps` to skip), and
- **before the weekly gap digest** (`bot_gap_digest` is ON), which now reports open gaps only.

Manual: `node scripts/resolveKnowledgeGaps.js --dry-run`. Dry run against prod on 2026-12-09:
19 open gaps → 8 sensitive skipped, 11 checked, **8 would resolve** from today's docs
(time zone, contact, refunds-on-cancel, "account not created", more bookings, plans…), 3 stay open
(referral benefits, two community-style prompts).

Note: a gap is a KB hole, not a support ticket. Real tickets live in `bot_escalations` and are
never touched by the resolver. "account not created" closing as a gap does not mean the bug is fixed.

## 3. Founder actions (after this PR merges to main)

1. **Set `VOYAGE_API_KEY` on Render** (meeticulous-api). Turns on vector retrieval + the semantic
   cache. Triggers a redeploy. Biggest single quality win left.
2. **Reseed the KB** from the merged docs: `cd server && node scripts/seedKnowledgeBase.js`
   (runs the gap resolver at the end).
3. **Reseed the FAQs**: `node scripts/seedBotFaqs.js` (clears + reinserts `bot_faqs` from
   `botFaqs.json`).
4. Decide on the **support phone number**. `/help` shows "Call us +91 79041 09359"; Tithi does
   not give it out until someone confirms the line is staffed.
5. `client/src/pages/Refund.jsx` (the legal refund policy page) still says refunds "are not
   automatic". The code refunds automatically. Legal copy — needs your review, not changed here.
6. Wire a WhatsApp provider or add email to the `/login` code — until then phone login is broken
   for guests (see §1).

## 4. Keeping the KB true to the code

The drift was not random: every wrong answer traced to a doc or FAQ written before a code change
(pricing v2, Pro-only reschedule, automatic refunds, 3-screen onboarding, dual login, Route
payouts) and never revisited. Plan, cheapest first:

| Step | What | Effort |
|---|---|---|
| A | **Docs ship with the code.** Any PR that changes a user-visible rule (price, limit, refund, flow, route) edits the matching `docs/help/*.md` and FAQ in the same PR. Add the line to the PR template. | trivial |
| B | **`verified_against` drift check.** Every help doc already carries `verified_against:` (code files) and `last_verified:` front-matter. A CI script lists docs whose `verified_against` files changed after `last_verified` and posts them on the PR. Fails nothing; it just points. | ~1h |
| C | **One source for numbers.** Pricing lives in `client/src/data/plans.js`; the bot's `PRICING` strings and the docs restate it by hand. Generate the bot pricing strings from `plans.js` (or assert equality in a test, like `pricingEngineWithholding.test.js` does for rates). | ~2h |
| D | **Transcript eval set.** Turn this week's real failures into `scripts/botToolLoopEval.js`-style cases (question + must-contain / must-not-contain), e.g. "how much does a host pay on Starter" must contain "9%". Run before any prompt or KB change. | ~2h |
| E | **Weekly loop.** Already exists: gap digest (now auto-resolving first) → write/fix the doc → reseed → resolver closes the gaps. Add the digest's still-open themes as the doc backlog. | in place |
| F | **Reseed on deploy.** The KB is reseeded by hand (last: 2026-12-08 13:26 UTC, mid-way through the chats reviewed). Run `seedKnowledgeBase.js` from the `deploy-vercel.yml` / release flow (or a `ship-release` step) whenever `docs/help/` changed. | ~1h |

Coverage still missing (no doc yet): referral / refer-and-earn benefits; host no-show is now in
`refunds-and-failed-payments.md`; account deletion exists but always escalates (sensitive) — fine.
