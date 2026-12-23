# The Collective, release 2: opening

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Test first for every task.

**Goal:** a visitor can compare four tiers, see what is ready and what is coming, join, and manage the membership alone.

**Architecture:** benefits are data on each tier. One pure library decides what a tier holds, what is inherited, and whether it may be sold; the server, the storefront table and the FAQ all read it. The new page sits behind the flag `membership_storefront_v2`.

**Tech Stack:** Express 4, Supabase, Jest; React 18, Vite, Vitest; the notification engine for email.

**Spec:** `docs/superpowers/specs/2026-12-23-the-collective-design.md`, section "Release 2"

## Global constraints

- Prices: Explorer free, Insider ₹99 / ₹990, Pro ₹499 / ₹4,990, Inner Circle ₹999 / ₹9,990.
- A benefit says "Coming" until the founder marks it active. No dates, counts or quotes that are not real.
- A paid tier with no active benefit of its own cannot be bought. Hosts who use only the old text perks are not affected.
- No code checks a tier by name.
- Migrations are files only until the founder approves each live change. Code must work before they are applied.
- Emails live in `config/emailTemplates.js`. Transactional; no marketing consent is taken on joining.

## Review focus

1. A host with only old text perks: page, checkout and joins look and work as before.
2. An archived tier still gives its members their benefits.
3. Someone opens checkout for a tier marked "Opening soon" by typing the address.
4. The benefits column is missing (migration not applied).
5. A repeated webhook must not send a second welcome or receipt.

## Tasks

1. **Benefits and entitlements.** `server/lib/membershipBenefits.js` (`cleanBenefits`, `tiersUpTo`, `entitlementsOf`, `canSell`), `server/services/membershipEntitlements.js` (`entitlementsFor({ hostId, viewerId })`), migration `v3.273`: `tiers.benefits`, `programs.tagline`, `programs.faqs`, `subscriptions.terms_version` and `terms_accepted_at`, the flag row.
2. **Server wiring.** Tier and programme writes accept the new fields; the public page data returns `benefits` and `opening_soon`; `/subscribe` refuses a tier that cannot be sold; terms acceptance is stored.
3. **Host editor.** Benefit rows with text, active/coming, note and entitlement; programme tagline and questions; four-tier copy.
4. **Storefront.** Page-wide monthly/yearly switch, comparison table (tier picker on phones), billing explained, FAQ, terms, contact. Search-engine page carries both prices.
5. **Checkout.** Terms acceptance with renewal price and date.
6. **Member page** `/user/memberships/:host`: overview, benefits, latest posts, billing.
7. **Receipts.** List and page from `membership_charges`, marked "payment receipt, not a tax invoice".
8. **Emails.** Welcome, confirmed with receipt, renewal reminder, plan changed, cancelled, ended. Renewed and payment failed exist.
9. **Terms text** for all memberships, for the founder to approve.
10. **Tier setup script** `server/scripts/setupCollective.js`, dry run by default; run on live only on the founder's word.
11. **Docs, full tests, review, PR.** Includes recording v3.272 as applied.

## Needed from the founder before opening

- Approve the membership terms.
- Publish one post for each paid tier and set the first session dates, then mark those benefits active.
- Say yes to: applying v3.273, running the tier script, cancelling the ₹1 test mandate, turning the flag on.
