---
name: release-test-plan
description: "Writes the testing team's document for a Meeticulous release: every PR that just reached main, turned into test cases with a Result dropdown, as a shareable Claude doc. Runs as the last step of ship-release after a successful deploy. Also use when the founder says /release-test-plan, 'make the test document', 'testing report for the last merge' or 'what should the team test'."
trigger: /release-test-plan
---

# /release-test-plan: one test document per release

Input: a merged release → main PR (default: the newest one). Output: one private Claude doc the
founder shares with the testing team. Example to match in shape and tone (2026-12-17, PR #757, 83 tests):
https://claude.ai/artifact/PTPpJZSRJM77rwYfeAKrBF

Readers are testers, not developers: plain words, no code, file or table names outside the PR table.

## Rules
- **Only after the release is really live.** Render must serve the merge commit (when `server/`
  changed) and Vercel must be `READY`. A failed ship gets no document: testers would test the old site.
- **Every PR appears in the closing table**, even with "None" under Tests. None is dropped silently.
- **A PR description is a claim, not proof.** Check the expected result against the code on
  `origin/main` or the live site before writing it down. Later PRs in the same ship often change what
  an earlier one describes: write the final behaviour only.
- **Read-only.** Never book, pay, publish, hide, pin or change a setting while preparing. Never sign
  anyone out of the browser.
- **The doc gets shared.** No secrets, tokens, env names, guest details, or how a security hole could
  be used. For a security fix, test that the normal behaviour still works.
- Never invent a result. Every Result starts at "Not tested".

## 1. Find what shipped
From the repo root (leave the number out for the newest release):
```bash
node .claude/skills/release-test-plan/release-prs.mjs <release PR> "<scratchpad>/prs.txt"
```
It prints every PR in the merge and saves their descriptions. Read all of them in full. It marks PRs the
release PR body forgot: they count too. If the main checkout is too old to have the script, run it from
`~/.claude/skills/release-test-plan/`, still from the repo root.

Nothing a person can see or use in the whole ship (docs, tests or CI only) → say so in one line and stop.
No document.

## 2. Check before you write
- **Switches:** read `feature_flags` on the live DB (read-only, `SUPABASE_ACCESS_TOKEN` in `server/.env`,
  Management API with `read_only: true`) for each flag a PR names. OFF → it goes under "Not bugs", not
  in a test. A Render env switch: ask the Render API for that one key only.
- **Exact words:** take button, filter and message text from the code on `origin/main`.
- **Samples:** run every sample search or address on the live site first, with `log=0` on the Explore
  API so it does not count as a guest search. Use only samples that gave the expected result.
- **Each PR's "Not tested", "Known limits" and "Not checked" lines** are the best source of tests. Put
  them high in the order (real phones, usually).
- **Not-bugs list:** work it out fresh each time. Do not copy it from the last document.

## 3. Write the document
Use the docs connector (`anthropic-skills:docs`; follow its guide). Look for a document for this release
first (artifact list, the title below) and update that one rather than making a second.

Title: `Test plan: <D Month YYYY> release`. A second ship on the same day adds `(PR #N)`.
Sections, in this order. Leave out a section with nothing in it, except the starred ones:

1. **What shipped\*** : one or two sentences with the main change, the number of tests, and the order to
   test in: biggest or riskiest first.
2. **Before you start\*** : live site warning. Do not pay (stop when the Razorpay window opens). Book only
   with the team's own test host. Start test names with "QA" and clean up after. Never put customer
   details in a report. Then a table of accounts and devices needed.
3. **One section per area that changed**, ordered as in section 1. Admin tools last, with "undo every
   change".
4. **Core booking checks\*** : guest sign-in, host sign-in, free booking with your own test host, paid
   booking up to the Razorpay window with the amount matching. Always included, whatever shipped.
5. **Not bugs: do not report these** : switched-off features, known issues, leftover test listings.
6. **Reporting a bug\*** : address, device and width, signed in as whom, what happened, screenshot, time.
   Wrong amounts, someone else's details, failed bookings or dead pages → the founder at once.
7. **Every pull request and where it is tested\*** : `PR | What changed | Tests`.

Test tables have five columns: `ID | What to do | What should happen | Result | Notes`.
- ID = area letter + number (E1, M1, K1), never reused in the document.
- One thing to do and one clear result per row. Give exact text to type and exact addresses.
- Result = a dropdown made once for the document: Not tested, Pass, Fail, Blocked.
- Say when a row is only for a computer, an Android phone or an iPhone.
- Size follows the ship: about 1 to 4 tests for a visible PR, none for a background one.

No docs connector in this session → write the same content to
`docs/test-plans/<YYYY-MM-DD>-release.md`, leave it uncommitted, and say it still has to be turned into a doc.

## 4. Check it
- Every PR from step 1 is in the closing table, and every test ID there exists.
- The test count in section 1 matches the rows.
- No `pending` block is left in the document.

## 5. Hand over
One short message: the link, the number of tests and PRs, what the team needs (accounts, phones), and
anything you found wrong on the live site while checking. Say plainly that the tests have not been run.
The document is private: the founder shares it, with edit access so testers can mark results. Never send
it to anyone yourself.
