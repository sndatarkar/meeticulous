# /compare/tidycal-alternative: component-by-component redesign

Founder brief, 2026-12-23. Reference: tidycal.com and tidycal.com/pricing. Follow the layout,
proportions and rhythm; keep Meeticulous's logo, colours, type (Bricolage headings, Poppins body),
illustrations and mascots. Never reuse TidyCal's logo, artwork, images or copy.

**One component per round:** build, check at 1440 / 768 / 375, compare with the reference, then wait
for approval before the next. Each section is one file in `client/src/pages/compare/tidycal/`.

## Reference measurements (1440px)
- Hero 724 tall: h1 48/58 centred, lead 18, one 380x60 button with a note under it, "or" rule,
  text link, award badges. Shape tiles about 128 (left, from the top) and 158 (right, from the middle)
  run off both edges. On a phone the tiles are dropped and the h1 is 36/43.
- Fact strip: 147 tall, navy, three figures with thin dividers.
- Feature rows: about 490 apart, alternating sides; overline, 30/36 heading, 15 body, product card opposite.
- Steps: three centred columns, large blue numeral, 17 heading.
- Dark panel: navy, radius about 16, two-column tick list, one centred button.
- Closing: copy left, shape mosaic right, running off the edge.
- Pricing: four white cards, the last raised with a border and a filled pill badge.
- Table: 918 wide white card, no column fills, row label with a grey explainer under it.
- FAQ: 856 column, centred heading.

## Colour mapping (existing tokens only, no gradients)
navy → maroon-dark · blue → maroon · purple, teal, tan → rose, pink, blush · off-white → cream

## Sequence
| # | Component | Status |
|---|---|---|
| 1 | Hero | Approved |
| 2 | Fact band | Reviewed, awaiting founder |
| 3 | Comparison introduction | Reviewed, awaiting founder |
| 4 | Comparison table | Reviewed, awaiting founder |
| 5 | Feature rows | Reviewed, awaiting founder |
| 6 | Pricing | Reviewed, awaiting founder |
| 7 | Which one fits | Reviewed, awaiting founder |
| 8 | Three steps | Reviewed, awaiting founder |
| 9 | Testimonials | Reviewed, awaiting founder |
| 10 | FAQ | Reviewed, awaiting founder |
| 11 | Final call to action, then more comparisons | Reviewed, awaiting founder |

## Artwork
Mascots: Pal (hero), Rupy (payments row), Tara (which one fits), Ankur (closing mosaic). One per section, spaced
so no two share a screen. Illustrations: reminder and availability (hero), payment (short answer), availability,
payment and live (steps), reschedule (FAQ), live and availability (closing mosaic).
The comparison table, pricing cards and "More comparisons" stay free of artwork on purpose.

## Must not change
Facts from `data/competitors.js` / `data/plans.js`, SEO title, description, canonical and JSON-LD,
one h1, FAQ text, the source link and checked date, the "not affiliated" line, "Start free" links.
