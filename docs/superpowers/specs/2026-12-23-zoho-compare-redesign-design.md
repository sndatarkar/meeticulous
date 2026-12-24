# Zoho comparison page: component sequence and reference notes

Status: built 2026-12-24. Branch `feat/compare-zoho-redesign`, base `release/2026-12`. Each section is a component in
`client/src/pages/compare/zoho/`; content stays in `ZohoBookingsAlternative.jsx`.

**Goal:** follow the layout and rhythm of zoho.com/bookings while staying unmistakably Meeticulous.
**Never copied:** Zoho's logo, font, photos, illustrations or wording.
**Must not change:** URL, SEO title and description, structured data, FAQ wording, sourced facts.

## Approaches considered
- **Follow Zoho's arrangement in our tokens (chosen).** Closest to the brief, stays inside the brand rules.
- Follow Zoho's colours too (blue to purple gradient): breaks the no-gradient, no-purple rules.
- Restyle the old layout only: does not meet the brief.

## Zoho measurements
Hero, 1440: dark band 718 tall; heading left, 72px, 732 wide; intro 19px, 570 wide; white card
488 x 538 on the right; landscape drawing along the bottom edge.
Hero, 1024: centred, 58px heading, no card, two buttons side by side.
Hero, 375: left-aligned, 44px heading, stacked buttons.

Other sections, 1440:
- Section headings 42px, centred, about 90px of space above. Grounds run dark, pale, white, dark, pale.
- Audience cards: 377 wide, 20px radius, 30px padding, 27px title, a 231-tall picture tile at the bottom.
- Comparison sheet: 980 wide, price in the column heads, 56-tall group rows.
- "Go beyond" band: 449-wide accordion on the left, picture about 826 wide bleeding off the right edge.
- Pricing page: the dark band runs behind the top half of three cards.
- "How it works": one outlined 1280 panel, numbered steps on the left, picture on the right.
- Dark panel: 1280 wide, 20px radius, 100px padding, two 250x54 tabs, 347-wide text beside a 693x462 screen.
- Industry cards: 263x269 with a 222-tall picture, 30px gap, running off the right edge, one button below.
- FAQ: 900-wide column, 10px gap, 30/40 padding, open card tinted.

## Sections, in order
Hero, short answer, comparison table, what's different, who handles the payment, product panel (new), when Zoho is better,
how to switch, plans and prices (new), testimonials, professions (new), FAQ, closing call to action (new), more comparisons.

## Decisions worth keeping
- No ticks in the comparison table: a tick on our "Yes" beside Zoho's "Via its Razorpay integration" read as "Zoho has no UPI".
- The GST drawing shows only our platform-fee invoice. Hosts invoice their own service, and we have no tool for it.
- The payment section shows one product at a time, like Zoho's "how it works" panel; both stay in the HTML, and every step's
  text is always visible because the last step carries the fees.
- `client/public/images/compare/*` are real captures of the live booking page and checkout, taken with a made-up sample host.
  Re-take them if either screen changes. Don't use `images/real-page.webp`: it shows the old Book A Sloth brand.
- Left out on purpose, because they need real figures or logos: customer logo wall, ratings strip, "22M+ appointments" numbers.
- "GST is in the price", not "Priced in rupees": Zoho also bills in rupees in India.
