# Payment Model — Marketplace (v6)

**Version:** v6 — the v4 marketplace model at pricing v2 rates, with all-in commission on goods and on Starter appointments.
**Status:** Live. This is the model the running product implements
(`server/lib/pricingEngine.js`) and the model every legal page describes.
**Supersedes:** Merchant of Record (v3) — never shipped; the product was always a
marketplace, and the MoR legal set (PR #564) was reverted to marketplace on 6 Aug 2026.

> Numbers below are the source of truth the legal pages quote back. They must stay
> identical to `pricingEngine.js` and to `/host-fees`. Change one, change all three.

---

## 1. The model in four lines

1. The **host is the seller** of the service. The contract for the service is **between the host and the guest**.
2. **Meeticulous is the marketplace.** It lists, books, collects payment, and supports — and charges a booking fee (to the guest) and, on some plans, a commission (to the host).
3. Meeticulous invoices **only its own fee + commission**, under its GSTIN. It never invoices the host's service price.
4. The guest's money for the host's price is **collected and remitted to the host**, net of our commission and, where the commission does not include them, the payment-gateway charge and statutory TDS/TCS. It is not Meeticulous's revenue.

**Payment runs through Razorpay, an RBI-authorised payment aggregator.** Meeticulous's own
revenue is the Platform Fee. The host's price is the host's money, passing through to the host.

---

## 2. Why the RBI Payment-Aggregator rule is handled

The RBI *Regulation of Payment Aggregators Directions, 2025* governs entities that collect
customer money on behalf of merchants and settle it to them. The collection and settlement
here are performed by **Razorpay, a licensed PA** — the regulated party is Razorpay, not us.
Meeticulous is a marketplace whose own revenue is its fee + commission; the host's price is
collected through the authorised PA and remitted to the host.

The characterisation holds only if the contracts, invoices, books, and product all say the
same thing:

1. **The host contract is a marketplace listing + collect-and-remit agreement.** Host sells to the guest; BAS facilitates and remits. (`/host-agreement`)
2. **Guest terms name the host as the seller.** BAS is the marketplace, liable for its platform obligations and grievance redressal, not for performing the service. (`/guest-terms`)
3. **The guest invoice is for the booking fee only**, under BAS's GSTIN. The host's service price is the host's own supply. No line item resells the host's service.
4. **BAS invoices the host for its commission** (a taxable platform service) and issues a **Payment Advice** (non-tax) for the host's price.
5. **The books show fee + commission as revenue** — not the host's price as "collections."
6. **The product uses marketplace language.** The host is paid their price; BAS earns its fee.

---

## 3. The plans

Rates live in `subscription_plans.commission_rates` and are read through `planService.getRate`.

| Plan | Platform Fee (to guest) | Commission on appointments | Commission on products, courses, memberships |
|---|---|---|---|
| **Starter** (free) | ₹10, GST included | **9%, all-in** | **12%, all-in** |
| **Pro** | ₹10, GST included | **0%**, no monthly limit | **6%, all-in** |
| **Enterprise** | as agreed | as agreed | as agreed |

The Platform Fee is charged to the guest, on appointments of ₹300 or more only. Commission is charged to the
host and is GST-inclusive. **All-in** means the commission includes the gateway charge and TDS/TCS at standard
rates, so the host keeps exactly 91% on Starter appointments, and 88% (Starter) or 94% (Pro) on goods. TDS and
TCS are still computed, deposited and reported at the same amounts. On **Pro appointments** the gateway charge
and TDS/TCS come off the host's payout.

Subscriptions: Starter free; Pro ₹199/month or ₹1,199/year, GST included (₹899/year for the founding 100).

---

## 4. The master formula

The host sets the price they want. The guest's total and the host's payout are computed.

```
Appointment   Guest pays  =  price + ₹10 (GST inside: 8.47 + 1.53; none under ₹300)
   on Starter Host payout =  price − commission   (PAN on file; see 5.7)
   on Pro     Host payout =  price − commission − gatewayCharge − TDS − TCS
Goods         Guest pays  =  price
              Host payout =  price − commission
```

- `commission` = plan % of price, **GST-inclusive** (₹90 on ₹1,000).
- `TDS` (194-O) and `TCS` (§52) rates come from `platform_settings` and are applied by
  `pricingEngine.resolveWithholding`; `/host-fees` §3 is the published statement of them.

**The guest pays the same total whatever plan the host is on** — the Platform Fee is constant
and the commission is taken from the host's side, never added to the guest price.

Reference (`E = ₹1,000` appointment, gateway 2.36%, PAN on file, not GST-registered — same as `/host-fees` §5):

| | Pro | Starter |
|---|---|---|
| Guest pays | ₹1,010.00 | ₹1,010.00 |
| − commission | — | ₹90.00 |
| − gateway (2.36%) | ₹23.84 | included |
| − TDS | ₹1.00 | included |
| **Host receives** | **₹975.16** | **₹910.00** |

These figures apply to bookings made after the Starter all-in rate is switched on. Earlier bookings keep the
split saved on them.

TDS and TCS are the government's, deposited against the host's PAN and claimable in the
host's returns — not Meeticulous's revenue.

---

## 5. Scenarios

### 5.1 — GST-registered host
The host issues their own tax invoice to the guest for their price and accounts for GST on it.
BAS issues the host a **commission tax invoice** (host claims input credit) and a **Payment
Advice** for the price. A registered host also has TCS collected: on Pro their payout is ₹5 lower on ₹1,000; on
Starter the 9% includes it.

### 5.2 — Unregistered host (the most common host — design for this person)
No GST arises on the host's price. BAS still issues the **Payment Advice** (non-tax) and, on
Starter, the commission tax invoice. **The Payment Advice must never be titled "Tax Invoice"**
and carries no GST line — it is the host's record of what they earned and what was deducted.

### 5.3 — Free booking (₹0)
Nothing happens: no fee, no commission, no gateway, no TDS, no TCS. **Hard-guard the formula
so it never returns a charge on ₹0.** (`pricingEngine` handles this.)

### 5.4 — Guest cancels
Refund per `/refund` tiers. **The booking fee and payment-processing charge are non-refundable
on a guest cancellation** — the gateway does not return its MDR on a refund, so that cost is
real and already spent. This is only defensible because it is **disclosed at checkout before
payment**. Keep the checkout disclosure in step with the Refund Policy.

**The host keeps the part of the price that is not refunded** (Host Agreement cl 12.5): that share,
less the same share of commission and, on Pro, the same share of TDS and TCS and the **whole** gateway charge.
It pays out on the normal date (session end + 24 h). ₹1,000 booking, gateway ₹23.84, host without GSTIN:

| Guest cancels | Refund | Starter host gets | Pro host gets |
|---|---|---|---|
| 24 h or more | ₹1,000 | ₹0 | ₹0 |
| 6 to 24 h | ₹500 | ₹455.00 (no PAN: ₹430.50) | ₹475.66 |
| Under 6 h, or no-show | ₹0 | ₹910.00 (no PAN: ₹861.00) | ₹975.16 |

The Starter column applies to bookings made after the Starter all-in rate is switched on; earlier bookings keep
the terms they were made on.

The windows are the tiers saved on the booking, not fixed hours. In code: `server/lib/hostPayoutDue.js`.
Such a booking is `status='cancelled'` with `settlement_status='eligible_for_settlement'`; the
booking-time snapshot (`vendor_amount` and the rest) is never rewritten, so read the payable amount
with `hostPayoutDue()`, not from `vendor_amount`. Any refund beyond the policy one removes the payout.

**Tax on the retained share** (founder-CA, 2026-12-24): it is consideration for the service, so TDS and
TCS apply to it, and commission is due on it alone. `withholdingReportService` reports the retained share
when the booking was cancelled in the same IST month it was paid, and leaves the booking out when the
whole price was refunded. For a later cancellation, or a full refund in a later month, the paid month
keeps the full amount, because the tax may already be deposited; adjust the excess by hand against the
host's next sale in the same financial year.

**Credit note.** The commission invoice was for the full price, so a refund also issues a GST credit note
for the commission it reversed (₹1,000 Starter, 6 to 24 h: ₹45 of the ₹90). See §6 item 7.

### 5.5 — Host no-show / cancels
Guest is refunded in full, **including the booking fee and gateway charge**. No payout to the
host. The Host Agreement (cl 9.1 and 12.3) says BAS **may** recover the refund's processing cost.
**Not charged today** (checked 2026-12-25): no code recovers it, and no code has the ₹250 handling
charge that earlier versions of this page described. **Never pay the host instantly** — a host
balance is the only thing a refund can be clawed from. Weekly-plus cycle, after the dispute
window closes.

### 5.6 — Chargeback
₹1,500–2,500 fee plus the full amount reversed. Biggest tail risk. Prevent, don't price in:
3DS on all cards; statement descriptor must read `meeticulous`; keep booking confirmation and
attendance mark as evidence. **Not charged today** (checked 2026-12-25): no code has the ₹500 handling
charge that earlier versions of this page described.

### 5.7 — Host has no PAN
TDS is withheld at the higher no-PAN rate (§206AA). **PAN is mandatory before the host can accept a paid
booking** — enforced in code; keep it enforced. On Starter appointments the 9% includes tax at the standard rate
only: the extra TDS the law sets for a missing PAN comes off the host's payout (₹861 on ₹1,000).

### 5.8 — TDS threshold
194-O withholding applies from the first rupee once the operator crosses the per-host
threshold; track cumulative payments **per host, per financial year**. Confirm the current
threshold with the CA.

### 5.9 — Guest in another state / international
Capture the guest's **state at checkout** — it determines IGST vs CGST+SGST on the booking
fee. International cards carry higher MDR; on Pro appointments the actual gateway charge is passed through to
the host.

### 5.10 — High-value booking on the free plan
No plan caps the service price today. If a cap ever returns, cap the price, never the commission in
rupees — a flat rupee cap on a percentage cost goes negative at scale.

---

## 6. Money-protection rules (never lose money on a booking)

These are the guards that keep every booking non-loss-making:

1. **Booking fee + processing charge are non-refundable on guest cancellation**, disclosed before pay.
2. **No instant host payment.** Twice-monthly cycle, 7-day clearing, dispute window closed first.
3. **10% security holdback** for the first 90 days / 20 bookings — the buffer a clawback draws from.
4. **Broad set-off** (Host Agreement cl 9): refunds, chargebacks, denied ITC, tax demands, handling charges, off-platform liquidated damages.
5. **PAN gate** before first payout; **GST name-match** before releasing the GST component.
6. **Chargeback prevention**: 3DS, `meeticulous` descriptor, evidence retention.
7. **Credit note on refund** issued against the reversed invoice before **30 November** following that FY, or the GST cannot be adjusted. Issued automatically for booking refunds, dated the day of the refund (`server/services/creditNotes.js`, v3.278); rules in `docs/gst-finance-module-architecture.md` §7.2.

---

## 7. Documents per booking

| Recipient | Document | Notes |
|---|---|---|
| Guest | **Tax invoice for the booking fee** | BAS GSTIN; guest state; the fee only. Never the host's price. |
| Host (any) | **Payment Advice** | Non-tax. Records the host's price and every deduction. Never titled "Tax Invoice"; separate serial series. |
| Host (Starter) | **Commission tax invoice** | BAS → host, with GST. Host claims input credit if registered. |
| Host (registered) | **Host's own service invoice** | The host's supply to the guest; the host's responsibility. |
| Host | **TDS / TCS credit** | 194-O + §52, deposited against the host's PAN; Form 16A + GST TCS statement. |

---

## 8. What the CA still confirms (kept as live questions, not blockers)

The consumer-facing legal copy states the model firmly. These remain items to confirm with the
CA and keep the code aligned to — they do not change the model, only its edges:

1. Correct SAC for the platform fee and for commission (invoice-level; `SAC_COMMISSION` in code is a placeholder to confirm — do **not** guess it into the legal pages).
2. Place of supply for the booking fee to unregistered guests (state capture at checkout).
3. Current 194-O TDS threshold and mid-year crossing.
4. §9(5) e-commerce operator liability — confirmed **not** applicable to our categories (none are transport/accommodation/restaurant/housekeeping); guard comment in `serviceCategoryController`.
5. CP E-Commerce Rules 2020 marketplace duties (Rule 4/5) — disclosures added to `/guest-terms` and `/terms`; confirm completeness.

---

**One sentence.** The host sells to the guest, we run the marketplace and earn a fee, the
host's money is collected through an authorised aggregator and paid on to the host — and every
money-protection rule above is what keeps each booking non-loss-making.

---

## Changelog

- **v6** (2026-12-25) — Starter's 9% on appointments is all-in: it includes the gateway charge and TDS/TCS at standard rates, so a Starter host with a PAN receives the price less 9%. Pro appointments, goods rates and the TDS/TCS amounts are unchanged.
- **v5** (2026-12-12) — Pricing v2 and all-in goods. Platform Fee ₹10 is GST-inclusive with a ₹300 floor; commission Starter 9% / Pro 0% on appointments and 12% / 6% all-in on products, courses and memberships; withholding per `tds_tcs_v2`.
- **v4** — Marketplace model. Host is the seller; contract host↔guest; BAS invoices fee + commission only; guest pays `price + ₹10 + GST-on-fee` (₹1,011.80); host receives `price − commission − PG − TDS 1% − TCS 1%` (₹959.76 paid / ₹909.76 free); commission GST-inclusive; TDS 194-O + TCS §52 at 1% each against host PAN; payment via Razorpay (RBI-authorised PA). Supersedes the Merchant-of-Record model, which never shipped.
- **v1–v3** — Merchant-of-Record (host sells to BAS, BAS resells to guest, guest total ₹1,191.80, TDS 10%). Abandoned 6 Aug 2026; retained only in git history.
