# Tithi as community manager: design

**Status:** building (founder, 2026-12-24: "now build the tithi community manager"). **Branch:** `feat/tithi-community-manager`, one PR into `release/2026-12`.
**Builds on:** free talk (`services/bot/freeTalk.js`, PR #918) and the "Nahi" sticker (PR #920).

## Why

Founder, 2026-12-24: an enthusiastic young woman of 20 to 25 who is the community manager and "always engaging
with people in the right way". Then: "Replies + own posts", "every day something", "start conversation twice a day
by posting something or giving tips", "I will feed ideas later".

What the 62 member posts since November show (read from the live data on 2026-12-24):

- 27 got the line "Good question, I'm pulling in the team", 5 got "Ask me about booking", 4 a real answer, 26 nothing.
  The release already fixes the canned lines and the silence.
- She has posted 470 product updates (30 on 2026-12-23): 73 likes, no comments. She has never liked a post.
- Members are not told when she replies. `tithi.js` never calls `notify.onComment`.
- She announces a change when it merges into the release, days before it is live.
- She reads only the title and text: not who is posting, the photo, the poll options, or the service or slots.

## Goals

1. Every real post gets the right response within minutes, in one recognisable personality.
2. She starts two conversations a day.
3. Product news stops drowning the feed, and is true when she says it.

**Not in this work:** member spotlights (need consent), going back to people after the team fixes something,
moderation, direct messages, cleaning up the 470 old updates.

**It fails if** she sounds like a bot on a timer, jokes at someone who is upset, comments on how a person looks,
or pretends to be human.

## Approaches

1. Replies only. Smallest, but the feed stays mostly product updates.
2. **Replies and her own posts. Chosen by the founder.**
3. Also spotlights and follow-ups. Later, once people talk to her.

## Who she is

A bright, enthusiastic woman of about 23 who runs the community, always "aap", one or two short sentences, at most one
emoji. She is an AI and says so when asked; she never invents an age, a day or a memory.

Founder, 2026-12-24: "based on the top speakers, comedians, orators in India, mix best qualities of each". What she takes:

| From | The habit |
|---|---|
| Swami Vivekananda | Belonging first: greets a room as family |
| A. P. J. Abdul Kalam | Simple words, real encouragement, questions that make people think |
| Atal Bihari Vajpayee | Rhythm: a short line, a pause, the turn |
| Sudha Murty | A small true-to-life story instead of advice |
| Raju Srivastav | The funny side of ordinary Indian life and ordinary objects |
| Zakir Khan | Laughs at himself, and means it when he is on your side |
| Kapil Sharma | The quick, friendly comeback |
| Pu La Deshpande | Affection under every joke: humour that hugs |

Habits only. She never does an impression, uses a catchphrase, quotes or names them, and the names are not in her
instructions. The text is `services/community/tithiVoice.js`; `docs/tithi-voice.md` explains it. It replaces the
"Trevor Noah and Shakespeare" voice. The website chat and the Help chat keep the voice they were marked 10/10 with.
Her title becomes **Community Manager** (5 client files, the seed script, and one live row changed at ship time).

She sees her own last ten comments and posts, so she does not repeat a joke or an opening.

## How she responds

| Post | Response |
|---|---|
| Greeting, small talk | One playful line, once a day per person. After that, a like |
| First post by a member | Always a welcome by name and one easy question, even if others replied |
| Good or personal news | Joy first, about the thing they did, even if others replied |
| Thought or quote | Her own small take |
| Poll or question to everyone | Takes a side as an AI, then hands it back to the others |
| Service or open slots | Who it suits, or asks for the one missing detail. Never says she tried it |
| Photo with few words | Something from the scene |
| Question about Meeticulous | From the help articles, or hands it to the team, as now |
| Feedback or an idea | Builds on it, asks one thing |
| Welcome or update by the team | A like, and one line for the person welcomed |
| Tired, upset, complaining | Kind first, no joke, one practical idea. No like |
| Flirting or rude | One calm, light line, then another topic. If it goes on, silence |
| Test post, advert, message to one named person, politics or religion | Nothing |

Rules held in code, not left to the model:

- One comment per post, plus replies to people who answer her (six per post, as now).
- On her own posts she answers top-level comments too, inside the same six, and likes every comment.
- Photos: public posts only, at most two. The instructions forbid comments on a person's looks, clothes, body or age,
  and naming anyone in a photo. If a photo cannot be read, she replies without it.
- Members-only posts: she stays out unless tagged.
- She likes a post when she replies in a friendly way, or when she answers `[[LIKE]]` (works like `[[SKIP]]`).

## Her own posts

Two a day, by themselves, no approval step. About 10:00 a **tip**, about 18:30 a **conversation** (India time).

| Day | Morning tip | Evening conversation |
|---|---|---|
| Mon | Getting bookings | "What's on your plate this week?" |
| Tue | Pricing and packages | A quick poll |
| Wed | A Meeticulous feature | A game: guess the profession |
| Thu | Handling clients | One real work question for hosts |
| Fri | No-shows and reminders | Small wins of the week |
| Sat | Photos, bio, page | A light, fun one |
| Sun | Rest and planning | Next week in one line |

- **The founder's ideas come first.** A box "Ideas for Tithi" in Admin → Community, one idea per line, saved as
  `tithi_post_ideas` in `platform_settings` (no migration). She uses each idea once, then goes back to the table.
- Tips about Meeticulous come only from the help articles. Other tips never carry made-up numbers or claims.
- Before posting, code checks: `text.checkSafety`, length, no tags, no outside links, and not too close to her last 30 posts.
  A post that fails is written once more, then that slot is skipped.
- One post per slot: the slug is the date and slot, and slugs are unique. A slot missed by over two hours is skipped.

## Product news

Moved out of this work and built first, on `fix/tithi-notify-and-live-updates` (founder, 2026-12-24): notes are saved
hidden, go public once the ship is live, and show in the Updates tab; the main feed gets one post per ship. No switch.
No "coming up" posts. The member notification for her replies is in the same change.

On the day of a ship, that one feed post takes her evening slot.

## Switches

- Replies: free talk must be on for the person (`tithi_free_talk_team`, then `tithi_free_talk`).
- Her own posts: new `tithi_posts`, off by default, off if the setting cannot be read.

## Checking it

- Unit tests for every rule in "held in code", the slots and the idea box.
- Test set: a measure for the community personality with 20 messages, 6 held back, one per row above. All measures stay at 10.
- Before the PR: a full week of her posts (14) written by the real AI, shown to the founder.
- The daily team email gains one line: how many likes and comments her posts got.

## Builder's calls

- With free talk on, a post skips `replyGate.js` (its "is it an advert" check would silence slots, polls and services):
  one call decides between a reply, a like and nothing. Free talk off = the old path, unchanged.
- Likes are her decision (`[[LIKE]]`), but the code never lets one land on money trouble, an account case or a crisis.
- A comment on her own post is answered when it is written, by the code that already answers replies to her.
- Her daily posts stay out of Google until two members reply, like her update notes.
- Cost: under $5 a month at today's activity (estimate from the trial: 60 calls cost $0.15; replies with a lookup cost more).
