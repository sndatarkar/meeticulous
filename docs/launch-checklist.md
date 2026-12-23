# Launch checklist

Living list of founder-owned launch steps that code cannot do on its own.
Tick items off here (with the date) as they are done.

## Email warm-up — `mail.meeticulous.in` (decision 2026-12-09: option A, ramp from 1 Jan 2027)

Cold CRM mail sends from `crm_shubham` on `mail.meeticulous.in` via Brevo. The domain has never
warmed and no delivery events were ever recorded, so it ramps under a daily cap
(`COLD_DOMAIN_DAILY_MAX`, PR #526) while the Brevo events webhook (PR #522) records bounces and
complaints. Plan artifact: `docs/drafts/email-warmup-plan.html`.

### Done
- [x] 2026-12-09 — `_dmarc.meeticulous.com` = `v=DMARC1; p=none; rua=mailto:dmarc@meeticulous.com; fo=1` (Vercel DNS).
- [x] 2026-12-09 — `meeticulous.in._report._dmarc.meeticulous.com` = `v=DMARC1` (lets the .in domain send its reports to the .com inbox).
- [x] 2026-12-09 — PR #522 (Brevo events webhook) and PR #526 (cold-domain daily cap) merged to release/2026-12.
- [x] 2026-12-09 — PR #518 (Starter → Pro upgrade emails) merged, shipped, and `pro_upgrade_followups` flag turned ON.

### Now (needs founder login / secrets)
- [ ] **Google Postmaster Tools** — postmaster.google.com → Add new domain → `meeticulous.com` and `meeticulous.in`.
      Each shows a TXT verification record: the `.com` one goes on Vercel DNS, the `.in` one on Hostinger.
      (Adding via the browser failed on 2026-12-09: "Domain is invalid", then the page hung.)
- [ ] **DMARC on meeticulous.in** (Hostinger DNS) — TXT `_dmarc` =
      `v=DMARC1; p=none; rua=mailto:dmarc@meeticulous.com; fo=1`. Edit the existing record if there is one; never two.
- [ ] **dmarc@meeticulous.com** — confirm the address exists and accepts mail from outside the domain, or the reports bounce.
- [ ] **Resend webhook** — Resend → Webhooks → `https://meeticulous-api.onrender.com/api/webhooks/resend`, all email events.
      Paste the signing secret into Render as `RESEND_WEBHOOK_SECRET`.
- [ ] **Brevo webhook** (after #522 is on prod) — Brevo → Transactional → Webhooks →
      `https://meeticulous-api.onrender.com/api/webhooks/brevo/events?secret=<BREVO_INBOUND_SECRET>`,
      events: delivered, hard bounce, invalid, blocked, spam, opened, click, unsubscribed.

### Before 1 Jan 2027
- [ ] **Clean the lead list** — run cold leads through an email-verification service; drop invalid / risky addresses.
- [ ] **Reply inbox** — make sure someone reads replies to `mail.meeticulous.in` (they go to shubham@meeticulous.com).
- [ ] **Turn CRM back on** — Admin → Feature flags: `crm_admin_sends` ON and `crm_automation` ON. The cold cap starts at 15/day.

### From January — weekly ramp
- [ ] Raise `COLD_DOMAIN_DAILY_MAX` in Render each week: 15 → 30 → 50 → 85,
      only while bounces < 2% and spam complaints < 0.1% (read from the Brevo webhook's recorded events).

## Payments and fresh start (decision 2026-12-15: clean records from 1 Jan 2027)

Until Meeticulous has its own Razorpay account with Route, live payments run through an interim
company, Locuta Tech Private Limited. Those payments and invoices are treated as test data here, and
the payment records start fresh on 1 Jan 2027. Razorpay, the bank and Locuta's GST returns keep the
real transactions, so close them out first. Never write keys or secrets in this file.

### Done
- [x] 2026-12-15 — Live keys saved in Admin → Settings → Payment. Live checkout is open to everyone.
- [x] 2026-12-15 — First ₹1 service payment captured, booking confirmed, ledger balanced.
- [x] 2026-12-15 — PR #699 (keep booking-time TDS/TCS at capture) live.
- [x] 2026-12-15 — `SELLER_*` on Render set to Locuta.

### Now — finish the payment tests
- [ ] **Regenerate the Razorpay key secret** if it has not been changed since 2026-12-15, and save the new one in admin.
- [ ] **Razorpay webhook** (Live mode) → `https://meeticulous-api.onrender.com/api/payment/webhook`. Events:
      `payment.captured`, `payment.failed`, `refund.processed`, `subscription.activated`, `subscription.charged`,
      `subscription.authenticated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`. Save the same secret in admin.
- [ ] **Second ₹1 service payment** — check TDS/TCS, that the webhook arrived, and that the invoice names Locuta.
- [ ] **Refund test** — refund one ₹1 payment and check the booking, ledger and `refund.processed` webhook.
- [ ] **Ship PR #685** (course access from the webhook alone) to `main` before testing the ₹1 course.
- [ ] **₹1 product, course and membership payments.** Test the membership last: it renews monthly.
- [ ] **Phone-only login codes** — no WhatsApp provider is set up, so check how guests get a code at course and membership checkout.
- [ ] **"Razorpay enabled" switch** does not block checkout. Fix it, or clear the Key ID to stop payments.

### Before 1 Jan 2027 — close out the interim account
- [ ] **Cancel every live Razorpay subscription** (memberships and Pro). AutoPay keeps charging after our records are cleared.
- [ ] **Refund the team's test payments** while the interim keys are still saved. Refunds only work from the account that took the payment.
- [ ] **Settle real guest payments** — refund the guest or pay the host. Hosts are not paid automatically without Route.
- [ ] **Export all payments and invoices** for Locuta's accountant, including the `BAS-` invoice numbers used.
- [ ] **Remove the test items** — Tithi: `payment-test` service. Shruti Hinge: `payment-test-product`,
      `payment-test-course`, "Payment Test" tier. Set Shruti's club back to draft unless they want it live.

### Before 1 Jan 2027 — fresh start
- [ ] **Keep the membership tables** (`community_membership_*` and `membership_charges`). They hold what members have paid for:
      clearing them would end paid access early. Members approve a new AutoPay on the new account when their period ends.
- [ ] **Agree the exact list of tables to clear.** Proposed: clear bookings, payments, purchases, invoices and ledger
      entries; keep hosts, services, blogs, settings and approved KYC.
      `blogs` must stay: it holds the paid-booking pillar (#822) and the eight AI-visibility posts (#847), which
      exist only as live rows until the next main build. If it is ever cleared, re-seed just those slugs with
      `seedBlogs.js --only=…` (never a full seed).
- [ ] **Take a full backup** and check it can be restored. Delete nothing until the founder approves the list.
- [ ] **Restart the invoice number series** with the founder-CA's sign-off.
- [ ] **Switch accounts in one go** — Razorpay keys, webhook and secret, and `SELLER_*` on Render, all to Meeticulous's own company.
- [ ] **Match the site terms** — the operator named in the terms and the seller on invoices must be the same company.
- [ ] **Route** — once approved, test one host payout before turning on `route_sale_payouts`.
- [ ] **Final live check** — one real payment, invoice, refund and host payout on the new account.
