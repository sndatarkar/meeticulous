# Mascot interaction: implementation report

Date: 2026-12-16 · Branch: `feat/mascot-sounds` (base `release/2026-12`)

The four mascots on the chalk "Meeticulous" wordmark in the site footer now each have their own
click sound and their own short reaction. The wordmark, the mascot images and their positions are
unchanged.

## Which mascot is which

The brief's names and the artwork differ slightly. Colours were used to match them.

| Brief | Artwork | On letter | Image | Key | Button name (screen readers) |
|---|---|---|---|---|---|
| Blue mascot | Blue axolotl | M | `footer1.webp` | `m1` | Blue axolotl |
| Orange sleeping cat | Orange animal, asleep | second e | `footer2.webp` | `m2` | Sleepy orange cat |
| Green bunny | Green sprout with two leaves | first u | `footer3.webp` | `m3` | Green sprout |
| Purple owl | Purple star with glasses and a laptop | second u | `footer4.webp` | `m4` | Purple star with a laptop |

The sprout has no ears, so "ear follow-through" is done with its two leaves.

## Files changed

| File | Change |
|---|---|
| `client/src/components/common/footer/DoodleWordmark.jsx` | Mascots are now `<button>`s; click plays the sound and restarts the reaction; spoken line for screen readers |
| `client/src/components/common/footer/doodleWordmark.css` | Four reactions, hover lift, focus ring, 44px tap area |
| `client/src/components/common/footer/mascotSound.js` | New. Loads and plays the four sounds |
| `client/src/components/common/footer/DoodleWordmark.test.jsx` | New. Five tests |
| `client/src/components/common/__tests__/Footer.test.jsx` | One assertion updated: the wordmark is no longer hidden as a whole, only its letters |
| `client/public/sounds/mascots/*.mp3` | New. Four files, about 23 KB together |

No new dependencies.

## Sounds

| Mascot | File | Source | Author | Edit | Length |
|---|---|---|---|---|---|
| Blue | `blue-pop.mp3` | [Bubble Pop 07](https://pixabay.com/sound-effects/technology-bubble-pop-07-487896/) | Universfield | Leading silence and tail trimmed | 300 ms |
| Cat | `cat-meow.mp3` | [Short Meow Kitten](https://pixabay.com/sound-effects/nature-short-meow-kitten-230900/) | Alex_Jauk | Trimmed, noise reduced, raised about 32 dB (the original peaks at −38 dB) | 440 ms |
| Green | `green-boing.mp3` | [Cartoon Spring Boing](https://pixabay.com/sound-effects/film-special-effects-cartoon-spring-boing-140378/) | Universfield | Cut from 2.2 s, highs softened, long fade | 620 ms |
| Purple | `purple-twinkle.mp3` | [Magic Twinkle](https://pixabay.com/sound-effects/film-special-effects-magic-twinkle-244951/) | Universfield | Slow swell removed so it starts at once, cut from 2.8 s, long fade | 680 ms |

All are mono MP3 at 80 kbps, levelled against each other, and played at 22% volume.

**How they were chosen.** The sounds were compared by waveform, spectrogram, length and loudness.
They were not judged by ear, so a person should listen to all four before release.

### Licensing (checked 2026-12-16)

| Source | Commercial use | Decision |
|---|---|---|
| [Pixabay Content License](https://pixabay.com/service/license-summary/) | Yes, no credit needed. Not to be sold or distributed standalone in substantially the original form, or used as part of a trade mark | **Used** for all four; the clips are edited and built into the site |
| [Kawaii UI Sounds LITE](https://walrussoundqueen.itch.io/kawaii-ui-sounds-lite) | Yes, websites included | Not used. Its licence forbids sharing the files on their own, "edited or unedited", and this GitHub repository is public |
| [Cozy Cute UI SFX FREE](https://rnmpt.itch.io/cozy-ui-sfx-free) | Yes | Not used. Same redistribution limit, and the pack is disclosed as AI-generated |

Two points to keep in mind:

- Do not register any of these clips as a sound mark or use them as an audio logo.
- This is a reading of the licence summaries, not legal advice.

## Reactions

| Mascot | Motion | Duration |
|---|---|---|
| Blue | Squish, pop up, one tiny bounce | 500 ms |
| Cat | Lifts its head, right ear twitches, eyes open, blink once and close | 600 ms |
| Green | Crouch, spring up, squash landing; leaves lag behind the body | 640 ms |
| Purple | Gentle tilt and 8% scale-up, three small sparkles | 600 ms |

- **Artwork.** The ear and leaves are clipped copies of the same image, shown only during the
  reaction. The open eyes are a small overlay for the same period. At rest the original image is
  all that is drawn.
- **Hover.** 5% scale and a slight lift, mouse only, silent.
- **Speech bubbles.** Kept, as agreed.

## Sound behaviour

- Plays only on click, tap, Enter or Space. Never on load, hover or focus.
- Files are fetched from our own domain when the wordmark first scrolls into view, so pages whose
  footer is never reached download nothing.
- One sound at a time. A new click fades out the current sound over about 20 ms and starts the next.
- Web Audio is used because iOS Safari ignores the volume setting on ordinary audio elements.
- If audio is unavailable or a file has not loaded, the reaction still plays, silently.

## Accessibility

- Four real buttons with names, reachable by Tab, with a visible white focus ring.
- The clicked mascot's line is announced politely to screen readers.
- Letters and drifting doodles stay hidden from screen readers.
- Reduced motion: no animation runs. The sound and the speech bubble still respond.
- Tap area is at least 44 × 44 px, although the art is as small as 36 × 26 px on phones.

## Test results

Checked against the built client in headless Chrome (desktop 1280 px, phone 375 px with touch).

| Check | Result |
|---|---|
| Each of the four plays its own sound, then its own reaction | Pass, desktop and phone |
| Gap from sound start call to first animation event | 15–25 ms |
| Silence at the start of each file | 4–22 ms |
| Measured reaction length | 499 / 598 / 638 / 596 ms |
| Sound on load or hover | None |
| Rapid clicks: previous sound stopped before the next starts | Pass |
| Enter and Space | Pass |
| Reduced motion | 0 animations running; sound and bubble work |
| Tap area, 9 points per mascot at 375 px | 36 of 36 hit the right mascot |
| Mascot position and size against the live site at 320, 375, 768 and 1440 px | Identical |
| Layout shift caused by clicks | 0 |
| JavaScript errors | None |
| Client unit tests | 2451 passed (349 files) |
| Server tests (no server file changed) | 6117 passed, 8 skipped |
| `vite build` | Pass |

### Not verified

- **iOS Safari.** No Safari or iPhone was available. The code uses the Safari-safe route (Web
  Audio, resumed inside the tap), but it needs a check on a real iPhone. With the ring/silent
  switch on silent, expect no sound.
- **Listening test.** See "How they were chosen".
- **Screen reader software.** Roles, names and the announcement were checked in code and in the
  browser, not with NVDA or VoiceOver.
- **Prerender step of `npm run build`.** Skipped locally, because it sends enough requests to the
  live API to get this network blocked. It runs in the Vercel deploy.
