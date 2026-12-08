# No-Chikchik Pass: feasibility and implementation (v3, platform-only)

> **Status:** read-only assessment. No code has been changed.
> **History:**
> - v1 (2026-12-09): ₹1 trial plus auto-renew mandate.
> - v2: ₹99/year prepaid with 9 benefits.
> - **v3 (2026-12-09, founder ruling): no discounts of any kind.** Meeticulous absorbs the booking
>   fee. Every other benefit must leave the host out and never touch host money.
>
> **Code baseline:** every `file:line` reference is to `origin/release/2026-12` at commit `22998918`.

## The pass, as decided

- **Price:** ₹99 a year, paid upfront. Renewal is manual: there is no mandate and no trial. To
  cancel, the guest simply lets it lapse.
- **Where it is sold:** as a line item in the same Razorpay order as a booking (one checkout), or
  standalone from the guest dashboard at `/user`.
- **Renewal:** a one-time purchase, with reminders 7 days before expiry, 3 days before, and on the
  day it expires.
- **Ruling:** no coupons, no cashback, no host-funded offers. **The only money benefit is the
  ₹0 Platform Fee, and Meeticulous absorbs it.**

## Verdict: buildable, and much simpler than v2

Dropping the discounts removes every hard problem found in v2:

- **No change to host payouts.** The Route transfer and its payout cap stay exactly as they are
  (`server/services/bookingCapture.js:86-92`, `server/services/routeAutoPayoutService.js:157-160`).
- **No new kind of coupon**, and no change to the `coupons` table.
- **No refunds that are not booking refunds**, so the refund webhook and its transfer reversal stay
  as they are (`server/controllers/paymentController.js:1503-1512`).
- **No withholding impact, so no founder-CA sign-off.** TDS and TCS are calculated on `servicePrice`
  only (`server/lib/pricingEngine.js:293-295`), and the pass never changes `servicePrice`. The CA
  only needs to answer the GST question on the ₹99 itself (§6).

**Four real work items remain:**
1. Waive the fee at booking time.
2. Sell the ₹99 inside the booking order without making the host pay the gateway fee on it.
3. Exclude the ₹99 from a full booking refund.
4. Grant the pass on every path that can confirm a payment.

---

## 1. Benefits

The test for each benefit: **the host is not involved, and the platform does the good for the guest.**

| # | Benefit | Keep? | Cost to us | Evidence |
|---|---|---|---|---|
| 1 | **₹0 Platform Fee on every booking** | **Keep (headline)** | ₹10 per booking (₹8.47 of that is our revenue before GST) | The fee is computed once in `computeBreakdown` (`server/lib/pricingEngine.js:285-314`), called with the fee setting at `server/controllers/bookingController.js:524-563`. Pass `platformFee: 0` for a member. A ₹0 fee already skips the fee invoice (`server/controllers/paymentController.js:37-39`) and the billing-state gate (`:177`). |
| 2 | **Free 2nd reschedule** (the 1st is already free for everyone) | **Keep** | The reschedule fee, which Meeticulous keeps, not the host | The first move is already free (`server/controllers/bookingController.js:1617-1630`). From the 2nd move on, the fee is **ours**: it is booked to our ledger (`:1751-1761`) and invoiced as our own supply (`:1786`). Waiving it never touches host money. This only matters while the `reschedule_fee` flag is ON (`:1629`). |
| 3 | **Gift 2 free 3-month passes to friends** | **Keep** | 2 × (the friend's waived fees) | A gift is our own forgone fee and has nothing to do with the host. Use a new gift table, not `referrals`: that table is host-only, pays cash rewards, and permanently locks each referred person to one referrer (`server/migrations/v3.77_referral_program.sql:55`). |
| 4 | **Priority human support** | **Keep** | Staff time | Tithi already answers everyone instantly (`server/controllers/supportController.js:64`). Priority means members' threads sort first when a human picks up. Today the list is sorted by recency (`server/services/supportChatService.js:93`). The SLA columns in v3.191 are still not applied. |
| 5 | **Member mark in the community** | **Keep** | ₹0 | Show it from a derived `is_pass_member` flag. Do **not** reuse `community_members.badge`, which only allows `official`, `ai` or `staff` and signals authority (`server/migrations/v3.185_community.sql:19`). |
| 6 | **Community early access** (new idea) | **Optional** | ₹0 | The gate already exists. `hasEarlyAccess` (`server/middleware/communityGate.js:35`) reads `community_members.early_access` (`server/migrations/v3.185_community.sql:23`). Turn it on for members and back off when the pass lapses. |

**Dropped** (reasons kept in Appendix B in case anything is revived):

- welcome coupon
- monthly coupon
- host member prices
- cashback
- early slot access

---

## 2. Unit economics at ₹99

**Assumptions:**
- The ₹99 includes GST, so **₹83.90 is ours** and ₹15.10 goes to the government.
- Each waived fee costs **₹8.47** of our pre-GST revenue.
- There is no fee on bookings under ₹300 (`server/lib/pricingEngine.js:44,84-87`), so those
  bookings cost the pass nothing.

| Fee-bearing bookings in a year | Net to Meeticulous (before GST) |
|---|---|
| 0 | +₹83.90 |
| 3 | +₹58.49 |
| 6 | +₹33.08 |
| **9.9** | **break-even** |
| 12 | −₹17.74 |
| 20 | −₹85.50 |

What else changes the picture:

- **A free 2nd reschedule** costs one reschedule fee each time, but only on bookings that are moved
  twice, so it is rare.
- **Each gift** costs the friend's waived fees for 3 months. Two bookings is about ₹16.94 per gift,
  so up to about ₹34 per paid pass if both gifts are redeemed and used.
- **The losses grow only with bookings, and bookings earn commission:** 9% at Starter hosts, which
  is ₹38.14 before GST on a ₹500 booking. A guest who books 12 times at Starter hosts brings in
  about ₹458 of commission against an ₹18 loss on the pass. At Pro hosts (0% commission) there is
  no such offset.
- **Worst case is bounded.** Only the fee is waived, so the most we can lose per booking is ₹8.47.
  There is no open-ended discount exposure.

---

## 3. Checkout and standalone purchase

1. **The guest ticks the upsell.** `createBooking` receives `guest_pass: true`. This is a request,
   never a price. The server checks that the guest is signed in and has no live pass. It then:
   - prices the booking with `platformFee: 0`;
   - snapshots `platform_fee_waived` (the gross fee that would have applied);
   - snapshots `pass_amount = 99`;
   - sets `customer_total = service + 99`.

   The order amount and its duplicate-order check read `customer_total`, so they keep working with
   no change (`server/controllers/paymentController.js:157,195-226`).
2. **The guest makes one Razorpay payment**, exactly as today.
3. **On capture**, `finalizeBookingCapture` (`server/services/bookingCapture.js:42`) does three
   things:
   - creates the `guest_passes` row, keyed on the payment id so it can only be created once;
   - mints the pass invoice;
   - charges the gateway fee for the ₹99 to us, not the host (§4).

   Verify, webhook and reconciler all go through this one function
   (`server/controllers/paymentController.js:364,1587`, `server/services/bookingPaymentReconciler.js:85`),
   so a guest who closes the tab still gets the pass.
4. **Standalone at `/user`** is a one-time ₹99 order, verified and granted the same way. The order
   follows the same pattern as `createUpgradeOrder` (`server/services/membershipBillingService.js:101-115`).
5. **Renewal** is a new purchase with `starts_at = max(now, current expires_at)`. Renewing early
   adds to the remaining time and never loses days.
6. **Sign-in is required.** Today a guest can book anonymously with only an OTP grant, leaving
   `guest_id = null` (`server/controllers/bookingController.js:329-336,370`). A pass needs a
   profile to attach to.

---

## 4. Edge cases

| Case | What happens today | Fix |
|---|---|---|
| **Host pays the gateway fee on our ₹99** | The Razorpay fee for the *whole* payment is subtracted from the host's payout (`server/services/bookingCapture.js:69-86`; `server/lib/pricingEngine.js:25` says it is "ALWAYS borne by the host"). | Split the fee by share: the host's part is `fee × (customer_total − pass_amount) / customer_total`. |
| **Full refund of a booking that also bought the pass** | A full refund returns all of `customer_total` (`server/services/refundService.js:89-92`). | Refund `customer_total − pass_amount` and keep the pass, since it is a separate purchase. Use the same reduced amount in the `isFull` checks (`server/services/refundService.js:132`, `server/services/bookingCapture.js:254`). |
| **Tiered refund** | Refunds `servicePrice × pct` (`server/services/refundService.js:97`). | No change: neither the fee nor the ₹99 is in it. |
| **Legacy price recompute** | Recalculates the price when `customer_total <= 0` (`server/controllers/paymentController.js:157-165`). | Skip the recalculation when `platform_fee_waived > 0`, so it never adds the fee back. |
| **Fee-only mode** | For a ₹0 service the fee is the whole charge (`server/controllers/bookingController.js:526,557`). | A member's booking becomes completely free, with no payment step (`:589-595`, `server/controllers/paymentController.js:169`). Fine if intended (open question 3). |
| **Pass lapses after a booking is made but before it is paid** | The price is fixed when the booking is created. | No change. This is the "always snapshot pricing" rule. |
| **A host who is also a guest** | The pass lives in its own table, keyed on the profile. | It can never collide with the host's Pro subscription in `profiles.razorpay_subscription_id`. |
| **Admin revenue** | `bookingFeeRevenue` falls as more guests hold passes (`server/controllers/adminController.js:1036-1074`). | Add a pass-revenue line next to `subscriptionRevenue`. |
| **Gift abuse** | One free pass per phone number. | A unique index on `redeemed_phone`, and the gift is fee waiver only. |

---

## 5. Proposed migration `v3.236_guest_pass.sql`

The latest migration on the release train is `v3.235_bookings_cancelled_by.sql`. This one only
adds things. It follows the lockdown posture of v3.186 and v3.206: RLS on, no policies, and a
REVOKE for anon and authenticated. The code keeps a fallback until the migration is applied.
**It does not change `coupons`.**

```sql
-- v3.236_guest_pass.sql — No-Chikchik Pass (prepaid guest membership, ₹99/yr).
-- Meeticulous's OWN supply to the guest: no host_id, no commission, no TDS/TCS.
-- Benefits are platform-only (fee waiver, 2nd reschedule, gifts, support, community).

-- One row per PERIOD bought or gifted. Live = status 'active' AND now() in [starts_at, expires_at).
CREATE TABLE IF NOT EXISTS guest_passes (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id           UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  source               TEXT NOT NULL CHECK (source IN ('checkout','standalone','gift')),
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  starts_at            TIMESTAMPTZ NOT NULL,
  expires_at           TIMESTAMPTZ NOT NULL,
  CONSTRAINT guest_passes_window CHECK (expires_at > starts_at),
  booking_id           UUID REFERENCES bookings(id) ON DELETE SET NULL,  -- source='checkout'
  razorpay_payment_id  TEXT,
  razorpay_order_id    TEXT,
  amount_gross         NUMERIC(10,2) NOT NULL DEFAULT 0,  -- GST-inclusive price paid (0 for a gift)
  taxable_value        NUMERIC(10,2) NOT NULL DEFAULT 0,
  gst_amount           NUMERIC(10,2) NOT NULL DEFAULT 0,
  gift_id              UUID,
  revoked_at           TIMESTAMPTZ,
  reminder_7d_at       TIMESTAMPTZ,                        -- reminder dedupe
  reminder_3d_at       TIMESTAMPTZ,
  reminder_expired_at  TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- verify / webhook / reconciler race to grant the same purchase → one row per payment.
CREATE UNIQUE INDEX IF NOT EXISTS guest_passes_payment_uidx
  ON guest_passes (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS guest_passes_profile_idx ON guest_passes (profile_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS guest_passes_expiry_idx  ON guest_passes (expires_at) WHERE status = 'active';

-- Gift invites: 2 per PAID period (count enforced in guestPassService), 3 months on redeem.
CREATE TABLE IF NOT EXISTS guest_pass_gifts (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  giver_profile_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  giver_pass_id      UUID NOT NULL REFERENCES guest_passes(id) ON DELETE CASCADE,
  token              TEXT NOT NULL UNIQUE,                 -- /pass/gift/<token>
  status             TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','redeemed','expired','revoked')),
  redeemed_by        UUID REFERENCES profiles(id) ON DELETE SET NULL,
  redeemed_phone     TEXT,
  redeemed_at        TIMESTAMPTZ,
  expires_at         TIMESTAMPTZ NOT NULL,                  -- unredeemed link lapses with the giver's period
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS guest_pass_gifts_phone_uidx  -- one gifted pass per phone, ever
  ON guest_pass_gifts (redeemed_phone) WHERE redeemed_phone IS NOT NULL;
ALTER TABLE guest_passes ADD CONSTRAINT guest_passes_gift_fk
  FOREIGN KEY (gift_id) REFERENCES guest_pass_gifts(id) ON DELETE SET NULL;

-- Booking snapshot. "Total saved" = SUM(platform_fee_waived) over the guest's paid bookings.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS platform_fee_waived NUMERIC(10,2) NOT NULL DEFAULT 0, -- gross fee not charged
  ADD COLUMN IF NOT EXISTS pass_amount         NUMERIC(10,2) NOT NULL DEFAULT 0; -- ₹99 line inside customer_total

ALTER TABLE guest_passes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_pass_gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON guest_passes, guest_pass_gifts FROM anon, authenticated;

-- notification_events: GUEST_PASS_STARTED, GUEST_PASS_EXPIRING_7D, GUEST_PASS_EXPIRING_3D,
-- GUEST_PASS_EXPIRED, GUEST_PASS_GIFT_RECEIVED (email + in-app; WhatsApp OFF until AiSensy).
INSERT INTO feature_flags (key, enabled) VALUES ('guest_pass', false) ON CONFLICT (key) DO NOTHING;

-- Rollback: ALTER TABLE bookings DROP COLUMN IF EXISTS platform_fee_waived, DROP COLUMN IF EXISTS pass_amount;
--           DROP TABLE IF EXISTS guest_passes CASCADE; DROP TABLE IF EXISTS guest_pass_gifts;
```

**Two decisions baked into this schema:**

- **"Total saved" is a query, not a stored counter.** It is
  `SUM(bookings.platform_fee_waived)` over the guest's paid bookings, plus any waived reschedule
  fees. Nothing has to be kept in sync.
- **Reminders are sent by one daily job.** It only looks at passes expiring in exactly 7 days,
  exactly 3 days, or yesterday, so the query stays small and avoids the Render bandwidth problem.
  It runs only when `CRONS_ENABLED` is set.

---

## 6. Withholding / TDS / CA review

| Piece | Changes a withheld amount or how it is attributed? | Founder-CA review |
|---|---|---|
| Fee waiver | **No.** TDS and TCS are calculated on `servicePrice` (`server/lib/pricingEngine.js:293-295`). The Platform Fee is our own supply, and its tax invoice is simply skipped when it is ₹0 (`server/controllers/paymentController.js:37-39`). | Not required |
| Free 2nd reschedule | **No.** The reschedule fee is our own supply (`server/controllers/bookingController.js:1751-1761,1786`). | Not required |
| ₹99 pass sale | **No.** It is our sale to the guest, not a host sale. It must never be written to `membership_charges`, which calculates host TDS/TCS (`server/migrations/v3.225_membership_charges.sql:45-55`). | **GST only:** does ₹99 include GST, and which SAC code applies? |
| Refund change (subtract `pass_amount`) | **No.** It only removes our own ₹99 from a booking refund. The host's refund base and any withholding reversal are unchanged. | Not required |

**Bottom line: no piece touches withholding math.**

---

## 7. Exact file list

### Server: new

- `server/migrations/v3.236_guest_pass.sql`
- `server/services/guestPassService.js`: live check, grant, renewal stacking, gifts, invoice,
  reminders, `totalSaved`
- `server/controllers/guestPassController.js` and `server/routes/guestPassRoutes.js`:
  - `GET /me`
  - `POST /order` (standalone or renewal)
  - `POST /verify`
  - `POST /gifts` (create a gift)
  - `POST /gifts/:token/redeem`
- `server/tests/unit/guestPass*.test.js`: fee waiver snapshot, the pass granted only once, refund
  without `pass_amount`, gateway fee split, gift limits

### Server: modify

| File | Change |
|---|---|
| `server/controllers/bookingController.js` (`:521-563`, `:642-660`, schema strip `:736-743`, reschedule `:1625-1630`) | pass check, `platformFee: 0`, snapshot `platform_fee_waived` / `pass_amount`, members skip the 2nd-reschedule fee |
| `server/controllers/paymentController.js` (`:157-169`) | legacy recompute guard |
| `server/services/bookingCapture.js` (`:69-92`) | grant the pass on capture; split the gateway fee |
| `server/services/refundService.js` (`:89-92`, `:132`) | exclude `pass_amount` |
| `server/services/invoiceService.js` | new `guest_pass` source type |
| `server/services/featureFlags.js` (`:35`) | add `guest_pass` to the flags that stay off if unreadable (`FAIL_CLOSED_KEYS`) |
| `server/services/supportChatService.js` (`:89-93`) and the admin thread list | members' threads first |
| `server/controllers/communityController.js` (`:660`, `:723`) + `server/middleware/communityGate.js` (`:35`) | member mark; optional early access |
| `server/controllers/adminController.js` (`:1036-1074`) | pass revenue line |
| `server/config/emailTemplates.js` | 5 `GUEST_PASS_*` templates |
| route index / `server.js`, job registry | mount the routes; daily reminder job |

### Client

| File | Change |
|---|---|
| `client/src/pages/ServiceBooking.jsx` (fee state `:294-398`, summary `:1582-1653`) | Upsell card above the pay button, shown when the fee is above ₹0 and the guest has no pass. Live total: fee removed, ₹99 added. Sends `guest_pass: true`. |
| `client/src/pages/GuestOverview.jsx` (`/user`, `client/src/App.jsx:1123`) | Buy/renew banner. Member card showing expiry, total saved, gifts left, and Renew. |
| `client/src/pages/guest/guestModel.js`, `client/src/pages/guest/GuestKit.jsx` | pass data, cards in the Loop & Slot design |
| `client/src/services/api.js` | `guestPass.*` calls |
| new `/pass/gift/:token` page + route in `client/src/App.jsx` | redeem a gift |
| `client/src/pages/GuestTerms.jsx` | prepaid, no auto-renew, lapse, gift rules |
| `client/src/pages/GuestInvoices.jsx` | pass invoices |

### Docs

- `docs/feature-map.md`
- `docs/database-schema.md`
- the CLAUDE.md migration list
- a row in `docs/future/README.md`

---

## 8. Open questions for the founder

1. **GST:** is ₹99 GST-inclusive (₹83.90 + ₹15.10), matching the Platform Fee? Which SAC code applies?
2. **Sign-in:** should the upsell require it? Anonymous OTP bookings have no profile to attach a
   pass to.
3. **Fee-only mode:** for a ₹0 service a member's booking becomes completely free, with no payment
   step. Is that intended?
4. **Scope of "every booking":** appointments only, or also digital products and courses, which
   carry their own fee (`server/controllers/paymentController.js:961-1001`)?
5. **Refund of a booking that also bought the pass:** keep the pass and refund without the ₹99
   (recommended), or refund everything and revoke the pass?
6. **Community early access** (benefit 6): include it in the pass or not?
7. **Name on payment screens:** "No-Chikchik Pass" will show on the Razorpay screen, bank statements
   and the GST invoice. Use that, or "Meeticulous Guest Pass"?

---

## Appendix A: auto-renew mandate (a later option, from v1)

- **Trial:** Razorpay has no trial setting. A future `start_at` delays the first charge, and the
  repo already does this (`server/services/razorpaySubscriptions.js:124-137`,
  `server/services/membershipBillingService.js:137-146`).
- **Upfront amount:** Razorpay's FAQ says `addons` (an amount charged upfront) is deprecated.
- **UPI AutoPay:**
  - yearly billing is supported (`server/lib/subscriptionPricing.js:48-52`);
  - `total_count` is capped at 10 for annual (`:81-88`);
  - ₹99 is well under the ₹15,000 limit for automatic debits (`:15`);
  - Razorpay sends the pre-debit notice itself (`server/services/razorpaySubscriptions.js:134`).
- **One checkout cannot carry both an order and a mandate**: the mandate is always its own step.
- **If it is ever built:**
  - Add a `notes.kind === 'guest_pass'` branch in the webhook
    (`server/controllers/paymentController.js:1356-1358`). Today an unknown kind falls through to
    the host subscription service, which does nothing without `vendor_id`
    (`server/services/subscriptionService.js:36-41`).
  - Handle `subscription.authenticated`.
  - Never reuse `profiles.razorpay_subscription_id`, which holds the host's Pro mandate.

## Appendix B: dropped benefits, and why they were hard (from v2)

Kept so these problems are not rediscovered if a benefit is revived.

- **Coupons funded by Meeticulous (welcome ₹50, monthly ₹25):**
  - Today a coupon lowers `servicePrice` (`server/controllers/bookingController.js:490-496`), and
    the host's payout is paid out of the guest's own payment (`server/services/routeAutoPayoutService.js:157`).
  - The payout is capped at what the guest paid (`server/services/bookingCapture.js:88-92`).
  - So keeping the host whole needs a second transfer from our own balance. That transfer is not
    needed at Starter hosts when the booking is ≥ ₹500.
  - Founder-CA review would also be needed on whether a coupon we fund changes the host's
    194-O / §52 / GST value.
- **Cashback as a partial refund:**
  - The `refund.processed` webhook reverses the host's held transfer
    (`server/controllers/paymentController.js:1503-1512` → `server/services/bookingCapture.js:216-219`).
  - Any refund on a payment also blocks later cancellation refunds on it
    (`server/services/refundService.js:106-109`).
- **Host member prices:** these involve the host, which the ruling excludes.
- **Early slot access:** slots are computed on the fly from weekly availability
  (`server/services/availabilityService.js:261-290`). Nothing marks a slot as "new", and there is
  no booking-horizon setting.
