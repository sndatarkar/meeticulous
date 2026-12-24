# /compare/calendly-alternative: component-by-component redesign

Founder brief, 2026-12-23. Reference: calendly.com and calendly.com/pricing. Follow its layout,
proportions and rhythm; keep Meeticulous's logo, colours, type (Bricolage + Poppins), patterns,
illustrations and mascots. Never reuse Calendly's logo, artwork, photos or copy.

**Goal (2026-12-24):** someone who uses Calendly should trust this page as much as they trust Calendly's own
design: the same order, space and polish. Judge every change to the page against that.

**One component per round:** build, check at 1280 / 768 / 375, compare with the reference, commit,
then wait for the founder's approval before the next. Steps 4 to 9 were built together and
cross-checked, at the founder's request (2026-12-23). The earlier blue look is gone.

## Reference measurements (1280px)
- Hero: inset 24, radius 64, text column 640 centred, h1 72/79, lead 18, two equal 50px buttons,
  56px icon tabs joined to a 920px card (padding 48; copy 320, picture 448x289).
- Phone (390): inset 8, h1 40/44, buttons stacked, card inset 16.
- Section headings 60/66 centred at 640; feature headings 48/53; card headings 28 to 36; body 16.
- Rhythm: gradient panel, tinted panel, open, open, gradient band, open. Section gaps about 120.
- Feature rows: 580x580 picture beside a 540 list; open item dark, the rest dimmed.
- Table: no outer box; label column plus tinted answer columns with 16px gaps; 53px rows, hairlines.
- Plan cards: white card in an off-white shell; the highlighted plan sits in a gradient shell.
- Testimonials: 762x513 centre card, narrow photo previews each side, dots below.
- Colour: blue, violet, pink, peach on off-white, navy ink.
  Ours: maroon-dark, maroon, rose, pink, warm peach on cream, ink.

## Sequence
| # | Component | Reference pattern | Status |
|---|---|---|---|
| 1 | Hero: copy, two actions, icon switcher, before/after divider | Homepage hero | Approved |
| 2 | Comparison introduction ("The short answer") | Centred intro + linked cards | Approved |
| 3 | Comparison table | Pricing page, "Compare features" | Approved |
| 4a | Two checkouts | Tinted panel with product cards | In review |
| 4b | What's different | Feature list beside a square picture panel | In review |
| 5 | Pricing and fees | Plan cards, one highlighted | In review |
| 6 | When Calendly is better; how to switch | Two-up tiles; joined step cards | In review |
| 7 | Testimonials | Centre card with side previews on a gradient | In review |
| 8 | FAQ | Centred heading in a rounded panel | In review |
| 9 | Final call to action (new) + more comparisons | Closing heading, button, picture strip | In review |

## Must not change
Facts from `data/competitors.js` / `data/plans.js`, SEO title, description, canonical and JSON-LD,
one h1, FAQ text, the "not affiliated" line, the divider reaching both edges, "Start free" links.
