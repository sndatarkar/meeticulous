# 01 — Meeticulous Search & Information Architecture

## 1. Brand Positioning & Entity Hierarchy

**Core Entity Relationship:**  
`Meeticulous` → `Booking & Selling Platform` → `Independent Professionals (Coaches, Clinics, Consultants, Mentors, Educators, Experts)` → `India (INR, UPI, WhatsApp, GST)`

Meeticulous is **not** merely a calendar utility. Its product ecosystem spans:
- **Appointment Booking Infrastructure** (online & in-person slots, buffer/lead time, Google Calendar & Meet sync, booking caps)
- **Online Payment Collection** (Razorpay UPI, cards, netbanking, bank payouts after KYC, GST invoices on platform fees, TDS/TCS statements)
- **Digital Products** (`/:username/products/:slug` — PDFs, templates, eBooks, prompt packs, instant download)
- **Video Courses** (`/:username/courses/:slug` — lifetime-access video courses)
- **Memberships** (`/:username/membership` — recurring monthly tiers & gated community)
- **Professional Profile Pages** (`/:username` — branded mini-site)
- **Client Communication & Growth** (email + WhatsApp reminders, Day-3/Day-21 rebook automation, Client CRM, Creator Intelligence)

---

## 2. Rendering & Delivery Architecture for Search & AI Crawlers

```mermaid
flowchart LR
  Crawler["Googlebot / Bingbot / AI Search Bots"] --> Edge["Vercel Edge + middleware.js"]
  Edge -->|"Baked Static HTML (dist/*/index.html)"| Static["Prerendered Marketing, /for/*, /compare/*, /features/*, /glossary/*, /blog/*, Top Hosts"]
  Edge -->|"/sitemap*.xml Rewrite"| RenderSitemap["Render Express API: sitemapController"]
  Edge -->|"Dynamic /community/*, /lists/*, Unbaked AI Bot Hits, Social Scrapers"| RenderPre["Render Express API: /prerender/*"]
  Edge -->|"Unknown /:username (API 404)"| Real404["HTTP 404 + X-Robots-Tag: noindex"]
  Edge -->|"Renamed /:oldUsername"| Redirect301["HTTP 301 → /:currentUsername"]
  Edge -->|"Human SPA Fallback"| SpaShell["/spa-shell.html (X-Robots-Tag: noindex)"]
```

### Key Architectural Strengths
- **Initial HTML Availability:** Every priority marketing route, `/compare/*`, `/for/*`, `/features/*`, `/glossary/*`, `/blog/*`, `/services/*`, and top host/service pages are pre-rendered into static HTML at build time (`client/scripts/prerender.mjs`), with critical CSS inlined and SEO tags hoisted to the top of `<head>`.
- **Zero Canonical Poisoning on SPA Fallback:** `client/index.html` intentionally omits `<link rel="canonical">` and `<meta property="og:url">`, and `dist/spa-shell.html` carries `X-Robots-Tag: noindex` in `client/vercel.json`.
- **Dynamic Server HTML for Post-Deploy Content:** Community threads (`/community/t/*`), posts (`/community/p/*`), weekly lists (`/lists/*`), and unbaked host/catalog pages are served real server-rendered HTML with full JSON-LD via `server/routes/prerenderRoutes.js`.

---

## 3. Site Taxonomy & Page Hubs

| Hub / Cluster | Canonical URL Pattern | Current Status | Role in Search Architecture |
|---|---|---|---|
| **Core Brand & Product** | `/`, `/appointment-booking-software`, `/pricing`, `/how-it-works`, `/host-fees`, `/become-a-host`, `/enterprise`, `/about` | **Live & Prerendered** | Establishes category authority (`appointment booking software`, `India`, `UPI`) and commercial conversion. |
| **Profession Hub & Landings** | `/solutions`, `/for/:profession` (36 bespoke/templated pages) | **Live & Prerendered** | Captures vertical intent: coaches, doctors, dentists, therapists, CAs, lawyers, tutors, photographers, salons, spas, etc. |
| **Feature Pages** | `/features/:slug` (10 pages) | **Live & Prerendered** | Captures capability intent: online scheduling, payments, Google Calendar, notifications, booking pages, digital products, reviews, availability, analytics, client management. |
| **Competitor Comparisons** | `/compare`, `/compare/:slug` (7 pages) | **Live & Prerendered** | High-intent decision pages: Calendly, Topmate, Setmore, Acuity, SimplyBook.me, Zoho Bookings, Book A Sloth. |
| **Marketplace & Discovery** | `/explore`, `/services`, `/services/:profession`, `/lists`, `/lists/:slug` | **Live (Threshold-Gated)** | Connects supply (verified hosts/services) to buyer demand without indexing thin/empty categories. |
| **Educational & Utility** | `/blog`, `/blog/:slug`, `/glossary`, `/glossary/:slug` (30 terms), `/templates`, `/tools`, `/tools/*`, `/earnings-calculator`, `/help/docs/:slug` (26 articles) | **Live & Prerendered** | Top-of-funnel, mid-funnel, and AEO/GEO citation assets. |
| **Community Q&A** | `/community`, `/community/s/:key`, `/community/t/:slug`, `/community/p/:slug` | **Live (Feature-Flagged)** | Real host/guest Q&A with accepted answers and Q&A schema. |
| **User-Generated Storefronts** | `/:username`, `/:username/:serviceSlug`, `/:username/products`, `/:username/products/:slug`, `/:username/courses`, `/:username/courses/:slug`, `/:username/membership` | **Live (Quality-Gated)** | Indexed only when host is verified, non-banned, `is_indexable !== false`, and has ≥1 active bookable service. |

---

## 4. Recommended Architecture Expansions (Proposed — P1/P2)

Only create new routes when there is distinct search intent and genuine product depth (never near-duplicate keyword variants):
1. **Feature Pages (P1 Proposed):** Evaluate dedicated `/features/courses` and `/features/memberships` once membership/course public adoption justifies standalone pages (avoiding thin stubs).
2. **Comparison Pages (P1 Proposed):** Add `/compare/cal-com-alternative` and `/compare/tidycal-alternative` (see `09-competitor-comparison-policy.md`).
3. **Internal Linking:** Ensure `/appointment-booking-software`, `/pricing`, and `/solutions` cross-link cleanly to `/features/payments`, `/features/notifications`, `/compare/calendly-alternative`, and `/host-fees`.
