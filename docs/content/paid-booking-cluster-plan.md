# Paid booking cluster — follow-up plan (not built)

Pillar: `/blog/paid-appointment-booking-apps-india` (cluster `india-pricing` in `blogClusters.js`).
Every spoke links up to the pillar in its first 200 words and tags `india-pricing` in `POST_TAGS`.
Never name Book A Sloth (brand rule).

## Supporting articles (8)

| # | Working title | Target query | Angle (information gain) |
|---|---|---|---|
| 1 | Calendly alternative for India with UPI | calendly alternative india, calendly upi | Calendly's Stripe currencies exclude INR; what a client sees at checkout on each option; ₹ cost table from `bookingAppCosts.js`. Pairs with `/compare/calendly-alternative`. |
| 2 | Topmate vs Meeticulous: commission on ₹1,000 sessions | topmate commission, topmate alternative | 10% vs 20% marketplace split, GST on the fee, 7-day withdrawals vs payout after session. Worked month at 10/30/60 sessions. |
| 3 | Paid booking app for therapists in India | booking app for therapists india | Pay-before-session, refund tiers for late cancellations, privacy of intake notes; links `/for/therapists`. |
| 4 | How to collect advance payment for consultations | advance payment for consultation, collect payment before appointment | UPI at booking vs payment link vs bank transfer; what each does to no-shows (illustration, sourced). |
| 5 | GST invoice for online consultations | gst invoice for consultation, gst on online consultation | When registration is required (₹20 lakh / ₹10 lakh services threshold), what the invoice must show, why booking apps invoice only their own fee. CA review before publishing. |
| 6 | Zoho Bookings vs Calendly in India | zoho bookings vs calendly | Rupee billing vs USD + forex, Razorpay vs Stripe/PayPal, WhatsApp setup effort. |
| 7 | WhatsApp appointment reminders: what works in India | whatsapp appointment reminders | Meta template rules, own number vs app's number, the Cochrane SMS-reminder evidence. Publish only once Meeticulous WhatsApp reminders are live. |
| 8 | Razorpay fees for consultants explained | razorpay charges for consultants, razorpay gateway fees | 2% + GST worked per ₹1,000, T+2, refunds and instant-refund charges, Route payouts. |

Optional: "Free appointment booking apps in India" (what free includes) once the pillar ranks, if Search
Console shows the free-intent queries landing on the pillar.

## Monthly refresh routine (first Monday of each month)

1. Re-check every price and fee in `docs/content/paid-booking-research.json` on the vendor page; update
   `checked_on` on each field you re-read.
2. Update `client/src/data/bookingAppCosts.js` (prices, `PRICES_CHECKED_ON`, ECB rate in `FX` with its date).
3. Rebuild the post: `node docs/content/build-paid-booking-post.mjs > post.json`, replace the post in
   `blogPosts.js`, update "Last updated" in the "How we compared" box.
4. Re-run the link check on every link in the post (any 4xx/5xx or unexpected redirect fails).
5. Re-seed only this slug: `node -r dotenv/config scripts/seedBlogs.js --only=paid-appointment-booking-apps-india`.
6. Note any vendor that changed plans in the PR description, and update the matching spoke.
