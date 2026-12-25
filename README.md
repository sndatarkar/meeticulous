<div align="center">
  <a href="https://meeticulous.com">
    <img src="client/public/brand/meeticulous-wordmark.svg" alt="Meeticulous" width="260" />
  </a>

  <p><strong>Thoughtfully bringing people together.</strong></p>
  <p>
    An India-first appointment booking &amp; creator commerce SaaS for independent professionals — coaches, clinics, consultants, mentors, educators, designers, and wellness practitioners.
  </p>

  <p>
    <a href="https://github.com/sndatarkar/meeticulous/actions/workflows/ci.yml">
      <img src="https://github.com/sndatarkar/meeticulous/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
    <img src="https://img.shields.io/badge/Node.js-22.x-339933?logo=nodedotjs&logoColor=white" alt="Node 22.x" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18" />
    <img src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" alt="Vite 5" />
    <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/Payments-Razorpay-0C2451?logo=razorpay&logoColor=white" alt="Razorpay" />
  </p>

  <p>
    <a href="https://meeticulous.com">Live Site</a> ·
    <a href="https://meeticulous.com/pricing">Pricing</a> ·
    <a href="https://meeticulous.com/how-it-works">How It Works</a> ·
    <a href="https://meeticulous.com/help">Help Center</a> ·
    <a href="#local-setup">Developer Quickstart</a>
  </p>
</div>

<br />

<div align="center">
  <img src="client/public/og-image.png" alt="Meeticulous — Thoughtfully bringing people together" width="100%" />
</div>

---

## Overview

**Meeticulous** gives every independent professional a personal booking & selling storefront (`meeticulous.com/<username>`) with upfront **Razorpay** payments (UPI, cards, netbanking), automated **Google Calendar + Google Meet** sync, **email & WhatsApp** reminders, and a full role-based **Admin** back office.

> Think **Calendly + Gumroad + Razorpay**, built India-first with GST/TDS-aware billing, INR pricing, and an integrated operations panel.

This repository is a **monorepo** containing a Vite/React SPA (`client/`) deployed to **Vercel** and a Node/Express API (`server/`) deployed to **Render**, backed by **Supabase** (PostgreSQL + Auth + Storage).

### Table of Contents

| Product & Architecture | Developer & Operations |
|---|---|
| [Key features](#key-features) | [Repository layout](#repository-layout) |
| [Plans & billing model](#plans--billing-model) | [Prerequisites & local setup](#prerequisites) |
| [System architecture](#system-architecture) | [Environment variables](#environment-variables) |
| [Tech stack](#tech-stack) | [Database & migrations](#database--migrations) |
| [Integrations](#integrations) | [Testing & quality](#running-tests) |
| | [CI/CD workflows](#cicd-workflows) |
| | [Key routes & user roles](#key-routes) |
| | [Deployment](#deployment) |
| | [Documentation hub](#documentation) |

---

## Key features

### For Hosts (Creators & Service Providers)
- **Personal mini-site (`/:username`)** — Custom theme color, social links, verified badges showcase, and shareable QR cards.
- **Appointments & availability** — Weekly schedules, buffer times, timezone handling, blocked dates, double-booking prevention, and reschedule flows.
- **Digital products, courses & memberships** — Sell downloadable products, video courses, and gated memberships alongside 1:1 bookings.
- **Guided 10-step onboarding** — From username claim and OTP verification to calendar sync and first service publish.
- **Earnings & payouts** — Real-time earnings overview, full fee/GST/TDS-TCS breakdowns, transaction history, and payout requests.

### For Guests (Clients & Buyers)
- **Frictionless booking** — Book in seconds via email OTP (no account required) or skip OTP when signed in.
- **India-native checkout** — Upfront Razorpay checkout supporting UPI, cards, and netbanking.
- **Automated confirmations & reminders** — Instant booking confirmations, Google Meet links for online sessions, and 24h / 1h reminders over email and WhatsApp.

### For Platform Admins
- **RBAC back office** — 6 scoped roles (`superadmin`, `operations`, `finance`, `support`, `content`, `technical`), 45 DB-seeded permissions, separate bcrypt credential store, 2FA support, lockout enforcement, and append-only audit logs.
- **DB-driven engines** — Configurable subscription plans, rule-based host badge engine, 29-template email engine (queue + retry backoff + live iframe preview), and multi-channel notification controls.
- **Operations center** — Attention queue, maintenance mode toggle, staff management, and delivery logs.

---

## Plans & billing model

Paid plans bill **monthly or annually** via auto-renewing Razorpay Subscriptions. Plan prices, commissions, and limits are **DB-driven and admin-editable** in **Admin → Subscription Plans** — the table below reflects the current live structure:

| Plan | Price (GST incl.) | Appointment Commission | Products, Courses & Memberships |
|---|---|---|---|
| **Starter** | Free forever | 9% all-in | 12% all-in |
| **Pro** | ₹199/mo or ₹1,199/yr | **0%** | 6% all-in |

- Guests pay a flat **₹10 Platform Fee** (GST included) on appointments of ₹300 or more.
- All-in means the rate covers the payment charge, GST on our fees, and TDS/TCS at standard rates, with the host's PAN on file: a Starter host gets ₹910 of a ₹1,000 appointment. On Pro appointments, the host pays only the payment charge (~2.36%) and TDS/TCS.
- Switching tier or billing cadence prorates remaining value into free days on the new plan.

For implementation details, see [docs/payment-model.md](docs/payment-model.md) and [docs/razorpay-webhook-setup.md](docs/razorpay-webhook-setup.md).

---

## System architecture

```mermaid
flowchart LR
    Guest["Guest / Host / Admin Browser"] --> Vercel["Vercel (React 18 SPA + Edge Middleware + Prerendered SEO)"]
    Vercel -->|REST API / JWT| Render["Render (Node 22 + Express 4 API)"]
    Render --> Supabase[("Supabase (PostgreSQL + Auth + Storage)")]
    Render --> Redis[("Redis (Optional Cache / Rate Limit)")]
    Render --> Razorpay["Razorpay (Orders + Subscriptions + Webhooks)"]
    Render --> GCal["Google Calendar API (OAuth + Meet)"]
    Render --> Email["SMTP / Resend / Brevo (Transactional & CRM Email)"]
    Render --> WhatsApp["AiSensy (WhatsApp Notifications)"]
    Render --> AI["Anthropic API (Bolt / Tithi AI Assistant)"]
    Vercel -.-> Obs["PostHog / Sentry (Opt-in Telemetry)"]
    Render -.-> Obs
```

---

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, React Router v6, Framer Motion, GSAP, Lenis |
| **SEO / Prerender** | Puppeteer prerendering + `llms.txt` & OG image pipeline (`client/scripts/`) |
| **Backend** | Node.js **22.x**, Express 4, Helmet, `express-rate-limit`, `express-validator`, Winston |
| **Database & Auth** | Supabase (PostgreSQL + Auth + Storage), `pg` direct pooler for migrations |
| **Payments** | Razorpay (one-off orders, subscriptions, webhooks) |
| **Transactional Email** | Nodemailer (SMTP) + Resend behind provider factory, DB-backed retry queue |
| **Marketing / CRM Email** | Brevo HTTP API (port 443 — PaaS hosts block outbound SMTP) |
| **Messaging** | AiSensy WhatsApp API + Web Push (`web-push`) |
| **Calendar** | Google Calendar API (OAuth2, encrypted refresh tokens) |
| **AI Assistant** | Anthropic SDK (`@anthropic-ai/sdk`) |
| **Testing** | Jest 30 + Supertest (server), Vitest + Testing Library (client) |
| **Analytics & Errors** | PostHog, Sentry (both optional, disabled until keys are set) |
| **Hosting** | API on **Render**, Frontend on **Vercel** |

---

## Integrations

| Integration | Role | Notes |
|---|---|---|
| **Razorpay** | Payments & subscriptions | Checkout `key_id` is served by the API from DB-backed Admin settings, not hardcoded in client env. |
| **SMTP / Resend** | Transactional email | OTPs, booking confirmations, reminders, receipts (29 seeded templates). |
| **Brevo** | Marketing / CRM email | HTTP API over 443. Sending domain must pass SPF/DKIM. |
| **AiSensy** | WhatsApp notifications | DB-configured in Admin UI with per-event channel toggles and delivery logs. |
| **Google Calendar** | Availability + Meet links | OAuth2; refresh tokens encrypted at rest (`GOOGLE_TOKEN_KEY`). |
| **PostHog / Sentry** | Product analytics & errors | Optional; inactive until keys/DSN are configured. |

Marketing & ad tags (GA4, Meta Pixel/CAPI, Clarity, GTM) load **only after user consent** and are opt-in via env.

---

## Repository layout

```text
.
├── client/                  # React SPA (Vite) — deploys to Vercel
│   ├── src/
│   │   ├── pages/           # Route-level views (public, dashboard, admin, onboarding, compare, tools)
│   │   ├── components/      # Shared UI, layout, route guards, QR design system
│   │   ├── context/         # Global auth state (AuthContext)
│   │   ├── services/        # api.js (HTTP client) + supabaseClient.js
│   │   └── styles/          # Tailwind tokens + component classes
│   ├── public/              # Brand assets, robots.txt, llms.txt, .well-known/, OG assets
│   ├── scripts/             # Prerender, llmsTxt, OG verification, Vercel build wrapper
│   ├── middleware.js        # Vercel Edge middleware (permanent-username 301s)
│   └── vite.config.js
├── server/                  # Express API — deploys to Render
│   ├── server.js            # Entry point (default PORT 5000; /health)
│   ├── controllers/         # Domain business logic
│   ├── routes/              # Express routers
│   ├── middleware/          # Auth, RBAC, plan gating, rate limiting, security, error handling
│   ├── services/            # Badge, notification, email, plans, sitemap engines
│   ├── lib/                 # pricingEngine.js, adminPermissions.js, shared utilities
│   ├── config/              # supabase.js client, schema.sql (base schema)
│   ├── migrations/          # 321 incremental SQL migrations
│   ├── scripts/             # migrate.js runner, seed scripts, load-test tools
│   └── tests/               # unit/ + integration/ (Jest)
├── supabase/migrations/     # Supabase-managed migrations
├── .github/workflows/       # CI, Vercel deploy, migration gate, smoke, backup, perf
├── smoke/                   # Post-deploy smoke tests
├── performance/             # Load-test harness + reports
├── docs/                    # Architecture, API, DB, runbooks, audits, roadmaps
├── render.yaml              # Render Blueprint (API prod + staging, client staging)
└── DEPLOYMENT.md            # Step-by-step production bring-up guide
```

---

## Prerequisites

- **Node.js 22.x** (pinned via `engines.node = "22.x"` in both `client/` and `server/`)
- A **Supabase** project (free tier works for local development)
- A **Razorpay** account with **test** API keys
- **SMTP** credentials for transactional email (a Gmail App Password works locally)

> Optional integrations (Google Calendar, Brevo, AiSensy, Anthropic, Redis, PostHog, Sentry) stay off until their keys are set — you can boot and develop locally without them.

---

## Local setup

### 1. Clone & install

```bash
git clone https://github.com/sndatarkar/meeticulous.git
cd meeticulous

# Install dependencies for both apps (separate package.json files)
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Configure environment variables

```bash
# Server
cp server/.env.example server/.env

# Client
cp client/.env.example client/.env
```

Both `.env.example` files are documented inline. Fill in the essential variables listed in [Environment variables](#environment-variables) below.

### 3. Set up the database

Point `server/.env` at your Supabase project and apply the schema + migrations. See [Database & migrations](#database--migrations) and [docs/DATABASE.md](docs/DATABASE.md) for the exact bring-up sequence.

### 4. Seed reference data

```bash
cd server
node scripts/seedEmailTemplates.js      # Required for transactional email flows
node scripts/seedServiceCategories.js   # Service categories
# Optional: seedBotFaqs.js, seedBlogs.js, seedKnowledgeBase.js
```

### 5. Run the development servers

```bash
# Terminal 1 — API (http://localhost:5000, health check at /health)
cd server && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client && npm run dev
```

Open **http://localhost:5173**.

---

## Environment variables

Never commit real secrets — `.env` files are git-ignored. Anything prefixed with `VITE_` is **bundled into the public browser build**, so only publishable keys belong in `client/.env`.

<details>
<summary><strong>Essential Server &amp; Client Variables (click to expand)</strong></summary>

#### Server (`server/.env`)

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development` locally, `production` on Render |
| `PORT` | API port (default `5000`; Render injects its own) |
| `CLIENT_URL` | Canonical frontend origin — locks CORS (`http://localhost:5173` locally) |
| `API_URL` | Public API origin (`http://localhost:5000` locally) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Public (browser-safe) Supabase key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** — server-only full DB access (legacy `service_role` JWT or `sb_secret_…`) |
| `DATABASE_URL` | Supabase Session-mode pooler URI (port `5432`) for `migrate.js` |
| `SUPER_ADMIN_JWT_SECRET` | Signs admin-panel JWTs |
| `SUPER_ADMIN_EMAIL` | Bootstraps the first superadmin account |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Payments (use **test** keys locally) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Transactional email transport |

#### Client (`client/.env`)

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | API base URL (`http://localhost:5000` locally; includes `/api` in prod) |
| `API_ORIGIN` | API origin **without** `/api` — used by Vercel Edge middleware |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Publishable Supabase anon key |

> Razorpay `key_id` is **not** a client env var — the API serves it at checkout time from DB-backed Admin settings.

</details>

---

## Database & migrations

The database runs on **Supabase PostgreSQL** and is organized into:

- `server/config/schema.sql` — Base schema.
- `server/migrations/*.sql` — **321** incremental SQL migration files applied in version order.
- `supabase/migrations/` — Supabase-managed migrations.

**Migration runner (`server/scripts/migrate.js`)** applies a SQL file to a target environment using that environment's `DATABASE_URL` (`.env` for prod, `.env.staging` for staging):

```bash
cd server
npm run migrate:staging -- path/to/migration.sql   # Apply one file to staging
npm run migrate:prod    -- path/to/migration.sql   # Apply one file to prod
node scripts/migrate.js staging --seed             # First-time full schema seed
```

> **Security model:** Row-Level Security (RLS) is enabled across the schema with a **service-role-only write model** — all privileged writes execute through the Express API using `SUPABASE_SERVICE_ROLE_KEY`, never directly from the browser.

For first-time bring-up and RLS rules, see [docs/DATABASE.md](docs/DATABASE.md) and [docs/init-prod-db.md](docs/init-prod-db.md).

---

## Running tests

```bash
# Server (Jest 30)
cd server
npm test                  # All server tests
npm run test:unit         # Unit tests only (gates Render deploys)
npm run test:integration  # Hits live Supabase/SMTP — never run against prod
npm run test:coverage

# Client (Vitest)
cd client
npm test                  # vitest run
npm run test:watch        # Watch mode
npm run test:coverage
npm run smoke             # Client smoke checks
```

CI and deploy gates run **unit tests only** (`npm run test:unit` on server, `vitest run` on client) so automated runs never touch live external credentials. See [docs/TESTING.md](docs/TESTING.md).

---

## CI/CD workflows

All automation lives in `.github/workflows/`:

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | Push / PR to `main`, `release/**` | Runs server Jest unit tests & client Vitest unit tests |
| `deploy-vercel.yml` | Push to `main` | Triggers remote `vercel deploy --prod` (`vitest` → `vite build` → `llms.txt` → prerender) |
| `migration-apply-gate.yml` | PR / push touching migrations | Validates migration ordering and apply safety |
| `smoke.yml` | Post-deploy / scheduled | Runs end-to-end smoke checks against live endpoints |
| `backup.yml` | Scheduled | Automated database backup job |
| `performance.yml` & `pagespeed.yml` | Scheduled / manual | Load-test & Core Web Vitals checks |
| `reseed-bot-kb.yml` | Scheduled / manual | Keeps AI assistant knowledge base in sync |
| `ci-event-drop-recovery.yml` | Scheduled | Recovers dropped analytics/webhook events |

---

## Key routes

| Route | Purpose |
|---|---|
| `/` | Public marketing landing page |
| `/:username` | Public host profile & storefront |
| `/:username/booking/:serviceSlug` | Guest booking & checkout flow |
| `/:username/badges` | Public host badge showcase |
| `/dashboard` | Host dashboard (auth required) |
| `/vendor-register` | 10-step guided host onboarding |
| `/backstage` | Admin login |
| `/super-dashboard` | Admin operations center |
| `/admin/*` | Admin RBAC management sections |

> **Note:** `/backstage` is the real, deliberately obscure admin login route wired in `client/src/App.jsx` and the reserved-namespace config. Do not rename it without updating every reference across client and server.

### User roles

| Role | Access |
|---|---|
| **Host / Vendor** | Publishes services, digital products, courses, and memberships; manages availability, bookings, and payouts |
| **Guest / User** | Discovers hosts and books/buys via OTP or a free account |
| **Admin** | Platform staff signing in at `/backstage` with RBAC sub-roles: `superadmin`, `operations`, `finance`, `support`, `content`, `technical` |

---

## Deployment

- **API → Render:** Configured via [render.yaml](render.yaml) (prod API on `main`, staging API + static client on `staging`). Build runs `npm ci && npm run test:unit`; health check is `/health`. Secrets are marked `sync: false` and managed in the Render dashboard.
- **Frontend → Vercel:** Remote build via `npm run vercel-build` (runs Vitest → Vite build → `llms.txt` generation → Puppeteer prerendering). Environment variables live in Vercel Project Settings.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the complete bring-up checklist (DNS, prod/staging Supabase, OAuth callbacks, and Razorpay webhooks).

---

## Documentation

<details>
<summary><strong>Full Documentation Index (click to expand)</strong></summary>

| File | Covers |
|---|---|
| [docs/PRODUCT_OVERVIEW.md](docs/PRODUCT_OVERVIEW.md) | Product vision, user types, business model |
| [docs/architecture.md](docs/architecture.md) | System diagram, auth flows, data flows |
| [docs/CODEBASE_GUIDE.md](docs/CODEBASE_GUIDE.md) | Module-by-module guide & coding rules |
| [docs/DATABASE.md](docs/DATABASE.md) | Tables, columns, RLS, migration history |
| [docs/API_REFERENCE.md](docs/API_REFERENCE.md) | REST endpoints with request/response shapes |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Local dev setup, env vars, common workflows |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Build pipeline & production deployment |
| [docs/SECURITY.md](docs/SECURITY.md) | Auth model, rate limiting, secrets hygiene |
| [docs/TESTING.md](docs/TESTING.md) | Test structure, commands, coverage |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | Branching, PR process, conventions |
| [docs/OPERATIONS_RUNBOOK.md](docs/OPERATIONS_RUNBOOK.md) | On-call & operational procedures |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Planned milestones and priorities |
| [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | Current state, known issues, next priorities |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | Release notes & sprint history |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architectural decisions and rationale |

</details>

---

## Contributing & project status

- Contribution guidelines and PR conventions are in [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).
- Live project progress, completed modules, and next priorities are tracked in [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and [docs/ROADMAP.md](docs/ROADMAP.md).
