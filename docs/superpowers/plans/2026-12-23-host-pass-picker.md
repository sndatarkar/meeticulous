# Host pass picker and admin view Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A host picks the pass style for their membership and a colour for each tier until someone joins, and admins can see every host's membership and passes.

**Architecture:** The server already stores `pass_family` (program) and `pass_colourway` (tier) and validates them. This adds a lock the server enforces and reports, a picker in the two host forms, and one read-only admin endpoint and page. No migration.

**Tech Stack:** Node, Express 4, Supabase JS, Jest; React 18, Vite, Tailwind, Vitest.

**Spec:** the founder rulings in Global Constraints (2026-12-11 and 2026-12-23). There is no separate spec file.

## Global Constraints

- Work only in this worktree, on branch `feat/host-pass-picker`. Never switch branches, never push, never touch `main`. Never start a local server against the live database, and never write to it.
- One pass family per host program: Groovy Pop, Mascot Squad, Stamp Club. One colourway per tier, from that family's four.
- **Lock (founder, 2026-12-23): the style can change until the first member joins, so a member's card never changes.** The family locks once anyone has ever joined the host's membership. A tier's colour locks once anyone has ever held that tier or is approved to move to it. "Ever" includes ended memberships, because guests keep those cards in their Past folder. A new tier can still be given a colour while the family is locked.
- The server enforces the lock; the client only reflects it. If the server cannot count members it refuses the change and changes nothing.
- Saving anything else on a locked program or tier must keep working.
- Admin is **view only**: no edits, no revenue, no member names. Permission `professionals.view`.
- Read `design-system/BRAND_RULES.md` before UI work. Tokens only, no raw hex. Pass colours only through `data-pass`. Choices are tiles (buttons with `aria-pressed`), not radios with boxes round them. Sentence case, plain words, no emoji.
- Do not rename routes, columns or API fields. Do not remove comments that explain business logic. No new dependency.
- Tests: `cd server && npx jest <files>`; `cd client && npx vitest run --maxWorkers=2 <files>`. Never run `npm run build` (its prerender step calls the live API and gets this computer's IP banned); use `npx vite build --outDir <scratch dir>`.

## Review Focus

- A member joins while the host has the editor open: saving returns a clear message, and nothing else in that save is half applied.
- A tier whose stored colour is empty (drawn by its position): saving other fields must not trip the lock.
- An older saved form draft holds a colour from before the lock: it must not be sent.
- More than 1,000 memberships: admin counts stay right, because Supabase returns at most 1,000 rows a request.
- A program with no tiers, or a host whose profile is missing: the admin page still renders.

---

### Task 1: Server lock

**Files:**
- Modify: `server/controllers/membershipController.js`
- Test: the existing Jest file(s) that cover `upsertProgram` / `updateTier` (find with `grep -rl "upsertProgram\|updateTier" server/tests`), else `server/tests/unit/membershipPassStyleLock.test.js`

**Interfaces:**
- Produces, in `GET /api/memberships/mine`: `style_lock: { family: boolean, tiers: string[] }` (ids of tiers whose colour is locked). `null` when it could not be read.
- Produces: `409 { message, style_locked: true }` from `POST /api/memberships` and `PUT /api/memberships/tiers/:id`; `503 { message }` when the count cannot be read.

- [ ] **Step 1: Write failing tests**:
  - changing `pass_family` with no subscriptions saves; with one, even `canceled`, returns 409 `Your pass style is locked because someone has joined.` and writes nothing
  - sending the same `pass_family` as stored on a locked program saves; leaving it out saves
  - a program with no stored family counts as `groovy`: sending `groovy` is not a change
  - changing `pass_colourway` on a tier someone has held returns 409 `This tier's colour is locked because someone has joined it.` and writes nothing, including the other fields in the same request
  - the same for a tier named in another row's `pending_tier_id`
  - sending the stored colour, or leaving it out, saves; a tier nobody has held can change colour while the family is locked; creating a tier with a colour works while the family is locked
  - a failed count returns 503 `Couldn't check who has joined. Nothing was changed; please try again.`
  - `getMyMembership` returns `style_lock`; a failed count gives `null` and the rest of the response is unchanged
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Count only when the value really changes, so ordinary saves cost no extra query. Follow the pattern `deleteTier` uses for counts, unreadable counts, and a missing `pending_tier_id` column (v3.272). Creating a program for the first time has nothing to lock.
- [ ] **Step 4: Run the membership tests in `server/tests`; all pass.**
- [ ] **Step 5: Commit** `feat(membership): lock the pass style once someone joins`.

### Task 2: Host picker

**Files:**
- Create: `client/src/components/membership/PassStylePicker.jsx`
- Modify: `client/src/utils/passStyles.js`, `client/src/pages/Memberships.jsx`, `client/src/pages/catalog/TierEditor.jsx`, `client/src/dev/dashPreviewCatalog.js`
- Test: `client/src/tests/catalogDrafts.test.jsx`, `client/src/tests/MembershipsPublish.test.jsx` or a new `client/src/tests/PassStylePicker.test.jsx`

**Interfaces:**
- Consumes: `style_lock` from `getMyMembership()` (Task 1).
- Produces: `colourwayName(id) => string` (`vip` → `VIP`, else first letter capital); `<FamilyPicker value onChange locked />`; `<ColourPicker family value onChange locked usedBy />` where `usedBy` is `{ [colourway]: tierName }`.

Rulings:
- Tiles show the real pass art (`PassArt`, and the mascot image for Mascot Squad) on `data-pass` colours, with the name under it. Selected: 3px maroon edge, a check, and `aria-pressed="true"`.
- **Family** goes in the program form in `Memberships.jsx` (both when creating a program and in Manage program), labelled `Pass style`, hint `Every tier's pass uses this style. You can change it until someone joins.` It is part of the same form state, draft and Save as the name.
- **Colour** goes in `TierEditor.jsx` above the name, labelled `Pass colour`, for new and existing tiers, and drives the live preview. All four colours of the family are offered. One used by another open tier can still be picked and says `Also on <tier>`. A new tier starts on the colour it gets today; if every colour is taken, on the first one.
- Locked: the tiles are replaced by the chosen one, not clickable, with `Locked, because someone has joined. Members keep the card they joined with.` Treat `style_lock: null` or missing as locked for existing programs and tiers.
- On edit, send `pass_colourway` and `pass_family` only when the host changed them; `catalogDrafts.test.jsx` already asserts an unchanged edit does not send the colour. A locked tier or program never sends a value restored from a draft.
- On a 409 with `style_locked`, show the server's message, reload the lock, and put the saved style back; keep everything else the host typed.
- Do not add the picker to the old non-`kept` layout at the bottom of `Memberships.jsx`.

- [ ] **Step 1: Write failing tests** for: picking a family and saving sends it; an untouched save does not; picking a colour changes the preview's `data-pass` and is sent; a locked tier shows the lock text, no colour buttons, and does not send a colour even with a restored draft holding another one; `Also on Pro` shows and that colour can still be picked; a `style_locked` 409 keeps the typed name and shows the message.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement**, and give the preview data a `style_lock` with one locked tier.
- [ ] **Step 4: Run** the changed tests plus `src/tests/brandDebt.test.js` and `src/tests/passTokens.test.js`; all pass without raising a brand-debt number.
- [ ] **Step 5: Commit** `feat(membership): let hosts pick their pass style and tier colours`.

### Task 3: View-only admin page and docs

**Files:**
- Create: `server/controllers/membershipAdminController.js`, `client/src/pages/admin/AdminMemberships.jsx`
- Modify: `server/routes/adminRoutes.js`, `client/src/services/api.js`, `client/src/App.jsx`, `client/src/components/admin/adminNav.js`, `docs/feature-map.md`, `docs/CHANGELOG.md`, `docs/help/running-paid-memberships.md`
- Test: `server/tests/unit/membershipAdminController.test.js`, `client/src/pages/admin/__tests__/AdminMemberships.test.jsx`

**Interfaces:**
- Produces: `GET /api/admin/memberships`, `requireAdmin('professionals.view')` → `{ programs: [{ id, name, status, pass_family, host: { id, name, username, avatar_url } | null, members, tiers: [{ id, name, type, status, position, price_inr, price_inr_yearly, pass_colourway, max_members, members, past_members }] }] }`. `members` counts `active` + `past_due`; `past_members` counts `canceled` + `expired`. Programs sorted by `members`, highest first, then name; tiers by `position`.
- Produces: `adminGetMemberships()` in `api.js`; route `/admin/memberships`; nav leaf `Memberships` in the Operations area after Services, `perm: 'professionals.view'`.

- [ ] **Step 1: Write failing server tests**: counts per tier and per program; more than 1,000 subscription rows are all counted (page with `.range()` in a stable order); a missing table gives `{ programs: [] }`; a failed read is an error, not zeros; no member id, email or phone appears in the response; the route refuses a token without `professionals.view`.
- [ ] **Step 2: Implement the endpoint.** Read only the columns needed (`tier_id, status` for subscriptions).
- [ ] **Step 3: Write failing page tests**: a program shows its host, status, member count and one pass per tier with the right `data-pass`; a full tier shows `50 of 50 seats`; an uncapped one shows `12 members`; draft and archived tiers are labelled; a search box filters by host or program name; empty, error (with retry) and loading states; no button that edits.
- [ ] **Step 4: Implement the page** with the shared admin primitives (`PageHeader`, `Card`, `components/admin/ui`) so the open admin restyle, PR 888, carries over. Do not edit those primitives. Each tier is a `MemberPass` through `passView`, without a Details button, followed by status and seats. The host name links to their Host 360 page if that route takes an id.
- [ ] **Step 5: Docs.** `feature-map.md`: the picker, the lock and the admin page. `CHANGELOG.md`: lines in the unreleased section, following its conventions. Help article: how to choose a pass style and colour, and when they lock.
- [ ] **Step 6: Run** the full server suite once, the full client suite once (`npx vitest run --maxWorkers=2`), and `npx vite build --outDir <scratch dir>`. Report failures that also exist on the base commit separately.
- [ ] **Step 7: Commit** `feat(admin): view every host's membership and passes` and `docs(membership): pass style picker and admin view`.
