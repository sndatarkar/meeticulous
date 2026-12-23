# Guest pass folders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/user/memberships` shows the guest's memberships as passes inside folders (Free, Monthly, Yearly, and Past when needed) instead of a plain list.

**Architecture:** A pure model turns the existing `getMySubscriptions` response into folders. Two small components draw a folder and its open gallery, reusing the existing `MemberPass` card and the existing `useMembershipActions` buttons. No server or database change.

**Tech Stack:** React 18, Vite, Tailwind, plain CSS with design tokens, Vitest + Testing Library.

**Spec:** `designs/member-pass-cards/guest-wallet.html` (approved look) plus the founder rulings below, which win where they differ.

## Global Constraints

- Work only in this worktree, on branch `feat/guest-pass-folders`. Never switch branches, never push, never touch `main`.
- Read `design-system/BRAND_RULES.md` before UI work and check against it before finishing. Colours, radii, durations come from tokens (`--mt-*`, `--dur-*`, `--ease-out`, `--radius-*`). No raw hex in new files. No gradients, blur, glow, drop shadows on cards or folders, or bouncing.
- Reuse `components/membership/MemberPass.jsx` for every full card. Never redraw the ee: use official files under `/brand/ds/02-ee/`.
- Pass colours only through `data-pass="<family>-<colourway>"` tokens.
- Folders, in this order: **Free**, **Monthly**, **Yearly** always show; **Past** shows only when it holds a pass.
- With no memberships at all, the page keeps today's `GuestEmpty`.
- Copy: sentence case, plain words, no emoji. Nothing under 12px on the page.
- Every action a member has today must keep working: Change plan, Payment method, Cancel, Pay now, Keep membership, End now.
- Movement only uses `transform` and `opacity`, hover effects sit behind `@media (hover: hover) and (pointer: fine)`, and reduced motion gets no movement.
- Preserve existing behaviour elsewhere. Do not remove comments that explain business logic. No new dependency.
- Tests: `cd client && npx vitest run --maxWorkers=2 <files>`. Never run `npm run build` (its prerender step calls the live API and gets this computer's IP banned); use `npx vite build --outDir <scratch dir>`.

## Review Focus

- A paid membership ended early keeps a future `current_period_end`: the card must say "Ended", never "Ended 20 Jan 2027".
- A guest who left and rejoined the same host: the old row must not appear in Past beside the current one.
- A member on an old price: the card shows what they pay (`renewal_inr`), not the tier's price today.
- A failed payment inside a closed folder: the guest must see it, and be able to pay, without opening a folder.
- Cancelling the last pass in an open folder: the gallery closes cleanly and focus is not lost.

---

### Task 1: Folder model and honest pass text

**Files:**
- Create: `client/src/utils/passFolders.js`
- Modify: `client/src/utils/memberPass.js`
- Test: `client/src/utils/__tests__/passFolders.test.js`, `client/src/utils/__tests__/memberPass.test.js`

**Interfaces:**
- Consumes: `passView` from `utils/memberPass.js`; `billingView`, `rupees` from `utils/membershipPricing.js`. A subscription is `memberView` in `server/controllers/membershipController.js`.
- Produces:
  - `isLive(sub) => boolean` (status `active` or `past_due`)
  - `subPass(sub, now?) => view`, a `passView` result for that subscription
  - `passFolders(subs, now?) => Array<{ id: 'free'|'monthly'|'yearly'|'past', title, caption, badge, subs }>`

- [ ] **Step 1: Write failing tests for `passFolders`** covering:
  - live free tier → `free`; live paid with `billing_cadence` `monthly` or missing → `monthly`; `annual` → `yearly`; `canceled` and `expired` → `past`
  - `passFolders([])` returns ids `['free','monthly','yearly']`; `past` is present only when it has a subscription
  - an ended row is dropped when the same `host_id` has a live row; of several ended rows for one host only the newest by `started_at` stays
  - titles `Free`, `Monthly`, `Yearly`, `Past`; captions `Free for as long as you stay.`, `Billed every month.`, `Billed once a year.`, `Memberships that have ended.`
  - badge for a folder with no passes: `Empty`; `free`: `No expiry`; `past`: `Ended`; `monthly`/`yearly`: `Payment due` if any pass is `past_due`, else `Next: 11 Jan` using the earliest `current_period_end` among passes that are not `cancel_at_period_end`, else `Ends 11 Jan` using the earliest end date, else `Active`. Dates are Asia/Kolkata, `en-IN`, day and short month.
  - a row with `tier: null` or `host: null` does not throw and lands in a folder by status and cadence (`paid` true → its cadence, else `free`)
- [ ] **Step 2: Write failing tests for `subPass`**: price is `₹399/mo` when `renewal_inr` is 399 and the tier now costs 499; `₹4,990/yr` for a yearly row without `renewal_inr`; `Free` for a free tier; the member number and seat pass through; `tier: null` gives the title `Membership`.
- [ ] **Step 3: Write failing tests in `memberPass.test.js`**: an ended membership with `current_period_end` after `now` has `expiry` `Ended`; with a past date it stays `Ended <date>`; a `past_due` one now reads `Payment due` (update the old `Payment due · update in Razorpay` assertion, because Pay now sits beside the card).
- [ ] **Step 4: Run them and see them fail.**
- [ ] **Step 5: Implement.** `passView` gets the `now` it already accepts (drop the unused-var comment). `subPass` calls `passView` and then sets `price`. `membershipActions.jsx` has its own `priceOf` and `isLive`: move those two to `passFolders.js` and re-export or import them there, so there is one copy. Keep `priceOf` importable from `membershipActions.jsx`, because `MyMembership.jsx` uses it.
- [ ] **Step 6: Run the two test files plus `src/tests/MyMemberships.test.jsx`; all pass.**
- [ ] **Step 7: Commit** `feat(membership): sort a guest's memberships into folders`.

### Task 2: Folders and gallery on /user/memberships

**Files:**
- Create: `client/src/components/membership/PassFolder.jsx`, `client/src/components/membership/PassGallery.jsx`, `client/src/styles/passFolders.css`
- Modify: `client/src/pages/MyMemberships.jsx`, `client/src/pages/guest/membershipActions.jsx` (only if a button needs it), `client/src/dev/dashPreviewGuest.js`
- Test: `client/src/tests/MyMemberships.test.jsx`

**Interfaces:**
- Consumes: Task 1's `passFolders`, `subPass`; `useMembershipActions(reload) → { actions, dialog }`, `nextLine(sub)`; `MemberPass({ view, onDetails })`.
- Produces: `<PassFolder folder onOpen />` (`onOpen(folder.id, buttonElement)`); `<PassGallery folder origin actions onClose />`.

Look: follow `.folder-*`, `.peek-card`, `.gal-*` in the spec file, with these rulings:
- A folder is a real `<button>` named like `Open Monthly folder, 2 passes`. Back plate with a tab, up to 4 peeking mini cards (tier, host, price, on the pass's own colours via `data-pass`), solid front with badge, title and count.
- Grounds: Free white front; Monthly blush front on maroon back; Yearly ink front on maroon-dark back; Past neutral, with muted peeks. All text at least 4.5:1.
- The front carries the official thread file (`mt-ee-thread-rose.svg`, `-maroon` or `-pink`, by ground) as a decorative image behind the text. This is a founder-approved exception to "one thread per layout"; record it in `design-system/BRAND_RULES.md` under *ee thread* as "guest pass folders: one on each folder front (founder design 2026-12-11)".
- An empty folder is not a button: same shape, badge `Empty`, and `No passes yet`.
- Hover fans the peeks and tilts the front, 220ms `--ease-out`, no bounce. Touch and keyboard get no fan.
- Grid: 3 across from 981px (Past wraps to the next row), 2 from 641px, 1 below.
- Above the folders: one line, `3 active · next renewal 11 Jan 2027` (leave out the second part when nothing renews). Drop the design's "yearly savings", footer links and dark mode.
- One notice card per `past_due` membership above the folders, in the Kept notice style: `Your payment to <host> did not go through.` and its Pay now button.

Gallery:
- Portal to `document.body`, `role="dialog"`, `aria-modal`, labelled by its title (`Monthly memberships`), z-index below `ConfirmSheet`'s 110. Solid ink scrim. Page behind does not scroll. Focus moves to Close, Tab stays inside, and focus returns to the folder on close.
- Each pass is a full `MemberPass`; Details goes to `/user/memberships/<username>` (no Details without a username). Under the card: `nextLine(sub)` when it says something the card does not (scheduled change, failed payment), then `actions(sub)` styled to be readable on the scrim. A Past pass gets one button, `Join again`, to `/<username>/membership`, and its card is muted without dropping text below 4.5:1.
- Cards fly out of the clicked folder and back in, staggered at most 48ms, each at most 360ms, using CSS transitions or WAAPI. Reduced motion or keyboard opening: no flight.
- Closes with Close, Esc, a click outside a card, or by dragging down. A mouse drags any card; on touch, only the header bar drags, so the list still scrolls. Close past 110px or on a quick flick (velocity over 0.11 px/ms); otherwise it settles back. A press on a button or link never starts a drag, and a finished drag never fires a click.
- While `ConfirmSheet` is open, Esc closes only that sheet. After a reload the gallery shows the fresh data; if its folder is now empty it closes.

- [ ] **Step 1: Rewrite `MyMemberships.test.jsx`** so every existing behaviour is reached by opening the folder first, keeping all present assertions about actions, and add:
  - three folders by default, no Past; an ended membership adds Past with `Join again` linking to `/snd/membership`
  - an empty folder is not a button
  - opening shows a dialog named `Monthly memberships`; Esc closes it and focus is back on the folder button
  - `past_due` shows `Pay now` before any folder is opened
  - cancelling the only pass in a folder, then reloading with none there, closes the dialog
  - Esc with the confirm sheet open leaves the gallery open
  - `scheduled_change` text shows in the gallery
  - no memberships: `No memberships yet`
- [ ] **Step 2: Run it and see the new tests fail.**
- [ ] **Step 3: Implement the components, the CSS and the page.** Keep `LibraryHead`, `KeptError`, the loading block and `useRegisterRefresh`.
- [ ] **Step 4: Extend the preview data** so `dashPreviewGuest.js` covers all three pass families, a numbered and seated pass, a scheduled change, `past_due`, cancelling, free, yearly, and one ended pass, with distinct hosts.
- [ ] **Step 5: Run** `src/tests/MyMemberships.test.jsx`, `src/tests/brandDebt.test.js`, `src/tests/passTokens.test.js`, `src/components/membership`; all pass. Do not raise a brand-debt number.
- [ ] **Step 6: Commit** `feat(membership): show a guest's memberships as passes in folders`.

### Task 3: The pass on the membership's own page, docs and design files

**Files:**
- Modify: `client/src/pages/MyMembership.jsx`, `docs/feature-map.md`, `docs/CHANGELOG.md`, `docs/help/joining-and-cancelling-a-membership.md`
- Already copied into the tree, commit as they are: `designs/member-pass-cards/*.html`
- Test: the existing test file that covers `MyMembership.jsx`, or `client/src/tests/MyMembership.test.jsx` if none does

**Interfaces:**
- Consumes: Task 1's `subPass(sub)`; `MemberPass`.

- [ ] **Step 1: Write failing tests**: `/user/memberships/snd` shows the article named `<tier> member pass, <host>`; rows `Pass ID` and `Seat` appear only when present; the actions are unchanged; an ended membership still shows `Join again`.
- [ ] **Step 2: Implement.** The pass sits beside the first card from 1024px (at most 420px wide) and above it on smaller screens. No Details button on it. Keep the existing rows; add `Pass ID` (`pass_id`) and `Seat` (`Seat 07 of 50`, from the pass view).
- [ ] **Step 3: Docs.** `feature-map.md`: name the new files beside the membership entries. `CHANGELOG.md`: one line in the unreleased section, following its conventions. Help article: say memberships are in folders, what Past holds, and where Cancel and Pay now are; correct any step that describes the old list.
- [ ] **Step 4: Run the full client suite once**, `npx vitest run --maxWorkers=2`, and `npx vite build --outDir <scratch dir>`. Report failures that also exist on the base commit separately.
- [ ] **Step 5: Commit** `feat(membership): show the pass on a membership's own page` and `docs(membership): guest pass folders`.
