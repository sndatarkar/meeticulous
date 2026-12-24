# Tithi free talk: design

Approved by the founder on 2026-12-24 (plan in chat, model and limits chosen by him).

## What and why

Tithi should solve problems, joke and greet the way Claude and ChatGPT do, and stay exact about
Meeticulous. Today word rules (greetings, prices, ready-made answers) reply before the AI, and the
AI is told to refuse anything off topic. "Tell me a joke" is refused, "how should I price my yoga
classes" gets our plan prices, and "who is your father" goes to the support team.

**Goal:** 10 out of 10 on each of ten measures, where 10 means at least 95% of its test messages pass.

**Not goals:** a new chat window, a trained model, voice, Tithi moving money or changing a booking.

**It fails if** she invents a Meeticulous fact, a refund case does not reach a person, or a
visitor can run up cost.

## Approaches

| Way | Trade-off |
| --- | --- |
| Add more word rules | Cheap, but every new sentence needs a new rule. This is how we got here. |
| **One free-talking Tithi with tools (chosen)** | One set of instructions for every place. Needs a test set, because behaviour is no longer line by line. |
| Same, on Haiku 5.5 | About 15 times cheaper, stiffer, keeps steering back to bookings. Founder chose Sonnet 5.6. |

## How it works

- `services/bot/freeTalk.js` holds the instructions, the tools and the loop. It writes nothing to the
  database, so the scorer can run it safely.
- `askBot` / `askBotStream` call it when the switch is on. Everything they return keeps its shape, so
  the controllers, the support chat and the website widget do not change their contract.
- Switch off = today's behaviour, unchanged.

**Tools:** `search_help` (articles, the only source of Meeticulous facts), `hand_to_person`,
`report_missing_answer` (feeds the weekly list), and in the signed-in support chat the existing
account tools plus `list_bookings` and `check_page_access`.

**Order for every message:** self-harm reply (always first, no AI) → daily limit → AI → safety net.

**Safety net, in code and not in the instructions:**
- a dispute, a hacked account, "refund me" or "delete my account" reaches a person even if the AI forgot;
- "I'll get someone" without a handover becomes a handover;
- an email action still needs a yes in the next message (existing gate);
- our instructions are never shown (existing leak check);
- AI unreachable → the old path answers.

## Decisions by the founder

- Model: Claude Sonnet 5.6. Honest about being AI.
- Off-topic: help, but short. Long jobs (essays, homework, code) get a friendly no.
- Daily limit per person: 40 messages for a visitor, 100 signed in. A message that needs a person still gets through.
- One branch, one pull request, off until he turns it on, his team first.

## My calls

- Two switches: `tithi_free_talk_team` (accounts on the Supreme plan) and `tithi_free_talk` (everyone).
- The public website chat does not get account tools, even when signed in. Its conversation is tied to
  the browser, not the account, so a shared computer could show one person's bookings to another. She
  points to the Help chat instead.
- Any script is accepted (Devanagari too). Only hidden direction-changing characters are removed.
- Community: she answers when someone replies to her, at most 6 of her comments per post.
- The answer on screen is replaced by the cleaned answer when the reply ends.
