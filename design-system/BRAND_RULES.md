# Meeticulous: brand rules (always follow)

Direction: **Loop & Slot**. A rounded calendar slot is the layout module, the ee thread connects things, the pink dot means *booked*, and heavy solid type sits against open monoline.

## Colour: use tokens only
| Token | Hex | Use |
|---|---|---|
| `--mt-maroon` | #960D32 | Brand field, primary buttons, links/actions, marketing display headlines |
| `--mt-maroon-dark` | #7A0A28 | Hover/press, footers, cards on maroon |
| `--mt-rose` | #E0506F | ee stroke, display accent (≥24px only) |
| `--mt-pink` | #FF9FB0 | Booked dot, accent on maroon, onBrand buttons |
| `--mt-blush` | #FFE4EA | Light brand ground |
| `--mt-cream` | #FBF5F3 | Page background |
| `--mt-ink` | #2B0A14 | Body text |
| `--mt-marigold` | #F6C35A | **Highlight / attention** only: a rare emphasis (new, deadline, warning, an earned trophy) and one community topic tone (see below). Never decoration, never an open slot |


### Colour roles (2026-12-15): one job per colour
| Role | Token | Never used for |
|---|---|---|
| Brand + every action button, delete included | `--mt-maroon` / `--action-primary` / `--fg-brand` | errors, every heading |
| Headings + body (product UI) | `--fg-heading` / `--fg-1` (ink) | — |
| Secondary + meta text | `--fg-2` (7.1:1) · `--fg-3` (≥5:1 on white and cream) | anything under 4.5:1 |
| Error | `--danger` (red-600 #C4320A, vermilion), `--danger-bg`, `--danger-hover` / `--danger-strong` (red-700) | buttons, brand, decoration, topic pills |
| Text on a maroon hero | `--fg-on-brand` (white) · `--fg-on-brand-2` (blush, 7.3:1) | pink (4.5:1 bare, 3.4:1 over the ee), white at partial opacity |

- **Crimson is for brand and primary actions, not for errors or every heading.** In product pages (service,
  product, course, membership, checkout) section and page titles are ink (`--fg-heading`); prices are ink.
  Maroon stays on the brand hero bands, buttons, links, active states and marketing display headlines.
- **Destructive buttons are maroon** (founder call 2026-12-23): vermilion on a button reads as orange, which is
  not our colour. The words carry the warning ("Delete", "Cancel booking"), with a bin icon on Delete, and a
  confirm dialog (`ConfirmSheet`: centred on desktop, bottom sheet on a phone) comes before anything is lost.
- **Red means error, and nothing else.** Inline errors, error toasts and danger badges use `--danger*` (Tailwind `error-fg` / `error-bg` / `red-*`, which are repointed to the
  same ramp). `--danger` is a vermilion pulled away from maroon (ΔE76 38, was 27 with #B42318) so an error
  can never be mistaken for a brand heading.
- **Where a message goes** (founder, 2026-12-25): an error about one field or a code sits right under it, never in a pop-up. Every other
  message is a toast: bottom right on desktop, at the top on phones and tablets, because the bottom belongs to the main button and the keyboard.
- **Decoration behind hero text** (the ee, slot pattern, swirl artwork) stays at ≤0.12–0.15 opacity so the
  text over it keeps ≥4.5:1. Hero sub-text is blush or white, never white at partial opacity.
- Creator theme colours (`--profile-accent*`, a host's `theme_color`), pass colourways and the logo are
  outside these roles and are not changed by them.

- At most two grounds per page section: cream + maroon, or cream + blush.
- Body text is ink or maroon. Rose is never used for body text.
- No gradients, glassmorphism, blur, 3D blobs, neon or purple/blue. **One exception:** the four
  official plush mascots (see *Product UI — Kept* below) are 3D and multicoloured by design.
- Proportion: cream 45 · maroon 20 · blush 15 · ink 10 · pink 5 · rose 3 · marigold 2.
- **Member passes are the second exception** (founder call 2026-12-11): the 12 pass colourways in
  `tokens/pass.css` (3 families × 4) may use blue, violet, lime, coral and sun hues, ONLY on member pass
  surfaces (owned pass, public tier card face, guest wallet folders) via `data-pass="<family>-<colourway>"`.
  Every text pair is held at AA by `client/src/tests/passTokens.test.js`; the ee badge uses the official
  ink/white ee files. Never use pass tokens anywhere else.
- **The locked post card is the third exception** (founder call 2026-12-23): the community card for a post the
  viewer can't open (`.mt-gated`) may use blur, one frosted-glass pill and soft gradients, built from the pink
  and marigold tokens only. What sits behind the blur is stock art or stock words, never the real photo or text.
  Never copy these styles to another surface.
- **Comparison pages show the other product in its own colours** (2026-12-23, approved 2026-12-24): `tokens/rivals.css`,
  applied with `data-rival="<key>"`, ONLY on the rival's column, card or checkout on `/compare/*`. The page ground,
  headings, buttons and everything Meeticulous stay Loop & Slot. No rival logo beyond its favicon, and no gradients.
  Text pairs are held at AA by `client/src/tests/rivalTokens.test.js`.
  **One exception:** `/compare/acuity-alternative` wears Acuity's palette on the whole page (owner request, 2026-12-24),
  through `data-palette="acuity"` in the same file. The top menu matches it there (`acuity-nav.css`). Fonts, radii, logo, mascots and footer stay ours.
- **A comparison page may be set in the rival's layout** (founder request 2026-12-23, approved 2026-12-24; first used
  on `/compare/calendly-alternative`): `data-look="<key>"` on the page wrapper supplies the
  ground and the gradient panels (`--look-*` in `tokens/rivals.css`), built only from brand tokens. Type, buttons, radii and
  artwork stay ours; see `docs/compare-calendly-redesign.md`. This is the only place those gradients are allowed.
  Our logo, navbar and footer are unchanged, Meeticulous's product stays maroon + blush, the "not affiliated" line stays on the
  page, and nothing of the rival's (artwork, logo, copy) is reused beyond its favicon.
- **Community topic pills are the one multicoloured surface** (`.mt-topic--1..8`): a topic
  hashes its name to a fixed tone so the same topic is always the same colour. The tones are
  existing tokens only — maroon-600, maroon-800, rose-500, pink-400, marigold-400, green-600,
  blue-600, neutral-700 — never a new hex. This is the only place green/blue appear outside a
  feedback state. Red is excluded so a
  topic never reads as an error. Everywhere else the two-grounds rule above still holds.

## Type
- Display/headings: **Bricolage Grotesque 800**. Every H1, H2 and H3 set in it uses `--ls-heading`: −3.5% from 20px up, −2% below (founder call 2026-12-25). Never a one-off `tracking-*`. Marketing display headlines are maroon; product-page section and page titles are ink (`--fg-heading`, see *Colour roles*).
- Body/UI: **Poppins** 400/500/600.
- **Public pages: no italic headlines** (founder call 2026-12-24). A headline is Bricolage 800 throughout; its human half may take rose
  (pink on maroon), or a headline flow behind it (see *Signature elements*).
- **No italic text on signed-in screens either** (founder call 2026-12-25). The human half of a line keeps the same upright face and takes rose, or pink on maroon. Guarded by `client/src/tests/noItalics.test.js`.
- **No italic in emails, invoices or link-preview images** (founder call 2026-12-26). Same upright face, colour carries the accent. Guarded by `server/tests/unit/emailBrand.test.js` and `noItalics.test.js`.
- Sentence case everywhere. No ALL CAPS except overlines. One exception: the Explore card buttons below.
- **Explore card buttons** (founder rule 2026-12-17). Every card on every Explore page uses these exact words,
  capitals included, whether the item is free or paid. No other wording, and no new type without a line here.

  | Card | Button |
  |---|---|
  | Service | Schedule It |
  | Product | Get It |
  | Membership | Subscribe It |
  | Course | Learn It |
  | Host | Visit It |

  Set in `client/src/config/exploreTypes.js` (`action`).
  Checkout and detail pages keep their own buttons.

## Shape & space
- Nothing is square-cornered. Radii: inputs 8 (`--radius-input`, a rectangle, PR #411) · slots 20 · cards 24 · dialogs 32 · buttons/tags/badges pill.
- 12-col grid, 24 gutter, 80 margin (20 mobile), 1280 container. Spacing on a 4px scale (`--space-*`).
- Slot grid: 96px cells, 10px gap, 20px radius.
- Borders 2px (3px selected). Shadows only for overlays and hover lift (`--shadow-*`), plus one very light one under the public navbar (`--shadow-bar`, founder call 2026-12-24). Cards are flat fills.
- Use a 2px ink rule between major document sections.
- A form field is one box: the framed `.mt-input` carries the border/background; its inner `input`/`textarea`/`select` is bare (no border, fill, shadow or radius of its own). Never give a nested control its own chrome — it draws a second grey box inside the field. Guarded in `components.css`.

## Signature elements
- **ee thread** (`assets/02-ee/`): ONE per layout, bleeding off an edge, behind content. Never under body text, never rotated, never two at once. One exception: the dashboard InsightBand runs its thread on a diagonal (founder call 2026-11-25). Second exception: every Explore host card has its own thread, running behind its button in `--mt-pink` and redrawn in 600ms on hover (founder design 2026-12-17). Third: the Explore page switcher is one thread of ten loops, the current page's loop in its own colour (founder call 2026-12-17). Fourth: the Explore start page has one line across the first screen that draws what the headline says (founder call 2026-12-17). One line that never lifts, the weight of the headline's ee, beside or under the search box and never behind words. New drawings: `client/src/components/explore/threadScenes.js`. Fifth: guest pass folders: one on each folder front (founder design 2026-12-11).
- **Headline flow** (founder design 2026-12-24): one short marigold curve (pink until the founder call later that day) behind the last three or four letters of a public-page headline,
  running off its end. A free wave: no e, no knot, no loop, and never as long as the word (that reads as an underline). The line is 80% as
  thick as the letters, `--mt-marigold` on light grounds, and the words stay in front, in maroon or ink. At most two per
  page, each a different drawing, and never on a screen that already shows the ee ribbon. It draws in once.
  Use `client/src/components/common/HeadlineFlow.jsx`.
- **ee clip** (About gallery only, founder call 2026-12-08): the official ee (`assets/02-ee/mt-ee-rose.svg`), turned 90°, is the clip that holds each print on the polaroid line, hung on a maroon string at the clip's own weight (5px). The ONE sanctioned rotation of the ee mark: never turned anywhere else, never redrawn or recoloured. Guarded by `client/src/tests/brandDebt.test.js`.
- **Navbar on top** (founder rule 2026-12-24): an open navbar menu (mega menu, account, alerts, phone menu) sits above everything
  on the page. The bar carries `.mt-sitenav`, which lifts it to `--z-overlay` while a menu is open; dialogs, toasts and the cookie
  notice stay higher. An open mega menu also dims the page behind it (`--mega-scrim`, ink at 16%, faded in), so its notch shows on any ground. Nothing on a page may use a z-index of `--z-overlay` or more unless it is one of those. A demo or preview that
  shows real product screens inside a page takes `isolate` on its outer box, so its own layers never escape it.
- **Pink dot** = booked/live. It is data, not decoration.
- **Slot cell** states: empty (outline) · open (soft rose: `--status-open` pink-100 fill, `--status-open-line` pink-300 edge, maroon label; hover blush + rose edge) · booked (maroon + pink dot) · busy (hatched) · selected (rose ring). Open slots moved from marigold to rose/blush on 2026-12-10 (founder call).
- **Patterns** (`assets/03-patterns/`): tone-on-tone only, behind headlines, empty states, email headers or social posts. Never behind paragraphs.
- **Heroes** (founder calls 2026-12-24): the homepage and `/appointment-booking-software` share one layout and one
  headline size: words on the left, one mascot (Pal with a booked calendar) on the right, clear of the words. Pictures
  inside the headline are smaller than its letters. No camera+calendar icon in the corner.
- **Headline word icons** (`client/public/images/hero/words/`, founder call 2026-12-24): full colour in the profile-badge
  style (dark outline, flat fills, one light stroke, badge palette), one drawing per word and named after it. Homepage
  headline only, always on a round white disc. Professions keep faces, with a white ring.
- **Illustrations** (`assets/04-illustrations/`): the camera+calendar grammar only, light or dark versions. Never stretch the icon body.

## Logo
- Wordmark = brand sign-off (site header, email header, deck cover). Inverse version on maroon.
- Camera+calendar icon = in-page product/UI mark. Use the `-small-` file under 24px.
- ee = app icon everywhere the OS or browser shows us: installed-app (home screen) icon, browser-tab
  favicon, push-notification icon (maroon `mt-app-rounded-primary`), and the Android status-bar
  badge (white `mt-ee-mark-white`). Also the motif source. Founder decision 2026-12-09.
  Rasters live in `assets/06-favicon/ee/` (rendered from the official SVGs, never redrawn).
- Clear space = ¼ of mark width. Minimum 16px on screen. Never stretch, rotate, recolour, add effects, or move the dot.
- **One exception, Explore only** (founder call 2026-12-16): on `/explore` the ee of “Meeticulous” in the headline and the
  line under it share one accent colour per scene (`--ee-trace-*`), and the search box's edge takes a little of it. The
  words around the ee are ink and the page stays white (founder, 2026-12-17). The top-bar ee runs through the accents on
  hover or focus and is maroon at rest. With reduced motion the headline's ee and the line are rose. Nowhere else.

## Icons
- Lucide (`lucide-static@0.460.0`), 2px round stroke, sizes 16/20/24/32, `currentColor`. No filled sets, no emoji.
- Rating a chat uses the blog reaction stickers, worst to best (`components/chat/ChatRating.jsx`), never smileys or stars (founder call 2026-12-26). `client/src/tests/smallPolish.test.jsx` fails if an emoji comes back outside the admin.
- The three hero tabs on `/compare/calendly-alternative` use our own outline icons (`HeroIcons.jsx`, founder call 2026-12-24), not Lucide.
- Host dashboard nav uses its own glyphs (`icons/dashboard/`, illustration grammar, pre-coloured): `-onbrand` on the maroon active row, `-inactive` elsewhere. Never filter or recolour them; regenerate with `gen-svg.mjs`.
- The superadmin uses our own icon set, never Lucide (founder call 2026-12-25): `client/src/components/admin/icons.js`, drawn by `Ic`. New icon = new drawing in that file, in the dashboard glyphs' grammar.

## Interaction
- Hover: primary 600→700, outline/ghost get a pink-100 tint, cards lift 2px.
- Press: one step darker plus translateY(1px).
- Focus: 3px rose ring (`--focus-ring`) on everything except checkboxes and radios. Never browser blue.
- **Checkboxes and radios never get a ring, frame or box around them**, in any state (founder call
  2026-12-15). Keyboard focus underlines the label instead. Use `.mt-check`.
- **One-time-code boxes: the six slots are the only frame.** Never a border, ring or fill around the
  group (founder call 2026-12-15). The active slot shows focus. Use `OtpSlots`.
  Its `status` answers back: a wrong code turns the slots red and shakes them once; an accepted code turns them green one by one, and only after the server says yes (founder, 2026-12-25).
- Motion: 140–220ms `--ease-out`, fades plus 4–8px moves. The thread may draw in once on hero load. No bounces. Respect reduced motion.
  One element moving between two places (the Explore search bar into the top bar) may take `--dur-slow`, transform only.

## Voice
- Warm, plain, confident. Speak to "you". Short sentences. We do the asking, the client does the paying.
- Two-beat headlines: practical + human ("Get booked. Get paid. Skip asking for anything and everything.").
- "Calm" is not our promise (founder call 2026-12-24; it came from the old BookASloth brand). Never "the calm way",
  "one calm link" or "a calmer clinic". Say what we do instead: book, collect, remind. "Calm" is fine for its plain
  meaning, such as a spa selling calm or keeping your tone calm with a client.
- Verb-first buttons ("Get your booking link"). Facts in product ("Tue 14 Nov · 10:30 · Paid £120").
- No emoji. No hype words (seamless, revolutionary, supercharge).

## Words: booking, appointment, session
- **Booking** is the product word: dashboard, emails, pricing ("5% per booking"), product names ("booking page", "booking link"). It is the one word that fits everything hosts sell: reserve + pay.
- On a profession page, call the visit what that customer calls it:
  - **Appointment**: clinics (doctors, dentists, vets, eye, ENT, skin), salons, spas.
  - **Session**: coaches, physiotherapists, therapists.
  - **Booking** stays for slot-like things (turf, desks, workshop seats).
- **Meeting** only for an actual video call ("Google Meet link"). It hides that the guest pays.
- Never rename code or data for this: the `bookings` table and API stay.

## Product UI — Kept (dashboard, approved 2026-11-25)
The host dashboard follows **Kept**: the brand stays maroon; the structure borrows from the
best SaaS consoles (a tinted page with white cards, one focal band per page, big type, real
imagery). Pitch and guidelines: claude.ai/artifact/VKsrB9rmuxv2BN5rd3gGBH.
- **Grounds:** cream page + white cards. Cards have **no border** and a 24px radius (20 for
  metric tiles, 32 for the band). A card never holds a bordered card. Hairlines only between rows.
- **Insight band** (`InsightBand` in `client/src/components/dashboard/ui/v2.jsx`): maroon-700 +
  loop pattern + the page's ONE ee thread + at most one mascot. Once per page, at the top. Its
  headline is a sentence built from real figures; at most two actions.
- **Type floor:** nothing under 12px. Page title 28/34px, card title 18/20px, metric 24/28px,
  body 14–15px, meta 12.5–13px. No uppercase labels except the band's eyebrow.
- **Maroon means act or matters:** actions, the active nav item, the band, a featured metric's
  ring. Never a filled maroon stat tile.
- **Notices** are a white card with a blush icon chip, one sentence and one button, never a
  full-width coloured banner.
- **Control radius (dashboard):** buttons, tabs, nav rows and icon buttons are rounded
  rectangles: 12px (10px small / inside a group), badges 8px, tags 6px. Full circles only for
  avatars, dots, toggles and the tab-bar centre button. Pills read soft but make hover fills
  and focus rings look off (founder call, 2026-11-25). The marketing site keeps its pills.
- **Rail (desktop nav):** 232px wide, 34px rows at 13.5px, 28px sub-rows at 13px, 18px icons. Sized
  so every section can expand on a 768px-tall laptop without the footer being cropped.
- **Hover never moves anything in the dashboard:** no lift, no scale, no wobble, no hover shadow.
  Hover only tints the background (white → pink-50 / cream → blush) and links shift colour. This
  overrides the kit's general "cards lift 2px" rule inside the product (founder call, 2026-11-25).
  One exception: guest pass folders fan their passes on hover (founder design 2026-12-11).
- **Hover and press fills take the element's own shape, never a pill.** A row that runs edge to
  edge inside a card (accordion headers, list rows) has a square hover; the card's 24px corner
  clips the first and last rows. An inset row (with space around it inside the card) uses 12px.
  The dashboard sets `--btn-radius: 12px` on `.dash`, so a button with no radius class can never
  fall back to the marketing pill.
- **Mascots** (`client/public/about/mascot-*.png`, 400px sources): **Tara** (purple star) = Intelligence /
  Pro, **Rupy** (orange panda) = Money / KYC, **Pal** (blue axolotl) = Bookings / Today, **Ankur** (green sprout) = Grow / first
  steps. Use them in bands, empty states, Pro previews, onboarding and celebrations. **Exception
  (founder call, 2026-11-25):** Today carries more than one mascot on purpose: the band's mascot
  (standing on the ee), one per metric tile (80px, 96px on desktop) in the tile's empty right side,
  matched by domain (Rupy = money, Tara = insights, Pal = bookings, Ankur = growth) and placed
  out of the flow so it never adds height, and Ankur on the setup checklist (64px beside
  the heading on a phone; on desktop it fills the space under the heading). **Grow → Refer & earn** is the second exception (founder call
  2026-12-25): Ankur holds the link in the band, cheers when it is copied or sent, and breathes (`refer.css`, off with reduced
  motion); Pal, Tara and Rupy each own one step under it. Every other page keeps one mascot per screen. Never in
  a table or a list row. Never recolour or crop through the face.
- **Charts:** one hue (maroon-600); a second series or deduction is rose-500. Human labels
  ("Oct", "Mon", "9 am"), 11px minimum, every chart has a tooltip.
- **One fact, one place:** a task (verify KYC, confirm a booking) is asked for in one place on a
  page. A metric shows the number; the ask lives in the setup checklist or the bell.
- **Honest values:** when a figure isn't available, the value slot says so in a sentence
  ("Not tracked yet"), never a dash or a ₹0. Blocks that load show a skeleton, never an empty
  state, until their data has arrived.

## Before shipping any page, check
- [ ] Only tokens, no stray hexes or fonts
- [ ] Open the mega menu and scroll: nothing on the page shows over it
- [ ] At most one thread; no italic headline on a public page; at most two headline flows
- [ ] Open slots in soft rose/blush (`--status-open*`); marigold only as a rare highlight / attention
- [ ] All corners rounded per the radius scale
- [ ] Contrast ≥4.5:1 for body text (≥3:1 for large text), including text over hero decoration
- [ ] Maroon only for brand + actions (delete included); errors use `--danger*`; product section titles ink
- [ ] Focus ring visible on every interactive element (checkboxes and radios: underlined label, no ring)
- [ ] Official logo files used, untouched
- [ ] Visit is called what the customer calls it (appointment / session / booking)
- [ ] Dashboard: no text under 12px (charts 11px), no bordered cards, one band, one mascot per
  screen (Today and Refer & earn are the exceptions above)
