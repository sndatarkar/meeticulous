---
status: DRAFT — founder must verify before any agent uses it
owner: DISHA
last_verified: 2026-11-14 (prices, commission, fees and withholding: 2026-12-25)
verified_against: subscription_plans (live DB spquowzrefozmrzoszkf), server/lib/pricingEngine.js
---

# Product facts — the single source of truth

> **DRAFT.** Seeded for the SUTRA agent network. No agent may state a price, feature, limit,
> policy or timeline that contradicts this file (README §2.1). Pricing is founder-confirmed
> (below); the rest still needs a founder pass before customer-facing agents go live. DISHA keeps
> this file true after every release; plan limits always come from `subscription_plans.limits`.

## Pro price (pricing v2, live since 2026-11-28)
- **What the host pays: ₹199/month or ₹1,199/year, GST included.** This is what agents quote. The DB stores the ex-GST base (168.64 / 1016.10).
- ₹999/year, ₹235, ₹1,179, ₹399 and ₹3,599 are old prices. Never quote them.

## Plans (active, from the live DB)

### Starter (slug `free`)
- **Price:** ₹0, free forever. No card.
- **Commission:** 9% of paid appointments, and it covers the payment charge, GST on our fees, TDS and TCS at standard rates; 12% of products, courses and memberships, everything included.
- **The line:** "9%. That's the whole bill." with "You charge ₹1,000. You get ₹910." Needs the host's PAN on file; without one the law sets a higher TDS and the difference comes off the payout (about ₹861 on ₹1,000). Say "covers" or "included in", never "we pay your TDS".
- **Where the line leads:** the homepage, /pricing, /compare/topmate-alternative and /features/payments (headline, bill and rupee example). Everywhere else use one short sentence. Words live in `client/src/data/allIn.js`.
- **Limits:** CRM 10 contacts · 2 free (₹0) services · 10 AI generations / 6 months · 3 digital products · 1 reminder flow · 0 follow-up flows · 1 calendar integration. Unlimited paid services, categories, bookings.

### Pro (slug `premium`)
- **Price:** ₹199/month or ₹1,199/year, GST included.
- **Commission:** 0% Meeticulous platform commission on appointments, no monthly limit; 6% of products, courses and memberships, everything included. Never say "0% commission" without "on Pro appointments". On Pro appointments the host pays only the payment charge and tax, so never say "all-in" or "everything included" beside them.
- **Support:** priority.
- **Limits:** everything unlimited except 2 calendar integrations.

Inactive/legacy plans in the DB (do not quote): Starter (Legacy), Starter (retired), Meeticulous Active (Partner / Legacy Studio), Pro (Founding), Supreme.

## Fees on a paid appointment (both plans)
- Flat **₹10 Platform Fee, GST included**, paid by the guest on appointments of ₹300 or more. None on products, courses or memberships.
- The payment charge (Razorpay's, about 2.36%): covered by the 9% on Starter; deducted from the payout on Pro appointments. A ₹1,000 appointment pays ₹910 on Starter and ₹975.16 on Pro, with a PAN and no GSTIN.
- Pro pays for itself at about ₹1,530 a month in appointment bookings on the yearly plan, or about ₹3,050 on the monthly plan.
- Never compare Starter with Book A Sloth (its free plan takes 5%); compare Pro there.
- On products, courses and memberships the commission covers the gateway fee and TDS/TCS: the host keeps exactly 88% (Starter) or 94% (Pro).
- Host earnings are computed from the service price the host sets, not the guest total.
- Minimum paid service price: **₹100**.

## Statutory (`platform_settings`; `tds_tcs_v2` ON since 2026-11-17)
- GST 18%. The rates hosts are shown are on `/host-fees` §3; quote that page, not a number from memory.

## Recently shipped / not yet live (DISHA, 2026-11-14 — from merged commits, founder to verify)
- **Live:** image uploads up to 5MB · 16-colour profile palette on Pro · gifted (complimentary) Pro granted by Meeticulous admin · cancellation policy disclosed at checkout (standard 24h/6h tiers for everyone) · free→Pro conversion nudges (commission-paid meter, plan comparison, profile views) · feature-page visual refresh · Diwali 2026 moment.
- **Built but OFF (do not announce or promise):** LinkedIn host login (`host_linkedin_login`) · community (`community*` flags) · Pro per-service cancellation-policy presets (`pro_cancellation_policy` — while OFF, the standard 24h/6h refund tiers apply to all).
- Gifted Pro is not a purchasable product; never quote it as a plan or price.

## Founding-100
First 100 Pro hosts; **spots-left count comes from the live `foundingSpots.js` counter, never hardcoded.** Founding-member badge applies.

## What Meeticulous is / is not
- One-to-one appointment booking for Indian professionals, with online payment collection.
- **Not supported** (never promise): group sessions, team calendars, native Zoom. See `docs/help/whats-not-supported-yet.md`.

## Legal pages (agents never reinterpret — route questions to the founder)
`/terms`, `/privacy`, `/refund`, `/guest-terms`, `/host-agreement`.

## Refund policy (from `docs/help/refunds-and-failed-payments.md`)
100% if cancelled 24h+ before · 50% at 6–24h · none under 6h · full if the host cancels.

## Entity
Brand **Meeticulous**, legal entity **Rajmudra Media LLP**. Invoices currently still issue as
**Timewheel Internet Pvt Ltd** (`server/config/sellerIdentity.js`) — migration pending (ARTHA tracks).
