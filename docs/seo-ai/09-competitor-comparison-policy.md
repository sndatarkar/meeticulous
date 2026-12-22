# 09 — Competitor Comparison Policy & Roadmap

**Source of Truth:** `client/src/data/competitors.js` (competitor facts) + `client/src/data/plans.js` (Meeticulous facts)  
**Last Verified Date in Codebase:** `CHECKED_AT = '2026-12-09'`

---

## 1. Non-Negotiable Comparison Rules

1. **Official Sources Only:** Every competitor claim must be verified directly against the competitor's live official pricing/product page (`source` URL stored in `competitors.js`).
2. **Explicit Verification Date:** Every comparison page must display when competitor facts were last checked (`CHECKED_LABEL`). Re-verify before shipping updates or quarterly.
3. **No Manufactured Disadvantages:** Use `null` → `"Not listed"` when a feature is not stated on the competitor's pricing page — never print `"No"` unless confirmed absent.
4. **Show Where Competitors Win:** Every comparison page must include an honest *"When to pick [Competitor]"* section (e.g., international Stripe/PayPal-only workflows, multi-seat team scheduling, or free non-paid scheduling).
5. **Commercial Precision for Meeticulous:** Always distinguish appointment commission (9% Starter / 0% Pro) from digital products, courses & memberships (12% Starter / 6% Pro all-in), and disclose the ₹10 guest Platform Fee (on appointments ≥ ₹300), Razorpay gateway fee (~2.4% on appointments), and statutory TDS/TCS.

---

## 2. Current Comparison Inventory & Roadmap

| Route | Competitor | Status | Next Action |
|---|---|---|---|
| `/compare` | Comparison Hub | **Live & Prerendered** | Keep synced as new comparisons launch. |
| `/compare/calendly-alternative` | Calendly | **Live & Prerendered** | Audited: strong Ledger layout, honest "When to pick Calendly" section, uses `competitors.js` + `plans.js` + `comparisonGraphJsonLd`. Re-verify Calendly pricing quarterly. |
| `/compare/topmate-alternative` | Topmate | **Live & Prerendered** | **Updated 2026-12-22:** Qualified "0% appointment commission on Pro" in meta description and header badge so 6% goods/courses commission is transparent. |
| `/compare/setmore-alternative` | Setmore | **Live & Prerendered** | Re-verify pricing quarterly. |
| `/compare/acuity-alternative` | Acuity Scheduling | **Live & Prerendered** | Re-verify pricing quarterly. |
| `/compare/simplybook-alternative` | SimplyBook.me | **Live & Prerendered** | Re-verify pricing quarterly. |
| `/compare/zoho-bookings-alternative` | Zoho Bookings | **Live & Prerendered** | Re-verify pricing quarterly. |
| `/compare/bookasloth-vs-meeticulous` | Book A Sloth | **Live & Prerendered** | Re-verify pricing quarterly; added to `llms.txt`. |
| `/compare/cal-com-alternative` | **Cal.com** | **Proposed (P1)** | Research Cal.com live pricing (open-source / cloud free / team tiers, Stripe/UPI support, self-hosting trade-offs) → add to `competitors.js` → build page with `comparisonGraphJsonLd`. |
| `/compare/tidycal-alternative` | **TidyCal** | **Proposed (P1)** | Research TidyCal live pricing & capabilities from official site → add to `competitors.js` → build factual comparison if distinct search demand is confirmed. |
| `/blog/calendly-alternatives-india` (or hub section on `/compare`) | **Calendly Alternatives in India** | **Proposed (P1)** | Comprehensive roundup comparing Meeticulous, Calendly, Zoho Bookings, Topmate, Cal.com, and Setmore for Indian professionals (UPI, INR billing, GST, WhatsApp). |
