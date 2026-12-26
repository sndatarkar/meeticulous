---
last_verified: 2026-12-09
verified_against: server/lib/pricingEngine.js, server/services/routeAutoPayoutService.js, server/services/kycOnboarding.js
product_area: payouts
---

# Getting paid — earnings and payouts

## How earnings work

When a guest pays for a booking, the money is collected through the platform and your share is set aside for you. You can see your balance and every transaction under **Earnings** in your dashboard.

On **Pro, there's {{proCut}} Meeticulous platform commission on appointments**, with no monthly limit, and {{proGoods}} on products, courses and memberships. On the free Starter plan, {{starterCut}} applies per appointment and {{starterGoods}} on products, courses and memberships. The exact figures are on the [pricing](/pricing) page.

- **Starter appointments:** the {{starterCut}} covers the payment charge, GST on our fees, TDS and TCS. With your PAN on file, you get {{starterOn1000}} of a ₹1,000 session.
- **Pro appointments:** you pay only the payment charge (Razorpay's, not ours) and **statutory tax (TDS/TCS)**. You get {{proOn1000}} of a ₹1,000 session.
- **Products, courses and memberships:** the {{starterGoods}} / {{proGoods}} is **everything included**, so you keep exactly {{starterGoodsKept}} (Starter) or {{proGoodsKept}} (Pro).

Tax is deducted and credited to your PAN as the law requires. Without a PAN, TDS is {{tdsNoPan}} instead of {{tds}}, and the difference comes off your payout. Your Earnings statement shows the full breakdown either way.

## Requesting a payout

You don't need to. Payouts are **automatic** through Razorpay Route — there's no withdraw button and nothing to request.

Your share of each booking is held until **24 hours after the session ends** (sooner if the guest marks it complete), then it's sent to your bank account.

Sales of **products, courses and memberships** are held for **7 days** after the buyer pays, then sent the same way.

You need to finish **KYC** first, so Razorpay can set up your payout account. Until then, your earnings keep adding up and are paid out once your payout account is active. See [KYC and identity verification](/help/docs/kyc-and-verification).

## Why is my payout delayed?

Check these first:

- **The session hasn't cleared yet** — money is released 24 hours after the session ends.
- **KYC isn't done, or your payout account isn't active yet** — earnings wait until it is.
- **Bank details don't match** — a mismatch stops Razorpay activating your payout account.

If it's still stuck, reach us from the [Help](/help) page or email team@meeticulous.com with the booking ID.

## Do I add my own payment gateway?

No. Payments run on the platform's own secure checkout — you don't connect your own keys. Guests pay through it, and your earnings are paid out to your bank automatically.
