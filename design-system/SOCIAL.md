# Social

The system for every Meeticulous social post. Direction: **Slot + thread** (chosen 2026-12-08 as a mix of "Slot feed" and "Running thread"). Full boards, variants and worked examples: https://claude.ai/artifact/7pp2THTV32eCLhSoiN2kFh

## The idea

- **Every post is one calendar slot.** The slot is the frame. Its state carries the meaning: maroon with the pink dot is booked (launches, stats, claims, end cards), blush is soft (tips, covers, greetings), outline is empty (steps, release notes, founder notes), marigold is open time (events with real open seats, nothing else).
- **The ee thread connects.** One official thread sits in every carousel (loop on the key slide, tail ends on the slides beside it) and may join posts on the profile grid. Thread width is 1.5× the canvas width (line about 37px on 1080); the asset has one weight, so size it by scaling and never restroke. Above the slot fill, below content, in the lower third, bleeding off an edge. Never under body text, never rotated. The rotated ee clip stays in the About gallery only.
- **The time line is data.** Top-left of every slot: "Tue 15 Dec · 10:30". Publish day and scheduled time in IST, or the event time.

## Formats (tokens: `social-*`)

| Token | Size | Text margin | Slot inset | Slot radius | Safe zone |
|---|---|---|---|---|---|
| social-ig-feed | 1080×1350 | 72 | 40 | 64 | Centre 1012px survives the 3:4 grid crop |
| social-ig-square | 1080×1080 | 72 | 40 | 64 | None |
| social-story | 1080×1920 | 64 | top 250 · bottom 340 · sides 40 | 64 | Top 250 and bottom 340 empty |
| social-li-portrait / li-doc | 1080×1350 | 72 | 40 | 64 | PDF, one page per slide |
| social-li-square | 1200×1200 | 80 | 44 | 72 | None |
| social-li-link | 1200×627 | 56 | 32 | 56 | Headline only |
| social-x | 1600×900 | 80 | 40 | 64 | None |
| social-yt-thumb | 1280×720 | 64 | 32 | 56 | Bottom-right 260×110 clear |
| social-avatar | 1080×1080 | n/a | none | circle | Mark inside centre 60% |

Banners (confirm platform sizes at export): LinkedIn company 1128×191, LinkedIn personal 1584×396, X 1500×500, YouTube 2560×1440 with a 1546×423 safe area. Cream ground, wordmark left, one thread off the right edge, no slot, no body text.

## Type on a 1080 canvas

stat 300 · display-l 120 · display-m 96 · display-s 72 · serif phrase ×1.08 · subhead 44 · body 36 (floor 32) · meta 32 · legal 26. On other formats multiply by short side ÷ 1080; body never under 32px.

Word budget: single post headline 10 + body 16 · carousel cover 10 · inner slide headline 5 + body 24 · end card 8 + CTA · story 8 + 10 · link card and X 9 · YouTube thumbnail 5 · quote or note 30.

## Placement

- **Booked dot:** top-right of a maroon slot, 44px. Only there. No decorative dots.
- **Pattern:** tone-on-tone loop inside a maroon or blush slot, behind the headline zone only. Never with a thread in the same post.
- **Mascot:** one per post, bottom-right in the slot, standing on the thread when there is one. Purple star = intelligence, Pro · orange panda = money · blue axolotl = bookings · green sprout = growth, first steps. Max 340px wide on 1080. Never beside a photo of a person.
- **Logo:** wordmark bottom-left in the slot, 220 wide, inverse on maroon. Carousels: cover and end card only.
- **Grid proportion per 9 posts:** outline 3–4 · blush 2–3 · maroon 2–3 · marigold 0–1.

## Imagery and motion

- Photos: warm natural light, real people at work, consent on file, slot-shaped crop (radius 48), never recoloured. Missing photo = a marked `[photo]` block.
- Product UI: real screens in the current brand, in a slot-shaped frame. "Sample data" caption when it is.
- Motion: slot fades in, the thread draws once (1200ms), then headline, body, logo. Fade plus a 12–24px rise on canvas, 140–220ms ease-out, 80ms stagger. No bounces or loops. Every video has a reduced-motion still and burned-in captions.

## Template families

Each is a card in Components › Social: Feature launch · Tip carousel · Stat or milestone · Host spotlight · Founder note · Product UI showcase · Workshop or event · Profession series · Release notes · Festival greeting · Myth vs fact · Community Q&A · Hiring and team · Story kit · End card.

Series: marker pill under the time line ("Tip series · Availability"), counter top-right (2/5), one mascot per series by topic.

## Captions

Hook line, value, one verb-first CTA. Instagram 60–150 words, hook inside 125 characters, "Link in bio". LinkedIn 80–200 words, hook in the first two lines. X one thought under 240 characters. Hashtags 3–5 (LinkedIn 3, X 0–1), CamelCase. No emoji.

Alt text: `[Format] from Meeticulous. [Slot colour and state]. Time line: "…". Headline: "…". [Body in full]. [Mascot, photo or screen described]. [CTA].`

## Honesty

Facts come from the live site only. Pricing lines word for word from /pricing: Starter "₹0 · Always free · We take 9% only when you get paid", Pro "0% commission on appointments". Never "keep every rupee". Never invent hosts, testimonials, numbers, logos or features; anything missing is a visible `[placeholder]`. No competitor marks.

## Before publishing (12)

1. Tokens only; Bricolage Grotesque 800, Poppins, Instrument Serif italic.
2. One slot; two grounds at most (cream canvas + slot).
3. At most one thread: above the slot fill, below content, never under body text, never rotated.
4. At most one serif phrase, never in the CTA.
5. Pink dot only on a booked slot; marigold only on open time.
6. Every corner rounded on the social radius scale.
7. Contrast 4.5:1 or better; body 32px or larger; inside the safe zone and 3:4 crop.
8. Official logo, mascot and illustration files, untouched; one mascot, matched to topic.
9. Sentence case, two beats, the customer's word for the visit, no banned words, one exclamation mark at most, no emoji.
10. Every number and claim is on the live site; no open placeholders; consent on file for people.
11. Alt text written; video has captions and a still.
12. File named `mt-social_<family>_<format>_<yyyy-mm-dd>_v<n>`.

## Brief template

`Format · Family · Goal · Audience/profession · Key message · Real proof · CTA · Mascot? · Photo?`

Example: `ig-feed · Feature launch · Get hosts to connect Google Calendar · Coaches and consultants · Busy time hides your slots · /features/google-calendar · Connect your calendar · Blue axolotl · No photo`

## Extensions awaiting founder approval

- Slot radius 56–72 on social canvases (the kit's scale stops at 32).
- A whole slot filled marigold for events with open seats.
- Motion distance 12–24px on a 1080 canvas, as the scaled form of 4–8px.
- Caption pill for video: Poppins 600, 40px, white on maroon.
