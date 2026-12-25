---
last_verified: 2026-12-23
verified_against: server/controllers/membershipController.js, server/routes/membershipRoutes.js, server/services/membershipBillingService.js, server/services/membershipCharges.js, server/services/community/entitlement.js, server/lib/membershipCadence.js, server/lib/membershipPass.js, client/src/pages/Memberships.jsx, client/src/pages/catalog/TierEditor.jsx, client/src/components/membership/PassStylePicker.jsx, client/src/components/community/ComposerForm.jsx, client/src/data/plans.js
product_area: memberships
---

# Running paid memberships

A membership is a recurring plan your followers join from your page: they pay you every month (or every year, if you offer it), and in return they unlock the community posts you make for members. Each member gets a member pass with their own member number. You can also offer one free tier, so people can follow you as members before they pay.

## Can I say which benefits are ready and which are coming?

Yes. In the tier editor choose **Say what is ready and what is coming**. Mark each benefit **Ready now** or **Coming** and add any limits, such as "One group session a month". Each tier also includes everything in the cheaper ones, so write a benefit once. A paid tier with nothing ready shows **Opening soon**, and people can't pay for it until you mark one benefit ready.

Under **Manage program** you can also add a tagline and your own questions and answers for the membership page.

## How is a membership different from a course or a digital product?

A course or a digital product is a one-time purchase. A membership renews automatically until the member cancels, and what members get is ongoing access to your members-only posts and whatever perks you promise. Use a membership for a paid community, regular updates or an inner circle; use a service for live sessions and a course for recorded lessons.

## How do I set up a membership?

1. In your dashboard, go to **Catalog → Memberships**.
2. Give your program a name (for example "Inner Circle") and a short description, then choose **Create program**.
3. Choose **Add tier** and fill it in: Paid or Free, a name, the monthly price, an optional yearly price, a description, at least one perk, and an optional limit on the number of members.
4. Switch the tier from **Draft** to **Live** and save.
5. Back on **Memberships**, choose **Go live**. Your program starts as a draft, and you need at least one live tier before it can go live.

Your membership then shows on your page under the **Membership** tab, at `meeticulous.com/yourname/membership`.

## Can I choose how the member pass looks?

Yes. You pick one pass style for your whole membership, and a colour for each tier.

- **Style:** on **Catalog → Memberships**, under **Pass style**, choose **Groovy Pop**, **Mascot Squad** or **Stamp Club**, then save. If your program is already set up, you find this under **Manage program**.
- **Colour:** in the tier editor, under **Pass colour**, choose one of the four colours of your style, then save the tier.

**When does it lock?** So a member's card never changes:

- The style locks once anyone has ever joined your membership.
- A tier's colour locks once someone is on that tier or has asked to move to it, and stays locked if a membership ended on it. If everyone on it moved to another tier, you can change it again.

Memberships that have ended count too. You can still pick the colour of a new tier, and still change everything else: names, prices and benefits.

## How many tiers can I have?

Up to 3: at most 2 paid tiers and 1 free tier. Paid or free is fixed when you create a tier, so to switch a tier from free to paid, create a new paid tier.

## What can I charge?

The monthly price is a whole number of rupees. You can also set a yearly price, which must be more than one month's price and less than twelve months' price, so yearly members always save. When a tier has a yearly price, joiners choose **Monthly** or **Yearly**.

There are no promo codes or free trials on memberships yet. A free tier is the way to let people try before paying.

## What do members get?

- **Members-only posts.** When you write a community post, choose who can see it under **Who can see this?**: everyone, free members, or members of a tier. Everyone else sees an optional one-line teaser and a prompt to join. Members of a higher-priced tier also see the posts you make for cheaper tiers.
- **A member pass** with their own member number for your membership, which stays theirs. If you limit a tier's places, the pass also shows their seat.
- **The perks you list.** Perks are your promise in your own words (for example "monthly group Q&A"). Meeticulous shows them on the tier but doesn't deliver them for you, so only list what you'll actually do.

A membership doesn't include one-to-one sessions or discounts on your services. Members book sessions separately.

## How much commission does Meeticulous take on memberships?

**{{starterGoods}} on Starter and {{proGoods}} on Pro, everything included.** The payment gateway fee and TDS/TCS are included in the commission, so you keep {{starterGoodsKept}} (Starter) or {{proGoodsKept}} (Pro) of every charge, renewals included. On a ₹1,000 monthly membership that's {{starterGoodsOn1000}} or {{proGoodsOn1000}} a month per member. Members pay no Platform Fee. The rate follows your plan on the day of each charge. See [Pricing and commission](/help/docs/pricing-and-commission).

## Do I need KYC to sell memberships?

For **paid** tiers, yes. People can't pay until your KYC is approved with your PAN, plus a valid GSTIN if you're GST-registered. You can set up tiers before that, and the tier editor shows what's missing. Free tiers don't need KYC. See [KYC and identity verification](/help/docs/kyc-and-verification).

## How does billing work?

Members pay through Razorpay when they join, and renew automatically by UPI AutoPay or card, every month or every year from the day they joined. Their bank or UPI app tells them before each charge.

If a renewal fails, Razorpay tries again, and we tell the member by notification and email. Members keep access for 3 days after their paid period ends. If a retry succeeds in that time, nothing changes for them; if it doesn't, their access ends and they can join again.

## Can a member upgrade, downgrade or switch to yearly?

- **Upgrade to a dearer paid tier:** yes, straight away. They pay the difference for the rest of their current period, then the new price from their next renewal.
- **Move to a cheaper tier, or switch between monthly and yearly:** yes. They approve the new plan now, and it starts when the period they have paid for ends.

## Can I change a tier's price?

Yes. Open the tier, change the price and save. New members pay the new price. Members who already joined keep renewing at the price they joined at.

## How do I stop selling a tier or pause my membership?

- **Stop new joins on one tier:** switch the tier to **Draft**. It leaves your page and nobody new can join, but current members keep their access and keep renewing.
- **Take the whole membership off your page:** choose **Move to draft** on the **Memberships** page. Your membership page goes offline and nobody can join. Current members are not cancelled.

**A tier that has had members, or has posts, can't be deleted.** You can archive it: nobody new can join, and current members keep it. Archived tiers don't count towards your tier limit.

## Where do I see my members and earnings?

On **Catalog → Memberships**: your number of active members, your monthly recurring revenue, and a list of members with their first name, tier, join date and status. Members' phone numbers and emails aren't shown. You get a notification and an email each time someone joins or upgrades.

## When do I get paid for memberships?

Automatically, like course and product sales. Each charge, renewals included, is held for **7 days** and then sent to your bank through Razorpay Route. You need [KYC](/help/docs/kyc-and-verification) done and your payout account active first; until then your earnings wait for you. See [Getting paid](/help/docs/getting-paid).

## Can I join my own membership?

No. To see what members see, open your membership page in a private window, or ask a friend to join your free tier.
