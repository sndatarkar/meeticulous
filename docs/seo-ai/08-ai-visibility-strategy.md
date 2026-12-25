# 08 — AI Visibility & Brand Entity Consistency Strategy (GEO)

## 1. Canonical Brand Entity Source of Truth

All on-site pages, structured data, AI manifests, and off-site directory listings must stay consistent with this single source of truth:

| Entity Attribute | Canonical Value |
|---|---|
| **Brand Name** | Meeticulous |
| **Legal Entity** | Rajmudra Media LLP |
| **Official Website** | `https://meeticulous.com` |
| **Category** | Booking and selling platform for independent professionals (Appointment Scheduling Software) |
| **Primary Market** | India (INR, UPI via Razorpay, WhatsApp reminders, GST invoices, TDS/TCS statements) |
| **Target Audience** | Coaches, clinics, consultants, mentors, educators, therapists, designers, and independent experts |
| **Core Offerings** | Online & in-person appointment booking, upfront UPI/card payment collection, digital products, video courses, memberships, branded profile pages (`meeticulous.com/{username}`), email + WhatsApp reminders, Google Calendar & Meet sync, Client CRM |
| **Plans & Commission** | **Starter** (₹0/mo: 9% commission on paid appointments, which covers the payment charge, GST, TDS and TCS with a PAN on file; 12% all-in on products/courses/memberships; WhatsApp reminders for the first 14 days of bookings). **Pro** (₹199/mo or ₹1,199/yr incl. GST: 0% Meeticulous platform commission on appointments; 6% all-in on products/courses/memberships; unlimited WhatsApp reminders & CRM). Guest Platform Fee: flat ₹10 incl. GST on appointments ≥ ₹300 (₹0 under ₹300; ₹0 on products/courses/memberships). |
| **Support Contact** | `team@meeticulous.com` (`en`, `hi`) |
| **Official Social Profiles** | LinkedIn (`linkedin.com/company/meeticulous`), Instagram (`instagram.com/meeticulousapp`), Facebook (`facebook.com/meeticulousapp`), X (`x.com/meeticulous`) |
| **Founder** | Shubham Datarkar (`https://meeticulous.com/sndatarkar`) |

---

## 2. Technical AI-Readability Infrastructure (Implemented)

1. **`/llms.txt` (`client/public/llms.txt` + `client/scripts/llmsTxt.mjs`):** Curated overview, accurate plan/commission breakdown, main pages, features, comparisons, profession landings, community Q&A, plus build-time injected blog posts and top help articles.
2. **`/llms-full.txt` (generated at build time into `dist/llms-full.txt`):** Single-file plain-markdown reference containing the full `PLAN_MATRIX` from `plans.js`, key policies, full text of the 10 core help docs, complete 30-term glossary, and full blog index with absolute URLs.
3. **Agentic Resource Discovery (`/.well-known/ard.json` & `/ai-catalog.json`):** Machine-readable discovery manifests pointing agents to `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`, and `/`.
4. **Full HTML for AI Crawlers (`client/middleware.js`):** `AI_BOT_RE` receives full build-prerendered HTML when baked, or server-rendered `/prerender/*` HTML when dynamic/unbaked — never an empty SPA shell.
5. **Separated Crawler Governance (`client/public/robots.txt`):** Explicitly distinguishes AI Search/Citation bots (`OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`) from model-training bots/tokens (`GPTBot`, `ClaudeBot`, `Google-Extended`).

---

## 3. External Authority & Third-Party Recognition Roadmap (P2 — Authentic Only)

AI answer engines synthesize consensus from **trusted third-party sources**, not just first-party pages. Execute authentically (never spam, fake reviews, or manipulative link schemes):
1. **Software Directories (Entity Consistency):** Claim and keep accurate profiles on G2, Capterra, SoftwareSuggest, SaaSworthy, Product Hunt, AlternativeTo, and Crunchbase using the exact positioning and INR pricing above.
2. **YouTube Product Walkthroughs:** Short, clear demos — *"How to accept UPI before an appointment in India"*, *"Setting up a coaching booking page in 5 minutes"*, *"Meeticulous vs Calendly for Indian consultants"*.
3. **Founder-Led LinkedIn Content:** Transparent product engineering, Indian solo-business economics (commission math, GST/TDS clarity, no-show reduction), and customer workflows.
4. **Genuine Customer Reviews:** Invite satisfied active hosts to leave honest reviews on G2/Capterra/Google Business Profile (never incentivized fake reviews).
5. **Relevant Community Participation:** Helpful, non-promotional answers in Indian founder, coaching, freelancing, clinic-management, and creator communities (Reddit, IndieHackers, LinkedIn groups).
6. **Original Research & Partner Citations:** Distribute verified India appointment-booking benchmarks to industry blogs and podcasts once data is ready.
