# Meeticulous Design System

Meeticulous is a scheduling and appointment-booking platform for professionals who sell their time: coaches, consultants and creators. Primary audiences are founders and small teams, sales and customer-success people, and agencies/consultants. This system is the foundation for the website, product UI, emails, social, decks and marketing.

**Direction: C · Loop & Slot** (chosen in round 1, see `Brand Exploration.dc.html`). A rounded calendar slot is the layout module, the ee thread connects things, the pink dot means *booked*, and heavy solid type sits against open monoline.

## Sources
- `meeticulous-logo-kit/` (local folder supplied by the user): wordmarks, ee mark, M monogram, camera+calendar icon, app icons, favicons, social/print/banner files, README with colours and logo rules. The originals are not modified; the files we use are copied into `assets/01-logo/` and `assets/06-favicon/` under the `mt-` naming scheme.
- Brand answers from the user: personality is warm & human, calm & focused, confident & bold. Fonts: a grotesque (primary), Poppins (secondary), Instrument Serif (script, used rarely).
- Note: the "Modernist" system attached to this project (square corners, red, Archivo) conflicts with the Meeticulous logo. We borrowed only its structural ideas: visible grid, strong 2px rules, flush-left type.

## Index
- `styles.css`: the single entry point (imports only).
- `tokens/`: `fonts` · `colors` · `typography` · `spacing` · `radius` · `elevation` · `stroke` · `motion` · `base`
- `components/`: `components.css` (class layer) plus React primitives:
  - actions: **Button**, **IconButton**
  - forms: **Input**, **Select**, **Checkbox**, **Radio**, **Switch**
  - display: **Card**, **Badge**, **Tag**, **Tooltip**
  - navigation: **Tabs**
  - feedback: **Dialog**, **Toast**
  - brand: **SlotCell**, **Logo**, **Thread**, **Illustration**, **Icon**
- `guidelines/`: foundation specimen cards (Colors, Type, Spacing, Brand).
- `assets/`: see Asset library below.
- `Brand Exploration.dc.html`: audit, opportunities, the three directions, and the comparison.
- `SKILL.md`: an agent-skill wrapper for use in Claude Code.

**Intentional additions** (no source component existed): Icon (Lucide wrapper), Logo/Thread/Illustration (asset wrappers so nobody redraws brand art), SlotCell (the core booking atom and layout module).

## Asset library (`assets/`)
Naming: `mt-<family>-<variant>-<tone|ground>.svg`
- `01-logo/` with `wordmark/`, `mark/` (ee, M monogram), `icon/` (camera+calendar, plus the small variant for sizes under 24px), `app/`
- `02-ee/` with `mt-ee-{color}` (the mark alone), `mt-ee-thread-{color}` (flat line → loop → flat line), `mt-ee-ribbon-{color}` (continuous loops)
- `03-patterns/` with seamless tiles: `loop` (one 62u period, tiles horizontally), `ee-scatter`, `camcal`, `slots`, `dots`, each as `-on-{maroon|blush|cream}`
- `04-illustrations/` with `mt-camcal-{tone}` and `mt-illo-{availability|group|reschedule|reminder|payment|live}-{light|dark}`
- `05-dividers/` with `mt-divider-tabs-{color}` (binder-tab rule)
- `06-favicon/` with the favicon set and `head-snippet.html`; `06-favicon/ee/` holds the ee app/favicon/badge set the site uses (tab, home screen, push), rasterised from `01-logo/app/mt-app-rounded-primary.svg` and `01-logo/mark/mt-ee-mark-white.svg`
- To add an asset, copy the nearest existing file, keep the 240×160 illustration grid and 6u stroke, and add both light and dark versions.

---

## CONTENT FUNDAMENTALS
- **Voice:** warm, calm, confident, like a well-organised friend who respects your time. Short sentences. Plain words.
- **Person:** speak to the user as *you*. Meeticulous is *we* only when owning a mistake or an action ("We'll send the reminder").
- **Casing:** sentence case everywhere, including headlines, buttons and nav. No Title Case and no ALL CAPS, except overlines (CSS-uppercased).
- **Headlines:** two-beat lines with a practical half and a human half: "Sell your time. *Keep your calm.*", "Every booking, beautifully kept.", "Booked, without the back-and-forth." The human half may take the Instrument Serif accent.
- **Buttons:** verb first, specific: "Get your booking link", "Add to calendar", "Reschedule". Avoid "Submit", "Click here" or "Learn more" on their own.
- **Product copy:** state facts and times: "Tue 14 Nov · 10:30–11:15 GMT · Paid £120". Use a middle dot (·) as the separator.
- **No emoji.** No exclamation marks in UI, at most one per marketing email.
- **Numbers:** use numerals ("3 slots open"), 24h or locale time, currency symbols.
- **Avoid:** "seamless", "revolutionary", "supercharge", "AI-powered" as an opener, and guilt-based nudges.

## VISUAL FOUNDATIONS
- **Colour:** maroon `#960D32` is the brand field and the primary action. Pink `#FF9FB0` is the *booked* dot and the accent on maroon. Rose `#E0506F` is the ee stroke and display-size accent (3.6:1 on cream, so never body text). Blush `#FFE4EA` is the light brand ground, cream `#FBF5F3` the page, and ink `#2B0A14` the text. Marigold `#F6C35A` is the *highlight / attention* accent (rare emphasis, never decoration); open time is soft rose/blush (`--status-open*`). Ramps live in `tokens/colors.css`; always use the semantic aliases (`--bg-*`, `--fg-*`, `--border-*`, `--status-*`).
- **Grounds:** at most two per layout: cream + maroon, or cream + blush. No gradients, no glass, no blur, no blobs.
- **Type:** Bricolage Grotesque 800 for display and headings, with tight negative tracking (−3% to −4.5%). Poppins 400/500/600 for body and UI. Instrument Serif italic is a rare accent: one phrase per layout, ×1.08 size, never in UI chrome.
- **The rule of contrast:** solid heavy type and fills against open monoline (thread, illustrations, slot outlines). Never make the thread solid or the type outlined.
- **Layout:** 12-column grid, 24 gutter, 80 margin (20 on mobile), 1280 container. Inside it, the **slot grid** (96px cells, 10px gap, 20px radius) structures pickers, dashboards and hero compositions. Headings and copy are flush left. Use a strong 2px ink rule between major document sections.
- **The thread:** one per layout, bleeding off an edge, behind content, never under body text, never rotated. Pink/white on maroon; rose/maroon on light grounds.
- **Backgrounds & textures:** flat colour by default. Pattern tiles go at low contrast (the tone-on-tone `-on-*` files) for social posts, email headers and empty states. Never put a pattern behind paragraphs.
- **Imagery:** warm, natural-light photography of real people at work (coaching calls, studios, desks). No stock handshakes. Photos can sit inside a camera-frame or slot-shaped crop with a 24px radius. Don't recolour photos.
- **Corner radii:** nothing is square. xs 6 (checkbox) · sm 10 · md 16 · input 8 (`--radius-input`: inputs and textareas are rectangles, retuned from 16 in PR #411) · lg 20 (slots, toasts) · xl 24 (cards) · 2xl 32 (dialogs) · pill (buttons, tags, badges). The radii come from the icon body (corner ≈ 18% of the short side).
- **Cards:** flat fills (white on cream, blush, maroon), 24px radius, no border by default. The outline variant uses a 2px `--border-1`. Shadows are reserved for overlays and hover lift.
- **Borders:** 2px is the UI default, 3px for selected or strong states, 1px hairlines only inside dense tables.
- **Shadows:** warm maroon-tinted `--shadow-sm/md/lg`; no grey shadows and no inner shadows.
- **Hover:** primary buttons darken one ramp step (600→700). Outline and ghost buttons get a pink-100 tint. Cards lift 2px with shadow-md. Links shift to rose-600.
- **Press:** one more step darker (→800) plus a 1px translateY. No shrink.
- **Focus:** a 3px rose ring (`--focus-ring`) on every interactive element. Never the browser blue.
- **Motion:** calm. Use `--ease-out` with 140–220ms durations for state changes, and fades plus small 4–8px translates. The thread may "draw" in once on hero load (stroke-dashoffset, 1200ms, `--ease-loop`). No bounces, no infinite loops. Respect `prefers-reduced-motion`.
- **Transparency:** only for the dialog overlay (`--bg-overlay`, ink at 48%).
- **Status logic:** booked = maroon cell + pink dot · open = soft rose/blush pill · busy = hatched neutral · selected = rose ring.
- **Community additions (2026-11):** `--text-micro` (11px, small-badge labels only) · `--badge-s` / `--avatar-s` / `--avatar-m` sizes · `.mt-badge--s` (20px) with `--official` (maroon) and `--ai` (ink) tones · `.mt-avatar` (40px, `--s` 32px; `--brand`, `--ink`, `--neutral` tones; initials or a cover `img`) · `.mt-input--textarea` + `.mt-input textarea` · `.mt-menu` / `.mt-menu__item` (floating list, shadow-lg) · `.mt-tab[aria-disabled=true]` (dimmed "soon" tab). Mirrored by hand in `client/src/styles/brand.css`.

## ICONOGRAPHY
- **UI icons:** [Lucide](https://lucide.dev), loaded from CDN (`lucide-static@0.460.0`) through the `Icon` component (CSS mask, inherits `currentColor`). Lucide's 2px round stroke at 24px matches the logo icon's stroke-to-body ratio (6u on 76u). *This is a substitution: the kit has no UI icon set.* Sizes 16/20/24/32. Use maroon or ink on light, white on maroon. Never mix with filled sets.
- **Brand symbol:** the camera+calendar icon (`assets/01-logo/icon/`) is the product/UI/favicon symbol. Use the `-small-` file under 24px.
- **Illustrations:** built from the icon's own parts (rounded body, binder tabs, lens triangle, pink dot) at a 6u stroke on a 240×160 grid. Each comes in light and dark. Spot use only: features, empty states, emails.
- **Dashboard nav glyphs** (`icons/dashboard/`, 2026-12): the host sidebar, rail and mobile tab bar use their own set in the illustration grammar: rounded bodies, 2px round stroke on 24px, blush-rose details, one pink dot only where the glyph shows something booked/live/now. Four variants: `-inactive` (neutral-500 / -300 / -400, idle rows), `-onbrand` (white, maroon-300, pink; the maroon active row), `-active` (maroon, illo blush-rose `#E9B8C2`, pink; light grounds such as the mobile tab bar) and `-locked` (neutral-300, Pro-gated). Inks are baked in, so they ship as PNGs: edit `gen-svg.mjs`, run it, then `export-png.js` (needs `sharp`).
- **The pink dot** is a status signal (booked/live), not decoration. Never use more than one decorative dot per composition.
- **No emoji, no unicode glyphs as icons** (except × in chips and toasts).

## Caveats
- Fonts are loaded from Google Fonts. If you have licensed or self-hosted files (especially if "grostreque" means a font other than Bricolage Grotesque), add `@font-face` rules in `tokens/fonts.css`.
- There is no product codebase or screenshots yet, so no UI kits or slide templates are included. Those are the next layer.
- **Community writing additions (2026-11):** `.mt-card--accepted` (success outline for an accepted answer) · `.mt-dialog--wide` · `.mt-field-foot` + `.mt-counter` (`--over` = past the limit) · `.mt-hint-row` · `.mt-photostrip` / `.mt-thumb` (`--busy` while uploading) / `.mt-thumb-add` · `.mt-toolbar` · `.mt-nudge` (blush notice line) · `.mt-rules` · `.mt-reasons` (radio grid) · `.mt-replybox` · `.mt-more` (anchor for an overflow `.mt-menu`) · `.mt-fab` (mobile "New post", fixed bottom-left so it clears the support-bot launcher at bottom-right). Mirrored by hand in `client/src/styles/brand.css`.
- **Community feed restyle (2026-11):** `.mt-card--feed` (the feed's own density — 20px padding, 18px radius, 1px hairline; a phone must show more than one post) · `.mt-post__name` / `__meta` / `__body` / `__more` / `__title` / `__chip` (the feed's whole type scale: three sizes, two weights) · `.mt-actionrow` + `.mt-actionrow__cell` (equal cells, hairline above and below; `--open` drops the lower rule) · `.mt-comment` / `__main` / `__actions` / `--gone` / `--accepted` / `.mt-comment-kids` (a reply is a row on the page ground, indented 28px, not a card inside a card) · `.mt-composer-inline` (+ `--open`, `__box`, `__tools`) — one pill at rest that grows its tools on focus. Accent discipline: maroon marks only what you can act on, so resting chips are hairline + `--fg-2`. Mirrored by hand in `client/src/styles/brand.css`.
- **Community type scale rollout (2026-11):** `.mt-overline` (the one ALL-CAPS style BRAND_RULES permits) joins `.mt-post__name` / `__meta` / `__body` / `__title` as the community's whole content scale, and the Tailwind palette gains `faint` (`--fg-3`, the lighter meta step) so nothing needs `text-ink/55` and friends. The community pages previously carried ~60 one-off sizes and ink opacities — `text-[10px]` through `text-[13px]`, `text-ink/40` through `/80` — which is what "ad hoc" looks like once you count it. Chrome (nav, tabs, buttons, inputs, dense dashboard rows) deliberately stays on the kit's `--text-body-s` / component sizing: a sidebar widget is allowed to run denser than a post, and inflating it to the feed's 15px would be applying the wrong surface's scale. Mirrored by hand in `client/src/styles/brand.css`.
- **Topic pills (2026-11):** `.mt-topic` + `.mt-topic--1` … `--8`, with `.mt-topic__n` for the count. Filled pills whose tone is hashed from the topic's own name, so a topic is the same colour on every surface and after every reload — colour as data, not decoration. All eight tones are existing tokens (maroon-600/800, rose-500, pink-400, marigold-400, green-600, blue-600, neutral-700) and every one clears 4.5:1 against its label. This is the single multicoloured surface in the system; red is deliberately excluded so no topic reads as an error state. Recorded in `BRAND_RULES.md`. Mirrored by hand in `client/src/styles/brand.css`.

- **Catalog category accents (2026-11):** `--mt-cat-{service,product,course,membership,offer}-{bg,fg}` — one bright hue per catalog kind, a light ground (`-bg`) under a vivid icon (`-fg`): service rose, product orange, course violet, membership emerald, offer amber. Each `fg` on its own `bg` clears 4.5:1. Colour is *data* here — it names the kind so a host scans the catalog by sight — not decoration. This EXTENDS the core palette beyond the brand bans (orange/violet/green), so it is strictly scoped to the catalog's category chips (list tile + editor heading) and never touches body, chrome or any non-category surface. Pending founder sign-off. Tailwind `cat-*-bg` / `cat-*-fg`. Mirrored by hand in `client/src/styles/brand.css`.
- **Mobile UI audit (2026-11-27):** disabled `.mt-btn` is now neutral (`--bg-sunken` fill, `--fg-disabled` label; outline/ghost keep their shape) instead of the brand fill at 45% opacity, which read as a live pale-pink button · `.mt-actionrow--open` (drops the lower rule where the card edge closes the row) · `.mt-identity--wrap` + `.mt-identity__collab` (an identity row with collaborators wraps instead of truncating the author) · `.mt-menu--up` (overflow menu opens upward near the bottom of the screen, clear of the tab bar) · `.mt-composer-inline__box:focus-within` uses `--border-brand`, the box's only focus cue. Mirrored by hand in `client/src/styles/brand.css`.
- **Rupy mascot palette (2026-12):** `--rupy-cream` (#FBF4EA) · `--rupy-brown` (#3A1E10) · `--rupy-orange` (#E8772E). The three colours of the Rupy mascot, for mascot-themed marketing surfaces only (first use: the `/compare/bookasloth-vs-meeticulous` price cards — brown fill, cream text, orange figure). Orange EXTENDS the palette beyond the brand bans, so it is scoped to mascot surfaces and never used for body, chrome, product UI or a CTA. Pending founder sign-off. Mirrored by hand in `client/src/styles/brand.css`.
- **ee clip (2026-12):** on the About gallery the ee mark, turned 90°, replaces the wooden pegs of the polaroid line (`PolaroidLineCarousel` `pegSrc` + `stringWidth`; maroon string at 5px, the clip's weight). The only place the ee is rotated; see `BRAND_RULES.md` › Signature elements.
- **Email tokens (sanctioned exception, 2026-12):** email clients ignore CSS custom properties, so email code cannot use `tokens/*.css` directly. `server/services/email/emailTokens.generated.js` is generated from `tokens/*.css` by `server/scripts/genEmailTokens.js` (every `var()` alias resolved) and is the ONLY email file allowed to contain hex values. Never edit it by hand: change the token, run `node scripts/genEmailTokens.js` from `server/`, commit both. Its font stacks are an email-only extension: webfont first (Apple Mail, iOS and Outlook for Mac load it), then `'Arial Black'` / `Arial` / `Georgia`, so Gmail and Outlook on Windows fall back to a heavy grotesk rather than Times. Email components live in `server/services/email/emailComponents.js`; the header carries ONE brand sign (inverse wordmark left or centred, or the ee thread alone bleeding off the top-right edge, never both). Email assets are PNGs rasterised from `assets/` (never redrawn) and served from `/images/email/ds/`. A `system` stack (no webfont) serves the plain cold-outreach layout. Guarded by `server/tests/unit/emailBrand.test.js` (hex ratchet in `email-brand-debt.json`, a per-template brand + deliverability checklist, frozen raw-`sendEmail` callers). Preview every template offline, with no DB and no sends: `node scripts/emailGallery.js [outDir]` from `server/`.
- **Focus ring contrast (2026-12):** `--focus-ring` is now a 2px cream gap + 3px SOLID rose ring (`0 0 0 2px var(--mt-cream), 0 0 0 5px var(--mt-rose)`). The old 40%-alpha rose measured 1.64:1, under the 3:1 non-text minimum. No single colour clears 3:1 on both cream and maroon, so the ring is two-tone: rose is 3.5:1 on cream, the cream gap 8.1:1 against a maroon fill. Mirrored by hand in `client/src/styles/brand.css`.

- **Dialog variants (2026-12-09):** `.mt-dialog-backdrop--sheet` + `.mt-dialog--sheet` dock a dialog to the bottom on phones; `.mt-dialog--popover` is a non-modal corner card on desktop (no backdrop). First used by the booking-alerts prompt (`client/src/components/common/PushPrompt.jsx`).

- **Member pass colourways (2026-12-11):** `tokens/pass.css` — 3 families (Groovy Pop, Mascot Squad, Stamp Club) × 4 colourways, applied with `data-pass="<family>-<colourway>"`; roles `--pass-bg/-fg/-sub`, `--pass-ee-bg/-ee-img` (official ink/white ee file), `--pass-pill-*`, `--pass-dot`, `--pass-av-*`, `--pass-price-*`, `--pass-det-*`, `--pass-rule/-edge`, `--pass-art-1..7`, Stamp Club `--pass-strip-*` / `--pass-slot-*`. Pass surfaces only (see BRAND_RULES). Mirrored by hand in `client/src/styles/pass-tokens.css`; AA held by `client/src/tests/passTokens.test.js`. Family/colourway names: `client/src/utils/passStyles.js` + `server/lib/passStyles.js`.

- **Sticky buy bar (2026-12-15):** `.mt-buybar` + `__price` / `__figure` / `__note` (`.is-hidden` slides it away). The price sits on line 1 and the qualifier is stacked under it as its own smaller, muted line, with no separator. Price + the page's ONE primary action pinned to the bottom of a buy page below 1024px, where the desktop sticky buy card is not shown. React: `client/src/components/common/StickyBuyBar.jsx` (`StickyBuyBar` + `useAnyInView`). Used by the course page and the digital product page. It is the membership tier page's pinned bar (`.mp-bar` in `client/src/styles/membership.css`) lifted into the kit; that page still runs its own copy and should move to `StickyBuyBar` in a follow-up. Rules: the page passes its own action element wired to exactly what its in-page CTA does (no checkout logic in the bar); it hides while that in-page CTA is on screen, so two identical buttons never show at once; for an owner it mirrors the in-page state (Start watching, Open the course folder) rather than selling again. While mounted it reserves its height as bottom padding on the app root (`#root`) (+ `env(safe-area-inset-bottom)`) so it never covers content; 70px tall so it sits under the 74px line a bottom-right floating dock rests on; z 40, below the header's mobile drawer and dialogs. Mirrored by hand in `client/src/styles/brand.css`.
