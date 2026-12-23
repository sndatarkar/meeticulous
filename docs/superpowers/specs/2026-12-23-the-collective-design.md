# The Collective: releases 1 and 2

Status: draft, waiting for founder approval. Branch `feat/collective-launch`, PRs to `release/2026-12`.

## Why

/sndatarkar sells a real membership, run by its host and powered by Meeticulous. A visitor must be able to find it, join, pay, get what was promised, and change or cancel it without help. The same parts must work for any other host.

The acceptance test is one complete customer journey, not a page.

## Decided by the founder

- Four tiers: Explorer free, Insider ₹99 / ₹990, Pro ₹499 / ₹4,990, Inner Circle ₹999 / ₹9,990. Name "The Collective", tagline "A community for curious minds."
- Paid tiers open now, meaning as soon as releases 1 and 2 are live. They do not wait for the new Razorpay account.
- Order: 1 fixes, 2 The Collective opens, 3 library and discounts, 4 events, 5 admin and analytics, 6 directory and games.
- In the first month the founder will deliver members-only posts, templates and playbooks, a live workshop and Q&A, and the Inner Circle sessions.
- No benefit is claimed before it exists. No fake scarcity, testimonials or member counts.

Everything else below is a proposal from the builder's side.

## Goals

1. Paid access starts only after a verified payment.
2. Every plan change keeps billing alive and never bills twice.
3. Members-only content reaches members only, on every path.
4. One storefront that says what is active and what is coming.
5. A member can upgrade, downgrade, switch cycle, cancel, undo a cancel and change payment method alone.

## Not in these two releases

Product and course access by tier, consultation discounts, scheduled posts, events with seats, admin member tools, grants, coupons, newsletter sending, analytics, directory, games. They are releases 3 to 6. The page shows them as "Coming", with no date unless the founder gives one.

## Approaches

**Base.** Extend the current membership code. A second subscription engine was ruled out by the brief and by the repo rules.

**Plan changes.** Razorpay cannot change a UPI subscription, so every change needs a new mandate the member approves.

| Way | How | Trade-off |
|---|---|---|
| A. New mandate with the difference charged on approval (picked) | One checkout. The difference is charged now and the full price starts at the current period end | Keeps today's "pay the difference" promise and renewal date. The UPI approval with an upfront amount must be proven in test checkout |
| B. New mandate, unused value becomes free days | How host Pro plans switch today | No money taken before higher access starts, and the renewal date moves |
| C. Separate payment, then a second approval | Two checkouts | Members can stop halfway |

Pick: A. If UPI refuses the upfront amount, the fallback is C in a safe order: the member first approves the new mandate, which starts at period end, then pays the difference. If they stop after the first step, the change simply happens at period end. B is not used, because it gives higher access before payment. Razorpay's test API accepted the subscription in A on 2026-12-23 and issued the upfront invoice. The checkout itself is not proven yet; it is the first build task.

## Release 1: safe money and access

### One change function

`startPlanChange({ member, host, tier, cadence, reason })` covers these actions:

| Action | When it applies | Charged on approval |
|---|---|---|
| Upgrade, same cycle | At once, after the payment is verified | (new price - old price) x days left / days in cycle, at least ₹1 |
| Tier and cycle together | At period end. The page also offers the upgrade now on the current cycle | Nothing |
| Downgrade to a paid tier | At period end | Nothing |
| Monthly to yearly, or back | At period end | Nothing |
| Undo a cancel | At period end, same tier | Nothing |
| New payment method | At period end, same tier | Nothing |

The upgrade formula replaces the one in `quoteUpgrade`, which credits the old tier against a full new price although the new price is charged again at renewal. The published refund policy already promises the difference for the days left, so the code moves to the policy.

Rules:
- Approval is detected by the browser return, `payment.captured` and the reconciler. The `subscription.authenticated` webhook is handled too, and must be switched on in Razorpay.
- The old mandate is cancelled only after the new one is approved. An abandoned checkout changes nothing.
- The subscription row stores the pending change: tier, cycle, new subscription id. Only one can be pending. Starting another cancels the earlier unapproved one.
- For a period-end change, the member keeps the current tier until the first charge of the new mandate succeeds.
- If that first charge fails, the usual 3 days of grace apply to the old tier, then access ends.
- Every step can run twice without a second effect: from the browser, the webhook or the reconciler.
- A past-due member uses "new payment method", which starts at once and charges the full price.

### Access

- First payment: access needs a captured payment. An approved mandate alone shows "Confirming payment".
- Cancel at period end stays the default. "Cancel now" ends access at once, says plainly that no refund is automatic, and needs a second confirmation.
- When paid access ends, for any reason except a ban, the member moves to the free tier if the host has one.
- Refunded in full: access ends at once (unchanged).

- A `subscription.cancelled` webhook for a mandate we replaced or closed early must not end time already paid for. Access runs to the stored period end. Refunds and "cancel now" end access directly.
- `membership_purchase` off stops new joins and changes. A payment already taken can always be finished.

### Tier safety

- A tier with any subscription row, or any post tied to it, cannot be deleted. It can be archived: hidden from new members, unchanged for current ones. The app refuses it, and the database rule on subscriptions changes from cascade to no action, so deleting a whole host account still works.
- Archived tiers do not count toward the tier limit.

### Reconciler

Hourly, beside the Pro one. It checks memberships near or past period end, and those with a pending change, against Razorpay, then applies the same functions as the webhook. It alerts the admin when a member has two live mandates.

### Members-only content

One entitlement check used by: reading, comments, likes, votes, profile activity, search-engine pages, structured data, sitemap, mentions and mention emails. Locked posts return title, teaser and tier only. With no written teaser they say "Members-only post", never the body. New-post notices reach every entitled member, in batches.

Images on gated posts move to a private bucket and are served by short-lived signed links after the check. Existing gated images are moved by a script that has a dry run.

### MRR

Yearly price divided by 12. Members set to cancel are shown separately.

## Release 2: The Collective opens

### Tiers

Edit the live programme in place, so the one free member keeps their membership and number.

| Now | Becomes |
|---|---|
| Friends (free) | Explorer |
| Premium ₹499 / ₹4,990 | Pro, same price |
| Founding ₹1,499, 0 members | Inner Circle ₹999 / ₹9,990, no 25-seat cap |
| Live payment test ₹1 | Archived. Its test mandate is cancelled first |
| New | Insider ₹99 / ₹990 |

A script with a dry run does this. It clears cached Razorpay plan ids, so a renamed tier does not show its old name at payment. It runs on live only when the founder says so.

### Benefits and entitlements

- Each tier gets structured benefits: text, status (`active` or `coming`), optional limit note, optional entitlement key. The old text list stays for hosts who use it.
- Keys live in one server registry, for example `newsletter_insider`, `resource_vault_full`, `monthly_workshop`, `priority_booking`.
- One resolver answers "what can this member use with this host". It reads the current tier and the same access rule as posts. Higher tiers inherit lower ones.
- Grants, add-ons and event rules plug into this resolver in later releases. No code checks a tier by name.

### What is active on opening day

| Tier | Active | Coming |
|---|---|---|
| Explorer | Public articles, free tools, public discussions, product and launch announcements | Selected public events |
| Insider | Exclusive articles and updates, weekly discoveries post, monthly discussion, member polls | Members' newsletter by email, resource library, early registration, launch access, discounts |
| Pro | Templates and playbooks shared in Pro posts, monthly workshop and Q&A, Pro discussions | Full vault, AI prompts library, challenges, games, directory, networking, tool benefits, 10% consultation discount |
| Inner Circle | Monthly mastermind, hot seat, founder's letter, behind-the-scenes posts, group feedback in sessions | Private group space, beta access, networking events, collaboration, priority booking, 20% discount, spotlight |

Until release 4, session dates and joining links are posted to the right tier. A session benefit goes active only when its first date is set. A content benefit goes active only when its first post is published. The founder switches each one in the tier editor.

Limit notes shown beside benefits: sessions are group sessions; one of each per month; hot-seat places are limited and chosen from requests; no unlimited personal support.

Launch gate: a paid tier goes on sale only when it has at least one active benefit that the tier below does not have. Until then its card says "Opening soon".

### Storefront: /sndatarkar/membership

```
THE COLLECTIVE
A community for curious minds.
By S. Datarkar. Powered by Meeticulous.      [ Monthly | Yearly ]

[Explorer] [Insider] [Pro] [Inner Circle]    pass cards, price, Join

What you get           Explorer  Insider  Pro  Inner Circle
Exclusive articles        -        yes    yes      yes
Monthly workshop          -         -     yes      yes
Full resource vault       -         -    Coming   Coming

How billing works · FAQ · Terms · Cancellation · Contact
```

- One monthly/yearly switch for the page. Existing pass cards stay.
- Phone: the table becomes one tier at a time with a tier picker.
- FAQ and billing text come from the tier data, so they cannot disagree with prices. Hosts can add their own questions.
- Billing text explains: cancel at period end, cancel now, payment failed, expired, refunded.
- Checkout asks the member to accept the membership terms and shows the renewal price and date. Acceptance time and terms version are stored. The terms are one platform-wide section for all memberships, drafted here and approved by the founder.
- Loading, empty and error states. Search-engine page and structured data carry both prices.
- `Refund.jsx`, the membership FAQ and the Memberships feature page are updated: yearly billing, downgrade, undo and cancel now.
- These sections appear for every host. Table and FAQ hide themselves when there is nothing to show.

### Member page: /user/memberships/:host

Overview (tier, status, renewal or end date, pass), benefits with status, latest members' posts, billing (receipts, payment method, change plan, cancel, undo). Links to existing bookings, purchases and account settings. Newsletter, vault, events and games sections appear when their release ships; empty shells are not shown.

### Receipts

Each charge gets a receipt page and a line in billing: number, date, tier, period, amount, host, payment id. It names the host as the provider and the configured seller company as the payment collector. It is marked as a payment receipt, not a tax invoice. No withholding or commission amount changes.

### Emails

In code, on the current email design, through the notification engine:

| Email | Sent when |
|---|---|
| Welcome | Joined free |
| Confirmed, with receipt | First payment verified |
| Renewal reminder | 3 days before monthly, 7 days before yearly |
| Renewed, payment failed | Exist already |
| Plan changed | Upgrade applied, or change scheduled |
| Cancellation confirmed | Cancel requested, with the end date |
| Ended | Access ended |

Each has a once-only key, so repeated webhooks send nothing extra. These are transactional and ignore marketing opt-outs. Joining gives no marketing consent.

## The 1 January account switch

Subscriptions cannot move between Razorpay accounts. Members who join before the switch must not lose paid time or pay twice.

- Membership rows, tiers, numbers and `membership_charges` are kept when payment records are cleared. The launch checklist must say so.
- After the switch, refunds of old charges are made in the old account's dashboard and recorded by an admin, because its webhooks no longer reach us.
- At the switch, old mandates are cancelled and each member keeps access until the date they paid for.
- They get an email and a banner: approve payments on the new account. This is the "new payment method" change, so it starts at period end.
- The terms and checkout say the payment company may change and that a new approval may then be needed. The seller named at checkout is the one on the account in use.
- Yearly money taken before the switch sits with Locuta. How that is settled is a founder and CA matter.

## Rollout

1. Release 1 merges with its tests and ships.
2. Release 2 merges behind a new flag, `membership_storefront_v2`, off.
3. The live tier script runs, then the flag goes on.
4. One real ₹99 payment by the founder checks payment, receipt, emails and cancel.

Rollback: flag off returns the old page. `membership_purchase` off stops new payments while renewals continue. New columns are additive. Ships to `main` only when the founder says so.

## Tests

- Failing test first for each release 1 rule.
- Unit: pricing, change rules, state moves, expiry, entitlement resolver.
- Integration: join, pay, webhook, repeated and out-of-order webhooks, renewal, failure, refund, cancel, access by another user.
- End to end in Razorpay test mode, on a separate test database that has to be set up first: the 17 steps of the brief, monthly and yearly. The workshop step reads a tier-only post until release 4. Desktop and phone widths.
- Never against the live database. A local server that reads the live database picks up the live Razorpay keys.

## Risks

- UPI approval with an upfront amount may be refused. Fallback is approach C, in the order described above.
- Pro and Inner Circle rely on sessions being held. If one is missed, its benefit goes back to "Coming" and members are told.
- Refund reversal of withholding is unchanged; anything touching it goes to the founder-CA.

## Left to the builder

Column names, file layout, migration numbers (next free is after v3.271 at the time of writing), batch sizes, component split.
