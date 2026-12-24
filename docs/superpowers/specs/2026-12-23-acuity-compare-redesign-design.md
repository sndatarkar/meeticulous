# Acuity comparison page: component inventory and redesign sequence

Status: awaiting approval of the sequence. Branch `feat/compare-pages`, local only (no push, no PR).

**Goal:** follow the layout and rhythm of acuityscheduling.com while staying unmistakably Meeticulous.
**Never copied:** Acuity's logo, font, photos, illustrations or wording.
**Must not change:** URL, SEO title and description, structured data, FAQ wording, sourced prices.

## Reference measurements (1440px, 2026-12-23)
- Headings 40/48, centred in most sections. Body 16 to 18px. Section padding about 80px.
- Homepage feature grid 928px wide: one full-width card, two half cards (454 x 514), one full-width card. 16px radius, 40px padding, flat grey.
- Homepage grounds: tinted hero, white, white, white, pale blue with an inset slate panel (1355 x 420), pale blue closing call to action.
- Testimonials: one large centred card (927 x 523), portrait on top, neighbours cropped at both edges.
- Pricing page: three white plan cards of increasing height (444 wide), an open comparison table (1359 wide, no outer card), FAQ with the heading left (569) and questions right (632).

## Colour translation
| Acuity | Meeticulous |
|---|---|
| Slate buttons and panels | maroon |
| Pale blue / dusty blush grounds | blush |
| Light grey cards | cream or white |
| Pastel card set | blush, pink-100, cream |
| Gradients, card shadows | flat fills (brand rule) |

Acuity's own slate and pastels appear only on Acuity's side of a comparison (`data-rival="acuity"`).

## Sequence
1. Hero
2. Comparison introduction (short answer)
3. Comparison table
4. Feature sections (what's different; when Acuity is better; how to switch)
5. Pricing (first-year cost)
6. Testimonials
7. FAQ
8. Final call to action, with related comparisons below it

## Loop for each component
Build, check at 1440 / 820 / 390, compare with the reference, run the page tests, show it, wait for approval. Full client tests and production build at the end.
