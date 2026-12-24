# /compare/simplybook-alternative: component-by-component redesign

Founder brief, 2026-12-23. Reference: simplybook.me (homepage, /pricing, /simplybook-vs-calendly).
Follow its layout, proportions and rhythm; keep Meeticulous's logo, colours, type (Bricolage + Poppins),
patterns, illustrations and mascots. Never reuse SimplyBook's logo, artwork, photos or copy.

**One component per round:** build, check at 1280 / 768 / 375, compare with the reference, then wait for
the founder's approval before the next. All ten are built: the old "Sky & Ink" look is gone, and the page
file is now SEO, analytics and a list of the sections in `client/src/pages/compare/simplybook/`.

## Reference measurements (1440px)
- Hero: centred, badge, h1 50/60, 16px lead, two 42px pill buttons, six 320px pale circles, large window.
- Sections: 100px top and bottom, white and pale blue #F6F9FD alternating, h2 40/52 centred with one accent phrase.
- Cards: white, radius 16, padding 24, soft shadow, icon in a tinted square. Ours: radius 24, no shadow.
- Comparison table: centred heading, feature column 269 + two 340 columns, 62px rows, hairlines, own column tinted.
- Accordion beside a picture panel; tinted panel with cards overlapping its lower edge; separate FAQ rows.
- Colour: navy, cyan accent, coral button on white. Ours: ink, maroon, rose, blush, cream.

## Sequence
| # | Component | Reference pattern | Status |
|---|---|---|---|
| 1 | Hero | Homepage hero, product window | In review |
| 2 | The short answer | Centred intro, paired cards on a tint | In review |
| 3 | Comparison table | Their "vs Calendly" table | In review |
| 4 | What's different | Accordion beside a picture panel | In review |
| 5 | Where SimplyBook.me is better | Tinted panel, overlapping cards | In review |
| 6 | Booking-cap meter | Pricing plan cards | In review |
| 7 | How to switch | Three icon cards | In review |
| 8 | What hosts say | Large cards, carousel on phones | In review |
| 9 | FAQ | Centred heading, separate tinted rows | In review |
| 10 | Closing call to action (new) + more comparisons | Mascot beside heading, "vs" cards | In review |

## Decisions
- "Start free" is back on this page (founder, 2026-12-23): hero and closing section.
- Two FAQ answers no longer say a paid plan is the only way past 10 bookings: SimplyBook.me also sells extra bookings (founder, 2026-12-24).
- Mukesh Tidke's quote replaces Arjun Ravikumar's here: "0% commission" is true on Pro only (founder, 2026-12-24).
- The meter says "Over the free plan" instead of "Paid plan needed", and its note says "in their currency".
- The release's copy corrections of 2026-12-24 (`NOT_YET`, `SELL_MORE`, `STRIPE_INDIA`, "unlimited paid services") are carried into the new sections.

## Fix on the way
- Step 3: a "Payments on the free plan" row was planned, then dropped. Their pricing page lists payments from Basic up, but their help centre calls "Accept Payments" a custom feature and their Free plan includes custom features, so the claim is not safe to publish.
- Step 5: done. The heading was maroon on navy and could not be read.
- Step 6: done. The meter now names the plan that covers the number, and says extra bookings can be bought.

## Must not change
Facts from `data/competitors.js` / `data/plans.js`, SEO title, description, canonical and JSON-LD, one h1,
the rest of the FAQ text, the slider's behaviour, the "not affiliated" line.
