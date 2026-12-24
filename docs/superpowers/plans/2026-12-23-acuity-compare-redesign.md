# Acuity comparison page redesign: components 1 to 8

Spec: `docs/superpowers/specs/2026-12-23-acuity-compare-redesign-design.md` (reference measurements and colour translation; read it).
Page: `client/src/pages/compare/AcuityAlternative.jsx`. Test: `client/src/pages/__tests__/AcuityAlternative.test.jsx`.
A full-page draft already exists in the working tree. Each task reworks ONE component of it.

## Global Constraints
- Follow acuityscheduling.com's composition, proportions, alignment and rhythm; stay unmistakably Meeticulous. Never copy Acuity's logo, font, photos, illustrations, gradients or wording. Its favicon (already used) is the only mark allowed.
- Do NOT commit, push, stash, switch branches or open a PR. Leave changes in the working tree. Do not touch any other worktree or `C:/Users/Narendra/Desktop/meeticulous`.
- Touch only your task's component and the helpers only it uses. No other section may change. No new dependencies, no new CSS files.
- Keep unchanged: URL, TITLE, DESCRIPTION, JSON-LD, FAQ, section order and ids, and every price and claim. Reuse existing copy constants; you may split or trim a sentence for layout, never add a new product claim. Competitor facts come only from `data/competitors.js`, ours from `data/plans.js`.
- Brand (`design-system/BRAND_RULES.md`): Bricolage (`font-display`) headings in maroon, Poppins body in ink or neutral-700; tokens and Tailwind brand classes only (no hex, no arbitrary radii or shadows); flat fills, no gradients, no card shadows; pill buttons `.mt-btn`; at most two grounds per section; one ee thread and one serif phrase on the whole page; mascots and illustrations are used unaltered.
- `--rival-*` colours only inside an element with `data-rival="acuity"`, and never on a Meeticulous sign-up link.
- A global rule colours h1 to h4 ink and gives them a bottom margin: on dark grounds use `!text-inherit` or `!text-white`, and `mb-0` where needed.
- Accessible: text contrast 4.5:1, targets at least 44px, visible focus ring (existing `FOCUS`), one h1, headings in order, reduced motion respected, decorative artwork `alt=""`.
- Responsive at 1440, 820 and 390 wide with no sideways scroll. First paint is deterministic (the page is prerendered).
- Keep code small: no abstraction with one use, short comments only where the reason is not obvious.

## Task 1: Hero
Reference: tinted ground running to the section edge; centred column about 570 to 760 wide with heading, short paragraph and two buttons side by side; below it one large centre card with a smaller card cropped by the viewport edge on each side, all bottom-heavy, close to the fold.
- Ground: blush, full width, reaching up behind the navbar.
- h1 keeps its words and the serif "for India". Reduce the paragraph to at most three lines at 1440 (move the pricing sentence into a small fact row under the buttons or the cards; no fact may disappear from the page).
- Buttons: "Start free" (`/become-a-host`) primary, "See the comparison" (`#side-by-side`) secondary.
- Stage: replace the two equal tickets. Centre: a large Meeticulous booking page card (service, time slots, pay by UPI, paid). Left and right: smaller cards cropped at the viewport edges on desktop; left is the Acuity ticket in its own slate (Stripe, Square, PayPal, Venmo; No UPI; billed in USD), right is a Meeticulous confirmation or reminder card. Slots follow the brand slot states.
- The Acuity card must keep its full text readable: crop only empty card area, never words. On phones stack centre card first, then the Acuity card; the right card may be dropped.
- The page's one ee thread stays in this hero, behind the cards.

## Task 2: Comparison introduction
Reference: "Acuity is for anyone in the business of time": white ground, centred heading and one line, then a centred grid of compact cards (459 x 150, 16px-like radius) each pairing a visual on the left with a title and short text on the right.
- Section `#short-answer`, white ground. Centred h2 "The short answer" and the SHORT_ANSWER line.
- Two larger cards side by side, about 940 wide in total: "Pick Acuity Scheduling if…" in Acuity's pale tint, "Pick Meeticulous if…" in maroon or blush. Each pairs a small visual (Acuity: favicon tile; Meeticulous: one official illustration) with its title and three reasons.
- All six reasons keep their words. Stack on phones.

## Task 3: Comparison table
Reference: pricing page "Compare Plans": centred heading, then a wide open table with no outer card, generous rows, thin rules.
- Section `#side-by-side`. Centred h2, "Last checked" line, table up to about 1200 wide with no outer border or card.
- Row labels on the page ground; the Acuity column headed in slate with a pale tint, ours headed in maroon with a blush tint, column tops and bottoms rounded, a clear gap between the two columns so each reads as one tall panel.
- Keep one real `<table>` with its explicit roles and caption, all nine rows, the Yes / No / Not listed logic, and the stacked phone layout. Source and trademark lines stay, centred beneath.

## Task 4: Feature sections
Reference: "Everything you need to run your business": white ground, centred heading, 928-wide grid: one full-width card (text left, visual right), two half cards (454 x 514, visual on top, text below), one full-width card. Also the slate inset panel (1355 x 420, text left, visual right).
- "What's different" (`#different-title`): that exact grid with the four DIFFS: free plan (full width), UPI and rupee prices (halves), WhatsApp (full width). Each has a small product visual built from existing brand pieces or an official illustration, not just big text. Cards cream on a white ground; at most one maroon card.
- "When is Acuity the better choice" (`#better-title`): three cards in Acuity's three pastels, centred heading, compact, distinct from the grid above.
- "How do I switch" (`#switch-title`): the inset panel idea in maroon: heading and Start free on the left, the three steps on the right, one mascot at most. Rounded panel inside the page margins on desktop.
- All copy, links and the three existing sign-up links on the page are kept.

## Task 5: Pricing
Reference: pricing page: centred heading, a small billing switch, three white plan cards side by side (444 wide) on a tinted ground, stepping up in height from left to right.
- Section `#first-year`, blush ground, centred h2, intro and Monthly / Yearly switch.
- Three white cards: Acuity Starter, Meeticulous Starter (free), Meeticulous Pro. Price first and large, then the 12-slot year, the sum, the note. On desktop the cards share a baseline at the bottom and step up in height, with Pro tallest and marked by a maroon ring or header, using real content for the extra height (Pro facts that already exist in `data/plans.js`).
- Keep the toggle behaviour, `aria-pressed`, and the exact visible sums the tests check. The small print and "See every Meeticulous fee" link stay, then the Start free link, centred.

## Task 6: Testimonials
Reference: centred heading and one line, then one large centred card (927 x 523, 24px radius) in a soft pastel with a circular portrait at the top, the name, the role in small text and the quote large; smaller neighbours (788 x 445) in other pastels cropped by the viewport edges; dots below.
- Ground white or cream, no longer maroon: the maroon switch panel sits directly above. Cards in blush, pink-100 and cream tones that separate from the ground. Centred h2 "What hosts say" (words unchanged).
- Three real quotes from `data/testimonials.js`, verbatim, with name, role and photo. Never edit, shorten or invent one. Replace Arjun Ravikumar's quote in PICKED: its "0% commission… doesn't take a cut" conflicts with the 9% Starter commission stated on this page. Use Happy Singh's instead. Leave data/testimonials.js alone.
- Previous and next buttons plus position dots move a neighbour to the centre. No autoplay. Buttons at least 44px with clear labels, keyboard operable, the change announced politely, motion only when reduced motion is not requested. All three quotes are in the first-render HTML (the page is prerendered) and off-centre quotes stay available to screen readers.
- Portrait files are 112 x 112 px: show them at about 96px or less so they stay sharp.
- On phones the centre card fills the width; a small peek of a neighbour is welcome, sideways page scroll is not. Card height must not jump between quotes.

## Task 7: FAQ
Reference: pricing page FAQ: heading on the left (569 wide), questions on the right (632 wide), about 92px rows, 24px questions, thin rules, no outer card.
- Section `#faq`: same split on desktop with the heading staying in view while the questions scroll if it fits; stacked on phones. Ground must differ from the testimonials above and suit the maroon panel that follows.
- Same seven questions and answers from the FAQ array, word for word, native `details`, h3 questions, JSON-LD untouched. Questions about 20 to 22px so the longest wraps to at most two lines on desktop.
- Below the heading on the left, the existing link sentence to `/blog/get-started-with-meeticulous` may move here from the related section if it reads naturally; otherwise leave it there. It must appear exactly once.

## Task 8: Final call to action
Reference: slate inset panel (1355 x 420, 22px radius) and the closing section: spacious, centred heading, one button, nothing else.
- New section directly after the FAQ and before the related comparisons: an inset maroon panel with rounded corners inside the page margins, centred heading, one supporting line, one Start free button (`/become-a-host`, existing StartFree with `onBrand`).
- It must not look like a copy of the "How do I switch" panel: centred, no steps. At most one small official illustration (dark version) or mascot not used elsewhere on the page, only if it adds something.
- Heading: "Ready to take bookings in rupees?". Line: only facts already on the page, for example that Meeticulous Starter is free with 9% commission per paid booking, built from the plan constants.
- The related comparisons stay below on a light ground: centred heading to match the page, links, targets and favicons unchanged.
- The page now has four Start free links: update the test that counts them, and its description.
