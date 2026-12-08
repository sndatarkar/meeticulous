<!--
  Keep the title as a conventional commit: feat/fix/perf(scope): subject.
  Only feat/fix/perf auto-announce in the community. docs/test/chore/ci/deps stay silent.
-->

## What & why

<!-- What changed and why. For reviewers. -->

## Design (UI changes only — delete if none)

<!--
  design-system/BRAND_RULES.md, "Before shipping any page, check". CI already fails
  new hard-coded colours/fonts/radii/shadows (client/src/tests/brandDebt.test.js);
  these are the calls a test can't make. Add a screenshot.
-->

- [ ] Only tokens and kit components (`.mt-btn`, `.mt-card`, …), no stray hexes or fonts
- [ ] At most one thread or band in view, at most one serif phrase; marigold only on open slots
- [ ] Every corner on the radius scale; official logo / ee / illustrations untouched
- [ ] Contrast ≥ 4.5:1 for body text; focus ring visible on every interactive element
- [ ] Dashboard: no text under 12px, no bordered cards, one mascot per screen

## Community

<!--
  One or two plain lines about what this means FOR USERS (hosts/guests) — not the dev title.
  Tithi writes the community note from THIS, in her voice. Lead with the user benefit.
  Leave it empty on a feat/fix/perf and Tithi writes from the PR title/body instead.
  Write `Community: SKIP` to post nothing. A chore with a Community: line WILL announce.

  Example:  Community: Booking confirmations are near-instant now — no more 8-second wait.
-->

Community:
