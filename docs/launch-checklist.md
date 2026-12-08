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
