# Database Schema — Meeticulous

## Run Order for Fresh Setup
1. `server/config/schema.sql` — base tables + RLS
2. `server/migrations/v1.6_catchup.sql` — all columns through v1.6
3. `server/migrations/v1.7_pricing_snapshot.sql` — commission_applied ✅ applied (all migrations through v3.59 live on both DBs, verified 2026-07-01)

---

## Tables

### profiles
Extends `auth.users`. One row per user (host or guest).
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | References `auth.users(id)` |
| name | TEXT | Display name |
| email | TEXT | |
| role | TEXT | `'host'` or `'guest'` |
| username | TEXT UNIQUE | URL slug for public profile |
| bio | TEXT | |
| tagline | TEXT | Short headline |
| profession | TEXT | |
| profile_image | TEXT | Supabase Storage public URL |
| cover_image | TEXT | Supabase Storage public URL |
| social_links | JSONB | `{ instagram, youtube, linkedin, ... }` |
| theme_color | TEXT | Hex color (plan-gated palette) |
| is_verified | BOOLEAN | Admin-set verification badge |
| page_closed | BOOLEAN | Default false. Public page closed, no new sales; buyers keep access (v3.279, `services/hostPage.js`) |
| reviews_enabled | BOOLEAN | Default true; sign-up sets false for the professions in `STARTS_OFF` (`services/hostReviews.js`). False = no guest reviews asked for, taken or shown; rows are kept (v3.282, `services/hostReviews.js`) |
| plan | TEXT | `'explorer'` \| `'creator'` \| `'professional'` |
| plan_expires_at | TIMESTAMPTZ | Null = no expiry (lifetime) |
| plan_updated_at | TIMESTAMPTZ | |
| google_calendar_connected | BOOLEAN | |
| google_access_token | TEXT | |
| google_refresh_token | TEXT | |
| razorpay_account_id | TEXT | For payouts |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Trigger:** `on_auth_user_created` → auto-creates profile row on Supabase auth signup.

**RLS:**
- SELECT: public (anyone can read)
- UPDATE: `auth.uid() = id`

---

### services
One service per row. Services belong to a host.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| host_id | UUID FK | → `profiles(id)` |
| title | TEXT | |
| description | TEXT | Legacy long description |
| short_description | TEXT | v2 — shown in cards |
| long_description | TEXT | v2 — full details |
| type | TEXT | `'one_on_one'` \| `'group'` \| `'paid_dm'` |
| duration | INTEGER | Minutes |
| price | NUMERIC(10,2) | 0 = free |
| currency | TEXT | Default `'INR'` |
| meeting_mode | TEXT | `'online'` \| `'offline'` |
| thumbnail_url | TEXT | Supabase Storage public URL |
| grace_period_minutes | INTEGER | Default 10 — overlap buffer |
| slug | TEXT | URL slug — **globally unique** (see Indexes below) |
| category | TEXT | Service category slug (v3.22); paired with `primary_category` since v3.60 |
| primary_category | TEXT | Host's profession at time of categorisation (v3.60, PENDING both DBs); NULL unless `category` is also set |
| is_active | BOOLEAN | Default true |
| included_items | JSONB | v2 — what's included |
| excluded_items | JSONB | v2 — what's not included |
| faqs | JSONB | v2 — FAQ array |
| important_note | TEXT | v2 — disclaimer |
| rating | NUMERIC | Cached average rating |
| total_reviews | INTEGER | Cached review count |
| total_bookings | INTEGER | Cached count |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Indexes:**
- `UNIQUE (host_id, slug)` — `services_host_slug_idx`
- `UNIQUE (slug)` — `services_slug_unique_idx` (slug is **globally unique**; two hosts cannot share a slug, even across different hosts)
- `idx_services_prof_cat (primary_category, category) WHERE category IS NOT NULL` — v3.60, PENDING both DBs

**Constraints (v3.60, PENDING both DBs):**
- `fk_services_category FOREIGN KEY (primary_category, category) REFERENCES service_categories(primary_category, slug) ON UPDATE CASCADE ON DELETE RESTRICT` — composite FK; makes cross-profession `(category, primary_category)` pairings unrepresentable. `ON UPDATE CASCADE` repoints services when an admin renames a slug; `ON DELETE RESTRICT` backstops the app-side "in use" 409.
- `chk_category_pair CHECK ((category IS NULL) = (primary_category IS NULL))` — closes the `MATCH SIMPLE` hole (a composite FK ignores rows where any column is NULL): both columns are NULL together or set together.

**RLS:**
- SELECT: `is_active = true`
- INSERT/UPDATE/DELETE: `auth.uid() = host_id`

---

### service_categories
Profession-scoped service category catalog (v3.53). One row per (profession, slug) pair; `slug` is the value stored on `services.category`.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| primary_category | TEXT | Profession slug this category belongs to |
| slug | TEXT | Category slug (unique per profession) |
| name | TEXT | Display label |
| display_order | INTEGER | NOT NULL DEFAULT 0 -- sort position within the profession (v3.53) |
| is_active | BOOLEAN | NOT NULL DEFAULT true -- inactive rows hidden from picker + public pages (v3.53) |
| description | TEXT | v3.60, PENDING both DBs — SEO copy for `/services/:profession` |
| icon | TEXT | v3.60, PENDING both DBs — icon key for `professionIcons.js` |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | NOT NULL DEFAULT now() (v3.53) |

**Constraints (v3.60, PENDING both DBs):**
- `fk_sc_primary FOREIGN KEY (primary_category) REFERENCES categories(slug) ON UPDATE CASCADE ON DELETE RESTRICT` — a category's profession must be a real, live profession.

**Seed:** `server/config/serviceCategorySeed.js` (10 professions, entries as `string | {name, description}`) via `server/scripts/seedServiceCategories.js`; gap-fills `description` where NULL — re-run on both DBs after v3.60 applies.

---

### availability
One row per host. JSONB schedule.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| host_id | UUID FK UNIQUE | → `profiles(id)` |
| weekly_schedule | JSONB | `{ monday: [{start,end},...], ... }` |
| blocked_dates | JSONB | Array of ISO date strings |
| timezone | TEXT | Default `'Asia/Kolkata'` |
| buffer_minutes | INTEGER | Gap between bookings |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**RLS:**
- SELECT: public
- INSERT/UPDATE: `auth.uid() = host_id`

---

### bookings
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| service_id | UUID FK | → `services(id)` |
| host_id | UUID FK | → `profiles(id)` |
| guest_id | UUID FK nullable | → `profiles(id)` (null for unregistered guests) |
| guest_name | TEXT | |
| guest_email | TEXT | |
| guest_phone | TEXT | |
| scheduled_at | TIMESTAMPTZ | UTC |
| status | TEXT | `'pending'` \| `'confirmed'` \| `'cancelled'` \| `'completed'` \| `'no_show'` (v3.45) |
| payment_status | TEXT | `'unpaid'` \| `'paid'` \| `'refunded'` |
| payment_id | TEXT | Razorpay payment ID |
| meeting_link | TEXT | Google Meet URL |
| notes | TEXT | Guest notes |
| vendor_amount | NUMERIC | Pricing snapshot: vendor payout |
| platform_fee_amount | NUMERIC | Pricing snapshot: platform fee |
| all_in | BOOLEAN | Default false. Pricing snapshot: the commission also covered the payment charge and standard TDS/TCS (v3.283, `pricingEngine.isAllInBooking`) |
| commission_applied | NUMERIC | Pricing snapshot: commission (v1.7 — applied live) |
| customer_total | NUMERIC | v2.2 money model: service + platform fee + GST (amount charged online) |
| platform_fee_gst | NUMERIC | v2.2: 18% GST on the platform fee |
| gst_rate | NUMERIC | v2.2: GST rate snapshot (default 0.18) |
| razorpay_fee_actual | NUMERIC | v2.2: actual Razorpay fee at capture (vendor-borne, excl tax) |
| end_at | TIMESTAMPTZ | v2.5: session end; backs the `bookings_no_overlap` exclusion constraint |
| google_event_id | TEXT | Google Calendar event id (online bookings) |
| reminder_24h_sent | BOOLEAN | |
| reminder_1h_sent | BOOLEAN | |
| reschedule_status | TEXT | `'none'` \| `'awaiting_guest_ack'` \| `'acknowledged'` |
| reschedule_ack_token | TEXT | One-time token for guest acknowledgement |
| reschedule_acknowledged_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**RLS:**
- SELECT: `auth.uid() = host_id OR auth.uid() = guest_id`
- INSERT: public (anyone can book)
- UPDATE: `auth.uid() = host_id OR auth.uid() = guest_id`

---

### otp_codes
Booking OTP + password reset OTP storage.
| Column | Type | Notes |
|---|---|---|
| email | TEXT PK | Normalized (lowercase, trimmed) |
| otp | TEXT | 6-digit string |
| phone | TEXT | Optional, default '' |
| type | TEXT | `'booking'` \| `'password_reset'` (default 'booking') |
| expires_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

**RLS:** `deny_all` policy — only supabaseAdmin can access.

---

### plan_purchases
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| vendor_id | UUID FK | → `profiles(id)` |
| plan | TEXT | `'creator'` \| `'professional'` |
| amount | NUMERIC | |
| razorpay_payment_id | TEXT | |
| purchased_at | TIMESTAMPTZ | |

---

### payout_requests
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| host_id | UUID FK | → `profiles(id)` |
| amount | NUMERIC(10,2) | |
| status | TEXT | `'pending'` \| `'approved'` \| `'rejected'` |
| created_at | TIMESTAMPTZ | |
| processed_at | TIMESTAMPTZ | |

---

### products
Digital downloadable products.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| host_id | UUID FK | → `profiles(id)` |
| title | TEXT | |
| description | TEXT | |
| price | NUMERIC | 0 = free |
| file_url | TEXT | Supabase Storage or signed URL |
| thumbnail_url | TEXT | |
| is_active | BOOLEAN | |
| purchase_count | INTEGER | Incremented via DB function |
| created_at | TIMESTAMPTZ | |

---

### product_purchases
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| product_id | UUID FK | → `products(id)` |
| buyer_email | TEXT | |
| buyer_phone | TEXT | |
| buyer_name | TEXT | |
| amount | NUMERIC | |
| razorpay_payment_id | TEXT | |
| download_token | TEXT UNIQUE | Time-limited download link |
| download_expires_at | TIMESTAMPTZ | |
| purchased_at | TIMESTAMPTZ | |

---

### reviews
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| booking_id | UUID FK UNIQUE | → `bookings(id)` |
| host_id | UUID FK | → `profiles(id)` |
| guest_name | TEXT | |
| rating | INTEGER | 1-5 |
| comment | TEXT | |
| created_at | TIMESTAMPTZ | |

---

### app_settings
Key-value store for admin-configurable platform settings.
| Column | Type | Notes |
|---|---|---|
| key | TEXT PK | e.g. `'plan_price_creator'`, `'plan_limits'` |
| value | TEXT | JSON-encoded string |

**Seeded values:**
- `plan_price_creator` = `'99900'` (paise)
- `plan_price_professional` = `'365000'` (paise)
- `plan_limits` = JSON of plan limits

---

## Database Functions
| Function | Purpose |
|---|---|
| `handle_new_user()` | Trigger: auto-create profile on auth.users insert |
| `increment_product_purchase_count(uuid)` | Atomic increment of `products.purchase_count` |
| `post_journal_entry(jsonb)` | **Atomic double-entry posting** (v2.8). SECURITY DEFINER, service-role only (REVOKEd from anon/authenticated). Validates balance (Σdebit = Σcredit, ≥2 lines), is idempotent on `(source_type, source_id)`, writes `journal_entries` + `journal_lines`, then per line updates `account_balances` under row lock (normal-balance sign: ASSET/EXPENSE grow on debit, LIABILITY/REVENUE on credit) and appends a `ledger_entries` row with `balance_after_account`. Returns `journal_entry_id`. Input: `{ source_type, source_id, description?, journal_date?, created_by?, lines:[{account_code, debit\|credit, vendor_id?, order_item_id?, subscription_payment_id?}] }`. Hardened in v2.8.1 (ordered locks, immutability triggers). |

---

## Migration History
| Version | Key Change |
|---|---|
| schema.sql | Base tables: profiles, services, availability, bookings |
| v1.1 | otp_codes table |
| v1.2 | profiles.plan + plan_purchases table |
| v1.3 | services.grace_period_minutes, slug, thumbnail_url, otp_codes.type |
| v1.4 | payout_requests table |
| v1.5 | increment_product_purchase_count function |
| v1.6 | Catch-up: all profile columns (google tokens, razorpay, cover_image etc) |
| v1.7 | bookings.commission_applied column (applied live) |
| v1.9 | notification_providers, notification_events, notification_logs; otp_codes hardening |
| v2.0–v2.5 | badges, plans, payout model, email engine, admin RBAC, Google auth/availability |
| v2.6 | **Campaign platform:** `contacts`, `segments`, `email_campaigns`, `campaign_recipients`; `email_logs.campaign_id` |
| v2.7 | **WhatsApp campaigns:** `whatsapp_templates`; `email_campaigns.whatsapp_template_id` |
| v2.8 | **Financial ledger P1:** `chart_of_accounts` (12 seeded), `journal_entries`, `journal_lines`, `ledger_entries`, `account_balances`, `subscription_payments`; +10 `bookings` columns; `post_journal_entry(jsonb)` RPC; all RLS deny-all (applied live) |
| v2.8.1 | Ledger hardening: ordered account locks, idempotency-race handling, journal/ledger immutability triggers, ledger amount CHECK (applied live) |
| v2.8.2 | Partial unique index on `subscription_payments.razorpay_payment_id` (applied live) |
| v3.60 | **Service category integrity** (`v3.60_service_category_integrity.sql`) — `services.primary_category` + composite FK `fk_services_category` → `service_categories(primary_category, slug)`; CHECK `chk_category_pair`; FK `fk_sc_primary` on `service_categories.primary_category` → `categories(slug)`; partial index `idx_services_prof_cat`; `service_categories.description`/`.icon`; backfill + orphan cleanup. **PENDING both DBs** |

---

## Campaign Platform Tables (v2.6 / v2.7) — applied live

- **contacts** — consented, contactable audience synced from `profiles`+`bookings`+`product_purchases`. Cols: `email` (unique), `phone`, `name`, `user_id`, `contact_type` (vendor|guest|buyer), `email_opt_in`, `whatsapp_opt_in`, `email_suppressed`, `whatsapp_suppressed`, `attributes` JSONB, `source`, `last_synced_at`. Service-role RLS.
- **segments** — saved filter: `definition` JSONB `{ contact_type?, filters:[{field,op,value}] }`, `is_system`. 4 system seeds.
- **email_campaigns** — campaign object (holds email **and** WhatsApp; name is historical). `channel`, `segment_id`, `template_id` (email), `whatsapp_template_id`, `subject_override`, `status` (draft|scheduled|sending|sent|paused|failed), `scheduled_at`, `throttle_per_min`, `stats` JSONB.
- **campaign_recipients** — per-recipient queue: `campaign_id`, `contact_id`, `channel`, `destination`, `status` (queued|sent|failed|skipped), `email_log_id`, `sent_at`.
- **whatsapp_templates** — approved AiSensy templates: `aisensy_campaign_name`, `language`, `body_preview`, `variable_map` JSONB ({"1":"first_name",…}), `param_count`, `approval_status`, `is_active`.

Full design: `docs/communication-campaigns-architecture.md`.

---

## Financial Ledger Tables (v2.8 / v2.8.1 / v2.8.2) — applied live

Double-entry accounting (P1 Ledger Core). All tables RLS **deny-all** (service-role only). Ledger/journal tables are append-only and written exclusively through the `post_journal_entry(jsonb)` RPC (see Database Functions). Money model **v3**. Spec: `docs/superpowers/specs/2026-06-13-financial-ledger-p1-design.md`.

### chart_of_accounts
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| code | TEXT UNIQUE | e.g. `'1000'`, `'4100'` |
| name | TEXT | |
| type | TEXT | `ASSET` \| `LIABILITY` \| `REVENUE` \| `EXPENSE` |
| active | BOOLEAN | default true |
| created_at | TIMESTAMPTZ | |

**12 seeded accounts:** 1000 Bank, 1100 Razorpay Receivable, 2000 Vendor Payables, 2100 GST Payable, 2200 Refund Liability, 4000 Platform Fee Revenue, 4100 Commission Revenue, 4200 Subscription Revenue, 5000 Razorpay Charges (Orders), 5100 Razorpay Charges (Subscriptions), 5200 Settlement Charges, 5300 Refund Losses.

---

### journal_entries
One per business event; UNIQUE `(source_type, source_id)` = idempotency key.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| journal_number | TEXT UNIQUE | `JNL-YYYY-NNNNNN` (from `journal_number_seq`) |
| journal_date | DATE | default CURRENT_DATE |
| source_type | TEXT | `ORDER_PAYMENT` \| `SUBSCRIPTION_PAYMENT` \| `SETTLEMENT` \| `REFUND` \| `ADJUSTMENT` \| `REVERSAL` \| `BANK_TRANSFER` \| `BACKFILL` \| `BACKFILL_SETTLEMENT` |
| source_id | UUID | e.g. booking id / subscription_payment id |
| description | TEXT | |
| created_by | UUID | `admin_users.id`; NULL = system |
| created_at | TIMESTAMPTZ | |

---

### journal_lines
Balanced debit/credit lines per entry (each line: exactly one of debit/credit > 0).
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| journal_entry_id | UUID FK | → `journal_entries(id)` |
| account_id | UUID FK | → `chart_of_accounts(id)` |
| debit | NUMERIC(12,2) | ≥ 0 |
| credit | NUMERIC(12,2) | ≥ 0 |
| vendor_id | UUID | |
| order_id | UUID | future cart structure; NULL today |
| order_item_id | UUID | = `bookings.id` today |
| subscription_payment_id | UUID | |
| created_at | TIMESTAMPTZ | |

---

### ledger_entries
Append-only running-balance log; written ONLY by the RPC.
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| created_at | TIMESTAMPTZ | clock_timestamp ordering (v2.8.1) |
| account_id | UUID FK | → `chart_of_accounts(id)` |
| order_id | UUID | |
| order_item_id | UUID | |
| vendor_id | UUID | |
| subscription_payment_id | UUID | |
| journal_entry_id | UUID FK | → `journal_entries(id)` |
| ledger_type | TEXT | `DEBIT` \| `CREDIT` |
| debit | NUMERIC(12,2) | |
| credit | NUMERIC(12,2) | |
| balance_after_account | NUMERIC(14,2) | account balance after this line |

---

### account_balances
One row per account; updated under row lock inside the RPC (auto-seeded).
| Column | Type | Notes |
|---|---|---|
| account_id | UUID PK | → `chart_of_accounts(id)` |
| balance | NUMERIC(14,2) | default 0 |
| updated_at | TIMESTAMPTZ | |

---

### subscription_payments
Records each vendor plan charge (PRD §5.4). Partial unique index on `razorpay_payment_id` (v2.8.2).
| Column | Type | Notes |
|---|---|---|
| id | UUID PK | |
| vendor_id | UUID | |
| plan_type | TEXT | |
| plan_price | NUMERIC(12,2) | |
| gst_amount | NUMERIC(12,2) | 18% of plan price |
| total_charged | NUMERIC(12,2) | plan_price + gst |
| razorpay_fee | NUMERIC(12,2) | platform-borne (expense) |
| razorpay_tax | NUMERIC(12,2) | |
| razorpay_payment_id | TEXT | partial-unique (v2.8.2) |
| razorpay_order_id | TEXT | |
| razorpay_subscription_id | TEXT | NULL until P5 (recurring mandate) |
| paid_at | TIMESTAMPTZ | |
| revenue_recognized_at | TIMESTAMPTZ | |
| billing_period_start / _end | DATE | |
| status | TEXT | default `'paid'` |
| created_at | TIMESTAMPTZ | |

---

### bookings — new ledger columns (v2.8)
Added to the existing `bookings` table (old rows keep original snapshots):
| Column | Type | Notes |
|---|---|---|
| paid_at | TIMESTAMPTZ | stamped on verifyPayment |
| completed_at | TIMESTAMPTZ | stamped on completeBooking |
| revenue_recognized_at | TIMESTAMPTZ | |
| settled_at | TIMESTAMPTZ | P2 |
| commission_gst | NUMERIC(12,2) | GST **inside** `commission_applied` (money model v4: commission is GST-inclusive) — never add the two |
| razorpay_tax_actual | NUMERIC(12,2) | fee stored split (fee_actual + tax_actual) |
| commission_percentage | NUMERIC(5,2) | snapshot |
| vendor_plan_type | TEXT | snapshot |
| settlement_status | TEXT | default `'pending_completion'`; → `eligible_for_settlement` \| `not_eligible` on complete |
| revenue_recognition_status | TEXT | default `'pending'`; → `recognized` on complete |

---

## Migration Status Log (moved from CLAUDE.md, 2026-11-28)
Per-migration applied/pending record with verification notes. Newest state wins where entries disagree; the 2026-11-17 "Live state re-verified" entry overrides older ones. Add every new migration here, not in CLAUDE.md.

**Applied 2026-12-24: `v3.277_intel_archive_bucket.sql`** (founder's yes). Created the private `intel-archive` bucket the analytics prune archives to; verified live: private, no storage policies.

**Applied 2026-12-24: `v3.276_mask_logged_codes.sql`** (founder's yes), after release 1.4.0 was live on Render. Verified: 42 `email_logs` rows masked, 0 left; no WhatsApp row needed it; row counts unchanged.

All migrations through **v3.57 are APPLIED** on both prod (Mumbai `PROD_PROJECT_REF`)
and staging (Tokyo `STAGING_PROJECT_REF`), verified by live schema introspection.
Items previously listed here as pending are now live:
- **v1.7** (`bookings.commission_applied`) — applied.
- **v3.53** (profession-scoped `service_categories` redesign + `seedServiceCategories.js`) — applied.
- **v3.57** (two partial `bookings` indexes for host paid-booking reads) — applied 2026-07-01.

- **v3.81** (`v3.81_host_documents_permissions.sql`) — applied 2026-07-16 on BOTH DBs and
  verified: `operations` now holds `documents.view` / `documents.manage` (32 → 34 perms,
  matching `lib/adminPermissions.js` exactly); `support` deliberately holds neither; `super`
  is wildcard and untouched. Takes effect on each admin's NEXT login (permissions are
  embedded in the admin JWT at sign-in — an ops admin logged in before this still 403s on
  host documents until they re-login).

- **v3.88** (`v3.88_profiles_og_card.sql`) — applied 2026-07-19 on BOTH DBs (prod 59
  profiles + staging 7 defaulted to og_status='none'). Adds host OG share-card columns
  (og_image/og_status/og_generated_at/og_version/og_hash/og_error) + status check +
  partial pending index. Code keeps a schema fallback (hostController strips og_status
  on "column not found"). Cards generated off-Render via `client/scripts/generateHostOgImages.mjs`
  (blog pipeline clone) → Supabase images/host-og/.

- **v3.89** (`v3.89_bot_escalations.sql`) — applied 2026-07-20 on BOTH DBs. Adds
  `bot_escalations` + `bot_escalation_replies` (Tithi, formerly Bolt, human-handoff records + admin reply
  thread; additive, RLS-on/no-policy/service_role-only). escalationService keeps the
  code-side schema fallback (degrades to email-only on "table/column missing"). See
  `docs/bolt-escalation-flow.md`.

- **v3.90** (`v3.90_bot_escalation_rating.sql`) — applied 2026-07-20 on BOTH DBs. Adds
  `bot_escalations.rating` (1–5 post-handoff satisfaction). Additive, schema-fallback safe.

- **Host notification system** (audit "Host Signal", PRs #855–#859) — applied 2026-08-29 on
  BOTH DBs via Supabase MCP and verified identical (prod `PROD_PROJECT_REF` + staging
  `STAGING_PROJECT_REF`). All additive + schema-fallback safe in `utils/inAppNotify.js`:
  - **`v3.130_notification_in_app_channel.sql`** — `notification_events.in_app_enabled`
    (in-app becomes a NotificationEngine channel) + seeds `SUBSCRIPTION_HALTED` and
    `REFERRAL_REWARD_RELEASED` event rows. **Filename note:** number collides with
    `v3.130_merge_lead_rows_fn.sql` (CRM) — cosmetic only, both applied, Supabase names
    migrations independently. Also seeded 2 matching `email_templates` rows (audience
    `vendor`) via `scripts/seedEmailTemplates.js` shape.
  - **`v3.131_in_app_notifications_dedupe.sql`** — `in_app_notifications.dedupe_key` +
    partial unique index `(user_id, dedupe_key)` (stops reconciler/cron double-inserts).
  - **`v3.132_in_app_notifications_resolution.sql`** — `in_app_notifications.resolved_at`
    (a notice self-clears once the host fixes the problem; `resolveInApp` wires KYC-approved
    → clears `KYC_REJECTED`, subscription charge → clears `SUBSCRIPTION_HALTED`).

- **Relationship engine Phase 2** (audit follow-on, PRs #925/#927/#928/#931/#936) — merged 2026-09-02.
  Only PR-9 needed a migration; the rest are code-only (governor, health signals, sends-proof, two-clock):
  - **`v3.139_touch_rec_guest_subject.sql`** — applied 2026-09-02 on BOTH DBs (staging Tokyo
    `STAGING_PROJECT_REF` first, then prod Mumbai `PROD_PROJECT_REF`) via Supabase MCP and
    verified identical (10 columns present on each): `touch_recommendations.contact_id` (FK
    contacts, ON DELETE CASCADE) lets a guest rec set `subject_type='guest'` + `contact_id` with a
    null `lead_id`; `contacts` gains the same touch-clock columns as leads' v3.133
    (`last_meaningful_interaction_at` / `last_meaningful_channel` / `meaningful_interaction_count` /
    `last_automated_touch_at` / `last_activity_at`) and the health columns from v3.135
    (`health_state` CHECK + `health_score` / `health_signals` / `health_computed_at`). Additive,
    RLS unchanged (service-role only). Code is schema-fallback safe (`guestRelationshipEngine`
    skips the health write, `deskService` guest query fails soft) so it was safe before apply.
  - **CRM is OFF until 2027-01-01 (founder decision 2026-11-26).** `crm_admin_sends` was flipped
    **OFF** on 2026-11-26, and the new `crm_automation` flag (ships OFF, fail-closed, PR #454) gates
    EVERY CRM background job — attribution, lifecycle + guest engines, list engagement, second-touch,
    send queue, sequence steps, follow-up + cold-call reminders, cold-call recap. Turn both back on in
    Admin → Feature flags in January. The CRM admin pages and manual cold calling work with them off.
  - **`crm_admin_sends` — the CRM master send switch.** On the current Meeticulous DB
    (`spquowzrefozmrzoszkf`) it was **ON** from 2026-11-12 until 2026-11-26 (see the line above; on 2026-11-01 it was OFF and no CRM email had
    been sent from this DB). The history below is from the old Mumbai/Tokyo DBs: it was enabled on
    prod Mumbai since 2026-08-27 (~100+ real messages) and staging Tokyo since 2026-09-02.
    When it is ON: Phase 2 is therefore NOT advisory-only on
    prod — the governor cap (1/48h per subject), quiet-hours (09–20 IST), do-not-contact and
    email/WhatsApp opt-out gates are the live guardrails on every send (see `sendGate`/`touchGovernor`).
    To pause all CRM sends instantly: `UPDATE feature_flags SET enabled=false WHERE key='crm_admin_sends'`
    (fail-closed; effective within the 60s flag cache). Runbook + flip history in `docs/current-work.md`.

- **v3.180** (`v3.180_remove_old_brand.sql`) — applied 2026-11-01 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`, the only DB reachable now): old brand removed from 98 published blogs,
  6 CRM templates, a badge slug and 5 column defaults; lead status `'customer'` added (transitional —
  the old value is still accepted). `bot_faqs` re-synced from `botFaqs.json` the same day.
- **v3.181** (`v3.181_drop_old_lead_status.sql`) — applied 2026-11-01 after the release went live on
  Render: `leads_status_check` + `merge_lead_rows` now carry only `'customer'`.
- **v3.182** (`v3.182_crm_cold_senders.sql`) — applied 2026-11-01 and **activated**: CRM mail to
  leads sends via Brevo from `crm_shubham` ("Shubham | CEO, Meeticulous" <shubham@mail.meeticulous.in>,
  cold outreach on the separate `.in` root; replies → shubham@meeticulous.com) and `crm_tithi`
  ("Tithi at Meeticulous" <tithi@news.meeticulous.com>, lifecycle to opted-in hosts, kept OFF the cold
  root; replies → team@meeticulous.com). Brevo-authenticated domains: `mail.meeticulous.in`,
  `news.meeticulous.com` — NOT `team.meeticulous.com` (Resend only), so a CRM sender must never point
  there. Durga/Sujata have no sender rows: their sequence steps were moved to Tithi (2026-11-01).
  Only takes effect while `crm_admin_sends` is ON. Off switch: `UPDATE email_senders SET active=false
  WHERE sender_key IN ('crm_shubham','crm_tithi');`.
- **v3.183** (`v3.183_lead_reply_intent.sql`) — applied 2026-11-02 on the Meeticulous DB:
  `leads.last_reply_intent` (AI label on the latest CRM email reply, written by
  `brevoInboundController` via Brevo inbound parsing on `reply.meeticulous.in`).
- **v3.184** (`v3.184_founding_plan.sql`) — applied 2026-11-03 on the Meeticulous DB after release #116
  shipped: archived `premium_founding` plan row (copy of Pro at today's price; Pro checkouts land there
  while founding spots are open), `vendor_metrics.is_founding_member` + automatic "Founding Member" badge,
  phantom `subscription_plans.features` keys dropped. Email templates reseeded the same day (Pro Taste ×3
  + FOUNDING_SPOTS_LOW inserted, 22 refreshed to the banner designs; all 54 md5-match `config/emailTemplates.js`).
- **v3.185** (`v3.185_platform_reviews.sql`) — applied 2026-11-03 on the Meeticulous DB and verified
  (14 cols, RLS on / no policies, checks + 2 indexes): `platform_reviews` = reviews OF Meeticulous from
  `/submit-review` (one per signed-in account). Public only when `status='approved'` AND
  `consent_public`; approved in Admin → Content → Testimonials (`cms.manage`).
- **v3.185** (`v3.185_community.sql`, community) — applied 2026-11-03 on the Meeticulous DB (founder-approved):
  18 `community_*` tables (schema for ALL community phases), counter triggers, 5 seeded spaces,
  3 `COMMUNITY_*` notification_events. RLS on, no policies. The 3 matching `email_templates` rows were
  inserted on their own (NOT via `seedEmailTemplates.js`, which overwrites every template). All four
  `community*` flags ship OFF + fail-closed.
  **Filename note:** number collides with `v3.185_platform_reviews.sql` — cosmetic only, both applied
  (Supabase names migrations independently; this one is `v3_185_community`).
- **v3.186** (`v3.186_lockdown_anon_rpc_and_views.sql`) — applied 2026-11-03 on the Meeticulous DB
  (founder-approved, verified + advisor clean): revoked anon/authenticated EXECUTE on all 13 `SECURITY
  DEFINER` functions (service_role only) and made `host_activation` / `host_activation_funnel` /
  `vendor_metrics` `security_invoker` with no anon/auth access — before this the public anon key could
  read every host's name/email/phone via `host_activation`. New postgres-owned functions no longer get
  anon EXECUTE by default: **a function the browser must call needs an explicit GRANT**, and every new
  view must set `security_invoker = true` (guarded by `tests/unit/lockdownAnonRpcMigration.test.js`).
- **v3.187** (`v3.187_email_template_seed_hash.sql`) — applied 2026-11-03 on the Meeticulous DB:
  `email_templates.seed_hash` (nullable). Production boot runs `services/email/templateSync.js`, which
  pushes `config/emailTemplates.js` copy into the DB and KEEPS rows edited in the admin editor
  (row content ≠ its seed_hash). Off switch: `EMAIL_TEMPLATE_SYNC=off`. Manual: `node scripts/seedEmailTemplates.js [--force]`.
- **Live state re-verified 2026-11-17 (read-only query against the live DB) — where an older entry
  disagrees, this wins.**
  **Everything is now ON.** The seven nudge tracks — `activation_nudges`, `dormant_nudges`,
  `review_nudges`, `festival_nudges`, `human_moments`, `empathy_track`,
  `community_email_onboarding` — were switched back on after `utils/notificationDedupe.js` shipped
  and was wired into the nudge services themselves (activationNudges, dormancyNudges, empathyScans,
  festivalGreetings, community/onboardingSequence), which was the condition for re-enabling them.
  **These send real email and WhatsApp.** Rollback: set the keys back to `false`.
  `community_v2`, `community_ads` and `coupons` are ON too. Founder decision: test in prod.
  `tds_tcs_v2` is ON (2026-11-17) — see its own entry below; with it OFF the legacy flat 1% + 1%
  ignored `hasGstin` and would have taken GST TCS from hosts with no GSTIN to credit it to.
  Applied: v3.188, v3.199, v3.200, v3.201, v3.205, **v3.204_coupons (2026-11-17)**.
  **Not applied:** v3.191, `v3.203_admin_token_version` (admin session revocation is inert until it is).
  Open findings from the 2026-11-12 audit: `docs/audit-2026-11-12.md`.
- **Open security gap found 2026-11-17 (not fixed):** 149 public tables still grant `TRUNCATE` to
  `anon` and `authenticated`. v3.206 revoked INSERT/UPDATE/DELETE but not TRUNCATE, and RLS does not
  cover TRUNCATE. Not currently reachable — PostgREST exposes no TRUNCATE verb, so the publishable
  key has no route to it — but it is the same posture v3.206 set out to close and wants a follow-up
  migration. The second half of this finding — `increment_coupon_redemption` (v3.204) being
  SECURITY DEFINER with no `SET search_path` — is **FIXED** by v3.221 below.
- **v3.188** (`v3.188_host_linkedin_login_flag.sql`) — applied (confirmed 2026-11-12). Was listed PENDING: apply before/at merge of the LinkedIn
  host login release: seeds the `host_linkedin_login` flag OFF (`ON CONFLICT DO NOTHING`). The registry
  entry also carries `enabled: false`, so a boot before the migration still creates it OFF.
- **v3.189** (`v3.189_maroon_color_defaults.sql`) — applied 2026-11-04 on the Meeticulous DB and verified:
  `profiles.theme_color` + `email_settings.brand_color` defaults `#FE5100` (old orange) → `#960D32`;
  the 3 profiles + 1 email_settings row still on orange repainted.
- **v3.190** (`v3.190_plan_gifts.sql`) — applied 2026-11-04 on the Meeticulous DB and verified (24 cols,
  RLS on / no policies, 7 checks, 3 FKs, partial unique index = one active gift per host):
  `plan_gifts` = gifted (complimentary) Pro from the super admin (`planGiftService`, PR #138) + 3
  `notification_events` (`PLAN_GIFT_RECEIVED/ENDING/ENDED`, email + in-app on, WhatsApp OFF until
  the AiSensy templates are approved). A gift is plain `premium` with `plan_expires_at` = gift end.
  share_*/forward_* columns are for PR C (share-to-extend, pay-it-forward), unused until then.
- **v3.191** (`v3.191_support_sla.sql`) — **PENDING**, apply at merge of the support SLA nudge:
  `support_threads.sla_waiting_since` (set by a trigger on entering `waiting`) + `sla_alerted_clock` /
  `sla_alerted_level`. Additive. Until applied the `support-sla-nudge` job fails closed and sends nothing.

- **v3.206** (`v3.206_lockdown_anon_writes.sql`) — applied 2026-11-12 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified (0 INSERT/UPDATE/DELETE grants remain for `anon`/`authenticated`).
  Project-audit C1 fix: REVOKEs write on all public tables from anon/authenticated + sets that as the
  default privilege for future postgres-owned tables, closing a hole where a signed-in user could write
  `plan`/`is_verified`/`payment_status`/payouts straight through the publishable key (browser only uses
  supabase-js for auth+realtime, never PostgREST writes — verified, so no app impact). REVOKE-only, so
  rollback is a re-GRANT; the permissive write POLICIES are left in place (unreachable with no grant).
  Companion to v3.205 (profiles column SELECT) + v3.186 (functions + views). Shipped with PR #292.
- **v3.221** (`v3.221_coupon_fn_search_path.sql`) — applied 2026-11-17 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified: `increment_coupon_redemption` now pins
  `search_path = public, pg_temp`. Closes the open finding above. It was the ONLY one of 15
  `SECURITY DEFINER` functions in `public` with a mutable path (measured, not assumed). Such a
  function runs as its OWNER, so whatever the CALLER's search_path resolves `coupons` to is what
  runs with owner rights. **pg_temp is NAMED** because Postgres searches the temp schema FIRST
  whenever pg_temp is absent from the path — so the bare `= public` form used by v3.205 and v3.25
  still permits a temp-table shadow (residual; those two are applied and left alone). Barely
  exploitable today: EXECUTE is postgres + service_role only, and service_role can already write
  `coupons` directly. It matters the day someone grants EXECUTE to `authenticated`, which CAN
  create temp tables. ALTER-only, so body and ACL untouched — grants verified unchanged after.
  Rollback: `ALTER FUNCTION public.increment_coupon_redemption(uuid) RESET search_path;`. Guarded:
  `tests/unit/lockdownAnonRpcMigration.test.js` now fails ANY `SECURITY DEFINER` definition in a
  migration from v3.186 on that does not pin search_path. Shipped with PR #375.
- **v3.222** (`v3.222_course_fn_search_path.sql`) — applied 2026-11-17 on the Meeticulous DB and
  verified (`search_path=public, pg_temp`; still SECURITY INVOKER; `courses` untouched; every
  function we own now pins its path, 0 remaining).
  Pins `increment_course_purchase_count`, the last entry in the Supabase
  `function_search_path_mutable` lint. NOT v3.221's risk class: this one is SECURITY INVOKER, runs
  with the caller's own rights, no privilege escalation — it is fixed so the lint reads zero and the
  next finding in it is a real one. Of 338 unpinned functions in `public`, 337 are extension-owned
  (btree_gist, pg_trgm and vector are all installed in public — a separate, lower advisor warning);
  exactly one was ours.
- **v3.225** (`v3.225_membership_charges.sql`) — applied 2026-11-19 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified: 37 columns, 7 indexes, RLS ON with no policies, 0
  anon/authenticated INSERT/UPDATE/DELETE grants (v3.206 default privileges held), 0 rows.
  `membership_charges` = one row per successful membership charge. Until it existed, a charge
  left NO trace: the webhook moved `current_period_end` forward and dropped the payment entity,
  so membership revenue was invisible to `routeAutoPayoutService` (needs a payment id),
  `settlementService` (sums `bookings.vendor_amount`), `withholdingReportService` and
  `gstExportService` — all of which read rows. The payout gap was a RECORD gap.
  Money snapshot comes from `lib/pricingEngine` (same engine as bookings), so commission and
  TDS/TCS match for the same host. No platform fee on top — the tier price is what Razorpay
  bills — so `platform_fee_amount` is 0 and `customer_total` is the amount charged. Unique
  indexes on `razorpay_payment_id` / `razorpay_order_id` are the idempotency guard: a duplicate
  row would later become a duplicate payout. Additive; `services/membershipCharges.js` keeps a
  schema fallback and swallows write failures, so bookkeeping can never cost a member the
  access they paid for. **This records money; it does not move any** — the Route rail,
  settlement/statutory reads and refund reversal are the next slices (PR #405).
- **v3.226** (`v3.226_community_post_collaborators.sql`) — applied 2026-11-21 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified (5 cols, RLS ON / no policies, 3 indexes = PK + unique
  `(post_id, profile_id)` + `profile_id`, 2 cascade FKs, `COMMUNITY_COLLABORATOR_ADDED` event seeded
  in_app=true/email=false). `community_post_collaborators` = up to 2 credited collaborators per
  community post (instant credit + in-app notify; shown on the post and on each collaborator's
  profile feed). Cap-2 + self-exclusion live in `communityController.createItem`, not the DB. Shipped
  with PR #412 behind `community_collaborators` (ships OFF). Code is schema-fallback safe
  (`store.loadCollaboratorsByPost` / `listAuthorPosts` degrade to empty/author-only), so the migration
  was safe to apply before the code deploys. Only takes effect once the flag is flipped.
- **v3.217** (`v3.217_creator_intelligence.sql`) — applied 2026-11-18 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified: the 5 Creator Intelligence tables (`analytics_events`,
  `analytics_daily`, `analytics_daily_dim`, `booking_attribution`, `benchmark_daily`), the
  `profiles.intel_revenue_target` column, RLS ON all 5 (no policies, service_role only — v3.186/v3.206
  posture), and anon/authenticated REVOKED. Additive; code is schema-fallback safe (intel-rollup /
  intel-prune wrap each day in try/catch and no-op on a missing table), so it was safe to ship on
  release/2026-11 before apply. Intel stays dark until `analytics_ingest` is flipped ON (ships OFF:
  the collect endpoint returns 202 and drops). Shipped with PRs #366 (foundation) / #367 / #371.
- **v3.218** (`v3.218_analytics_size_fn.sql`) — applied 2026-11-18 on the Meeticulous DB and verified
  (fn executes, returned 40960 bytes): `analytics_events_size_bytes()` (SECURITY DEFINER, pins
  `search_path = public, pg_catalog`, EXECUTE granted to service_role ONLY). Feeds the ingest size
  guard, sampled by intel-rollup/intel-prune, never called on the ingest path. **Filename note:**
  number collides with `v3.218_community_membership.sql` (membership) — cosmetic only, both applied,
  Supabase names migrations independently. Shipped with PR #371.
- **v3.227** (`v3.227_catalog_sort_order.sql`) — applied 2026-11-26 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`, founder-approved) and verified: nullable `sort_order integer` (no
  default) on `services` / `products` / `courses` + `idx_{table}_host_sort (host_id, sort_order)`;
  still 0 anon/authenticated write grants. The host-set Catalog order (Kept Catalog reorder,
  `PUT /api/{services,products,courses}/reorder`). NULL = never placed; every read sorts
  `sort_order NULLS LAST, created_at DESC` (`services/catalogOrder.js`), so untouched hosts keep
  newest-first. Code is schema-fallback safe (order read in its own query; reorder answers 409
  without the column). Rollback: `ALTER TABLE … DROP COLUMN IF EXISTS sort_order` on the three.
- **v3.228** (`v3.228_membership_tier_cover.sql`) — applied 2026-11-27 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified: `community_membership_tiers.cover_url` + `description`
  (nullable text, `tier_description_len` check ≤ 600). Tier cover + description on the Kept tier
  cards (PR #461). Additive; `membershipController` keeps a schema fallback (writeTier retries
  without the two columns). Rollback: `DROP COLUMN IF EXISTS` on both.
- **v3.229** (`v3.229_clean_catalog_slugs.sql`) — applied (verified 2026-11-27 on the Meeticulous DB:
  `legacy_slugs` present on `products` + `courses`, 0 `demo-` product slugs left). From the profile SEO
  overhaul (`feat/profile-seo-overhaul`). **Filename note:** number collides with `v3.229_pricing_v2.sql`
  (pricing v2) — cosmetic only, both applied. Adds `legacy_slugs text[] NOT NULL DEFAULT '{}'` to
  `products` + `courses` and strips the `demo-` prefix from their slugs (old slug moved into
  `legacy_slugs`; per-host clash → `-2`, `-3`). Idempotent + additive. Old URLs keep resolving:
  `services/catalogSlug.js` looks up slug → id → legacy_slugs and the page / bot shell 301s to
  `/:username/products|courses/<slug>`. Code is schema-fallback safe (no column = the legacy lookup
  is "not found"). Verify + rollback queries are in the file header.
- **v3.229** (`v3.229_pricing_v2.sql`) — applied 2026-11-27 on the Meeticulous DB (`spquowzrefozmrzoszkf`),
  SCHEMA ONLY, and verified: `subscription_plans.commission_rates` (jsonb, all 8 rows NULL) and
  `bookings.platform_fee_gross` (numeric 10,2); no anon/authenticated write grants. Dormant until
  pricing-v2 code reads them (NULL rates → `planService` falls back to `commission_percentage`).
  `bookings.platform_fee_amount` now means the TAXABLE (ex-GST) fee once the fee goes GST-inclusive;
  the applied commission rate keeps living in the existing `bookings.commission_percentage` snapshot.
- **v3.230** (`v3.230_pricing_v2_values.sql`) — applied 2026-11-28 on the Meeticulous DB right after
  release #475 went live, and verified: Pro 168.64 / 1016.10 ex-GST (= ₹199.00 / ₹1,199.00), founding
  761.86 (= ₹898.99), Starter limits crm 50 / reminder_flows 2 / followup_flows 1 / categories 1 /
  digital_products -1, `commission_rates` on free + Pro rows, `insights:-1` on Pro + legacy paid, and the
  free rows' `commission_percentage` scalar 5 → 9 (the upgrade page and onboarding print it).
- **v3.231** (`v3.231_purchase_commission.sql`) — applied 2026-11-27 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified: `commission_percentage` / `commission_applied` (NOT NULL 0) /
  `commission_gst` (NOT NULL 0) / `commission_taxable` on `product_purchases` (54 rows) and
  `course_purchases` (21 rows), all existing rows at 0; no anon/authenticated write grants. Dormant until
  the pricing-v2 code deploys (it writes the product/course commission snapshot).
- **v3.232** (`v3.232_pro_no_appointment_band.sql`) — applied 2026-11-28 on the Meeticulous DB and
  verified: Pro + founding `commission_rates` band keys set to null — founder ruling: no ₹25,000 ceiling,
  Pro is 0% on appointments however much the host earns (goods stay 4%). Band code stays, dormant.
- **v3.237** (`v3.237_support_p0.sql`) — applied 2026-12-09 on the Meeticulous DB (`spquowzrefozmrzoszkf`,
  founder-approved, PR #559) and verified (2 SLA cols on bot_escalations, 2 notification_events rows email ON /
  WhatsApp OFF, 2 active email_templates; reply template dry-rendered with HTML in {{preview}} escaped). Adds `bot_escalations.sla_alerted_clock` / `sla_alerted_level` (escalation SLA dedupe,
  mirrors v3.191), `notification_events` rows `SUPPORT_REPLY` / `SUPPORT_RESOLVED` (email ON, WhatsApp OFF),
  and their two `email_templates` (inserted singly, guarded by NOT EXISTS). Code degrades without it: no
  escalation SLA alerts, and the reply/resolve emails find no template (bell still lands).
- **v3.238** (`v3.238_support_category.sql`) — applied 2026-12-09 on the Meeticulous DB (`spquowzrefozmrzoszkf`,
  founder-approved, PR #560) and verified (column `category text`, CHECK `support_threads_category_check` present). Adds `support_threads.category` + CHECK on payout|kyc|bookings|billing|bug. Code degrades without it.
- **v3.239** (`v3.239_support_p1b.sql`) — applied 2026-12-09 on the Meeticulous DB (`spquowzrefozmrzoszkf`,
  founder-approved, PR #568) and verified: `support_threads.ai_brief` (text) + `ai_brief_at` (timestamptz), private
  `support` bucket (2 MB, JPG/PNG/WEBP). `scripts/moveSupportAttachments.js --apply` ran the same day: 1/1 public
  support screenshot moved to `support://…`, public copy deleted (old URL now 4xx).
- **v3.248** (`v3.248_course_compare_price_coupons.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-requested) and verified: `courses.compare_price` (+ CHECK > 0), `course_purchases.coupon_id` / `discount_amount`, RPCs `claim_coupon_redemption` (atomic, honours active/expiry/max_redemptions) and `release_coupon_redemption` (floors at 0) — SECURITY DEFINER, `search_path` pinned, anon has no EXECUTE, service_role does. Course compare price + promo codes; `courseController` falls back when absent. Verify + rollback in the file header.
- **v3.247** (`v3.247_course_delivery.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (`spquowzrefozmrzoszkf`, founder-requested) and verified: 4 columns, `uq_course_purchases_free_buyer` index (pre-check: 0 duplicate free rows), all 6 live courses `watch`, 0 previews. Course page v2 + checkout: `courses.delivery_mode` ('watch'|'online', default 'watch', CHECK), `courses.access_url` (Drive folder link for 'online'), `course_lessons.is_preview` (free-preview lessons), `course_purchases.buyer_google_email`. Additive, RLS already on (service role only), no grants. `courseController` falls back to the legacy columns until applied. Verify + rollback in the file header.
- **v3.241** (`v3.241_badges_v2.sql`) — applied 2026-12-09 on the Meeticulous DB (`spquowzrefozmrzoszkf`) and
  verified: private `profiles.business_email` + `business_email_verified_at` (anon/authenticated hold only
  REFERENCES, no SELECT), partial unique index `profiles_business_email_verified_uniq`, `badges.earn_action`
  set on 8 badges. Badges v2 (PR #578); `badges_v2` flag still OFF.
- **v3.236** (`v3.236_push_subscriptions.sql`) — applied 2026-12-09 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`) and verified (12 cols, RLS ON / 0 policies, 0 anon/auth grants, 3 indexes,
  4 constraints, `web_push` flag row OFF, 0 rows). Web Push Phase 1 (PR #539):
  `push_subscriptions` (one row per device: endpoint + p256dh/auth keys, `failure_count`,
  `marketing_opt_in` reserved for Phase 2) + seeds the `web_push` flag OFF. RLS on / no policies /
  anon+authenticated revoked. Additive; `services/push/webPush.js` fails soft without it. Needs Render
  env `VAPID_PUBLIC_KEY` + `VAPID_PRIVATE_KEY` (generate once with `npx web-push generate-vapid-keys`
  in server/; never rotate casually — every device subscription is bound to the public key).
  Rollback: `DROP TABLE IF EXISTS push_subscriptions;`.
- **v3.243** (`v3.243_community_post_embeds.sql`) — **APPLIED 2026-12-10** (verified live: 6 columns, PK, both CHECKs, both FKs, RLS on). `community_post_embeds (post_id, kind, position, service_id, slot_start, created_at)`, PK (post_id, position), kind in ('service','slot'), slot_start required exactly for 'slot', FKs cascade, RLS on with no policies. #577 shipped code for it without a migration; hotfix #585 keeps reads working meanwhile, but service / slot-drop posts fail until applied. Rollback: `DROP TABLE community_post_embeds;`.
- **v3.244** (`v3.244_marketing_push.sql`) — **APPLIED 2026-12-10** on the Meeticulous DB and verified (8 columns, `idx_camp_rcpt_push_cap`, flag `marketing_push`=false, 0/18 profiles opted in, no anon/authenticated write grants). Marketing push (Phase 2, `docs/push-marketing-phase2-plan.md`): `profiles.push_marketing_opt_in` ("Offers & tips" consent, default false, the one source of truth), `email_campaigns.push_title/push_body/push_image/push_link/push_actions`, `campaign_recipients.user_id/clicked_at` + partial index `idx_camp_rcpt_push_cap`, and the `marketing_push` flag (OFF). Additive; `pushController` keeps a schema fallback (GET reads false, PATCH answers 409). Verify + rollback in the file header.
- **v3.245** (`v3.245_push_tracking.sql`) — **APPLIED 2026-12-10** on the Meeticulous DB and verified (6 columns, 0 anon/authenticated write grants). Marketing push slice 2 tracking: `campaign_recipients.devices` / `platforms` (text[]) / `clicked_action` ('' body, 'a0'/'a1' button) / `dismissed_at` / `opted_out_at`, and `email_campaigns.push_icon` (right-side thumbnail). Written by `services/push/pushCampaign.js` and the signed `POST /api/push/event`. Additive. Verify + rollback in the file header.
- **v3.246** (`v3.246_course_purchase_vendor_amount.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-approved) and verified: 3 numeric columns present, no anon/authenticated write grants, 21 existing (all demo) rows keep vendor_amount NULL. Adds `course_purchases.vendor_amount` / `razorpay_fee_actual` / `razorpay_tax_actual` so course sales are payable through the settlement balance (startup audit F-03). Additive. Until applied, `materializeCoursePurchase` falls back to the base row (course sales not counted as owed, and the v3.231 commission snapshot is also skipped on that fallback) — apply soon after deploy. Rollback: `ALTER TABLE course_purchases DROP COLUMN vendor_amount, DROP COLUMN razorpay_fee_actual, DROP COLUMN razorpay_tax_actual;`.
- **v3.247** (`v3.247_karma.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-requested) and verified: flags `karma`/`leaderboard` OFF, RLS on `karma_events`, 0 anon/authenticated grants on `karma_events`/`karma_totals`, view `security_invoker=true`, `conduct` + `leaderboard_opt_out` + `rarity` present (22 badges: 10 common · 5 uncommon · 4 rare · 2 very rare · 1 legendary), ledger empty until the code deploys and `karma-reconcile` runs. Karma (spec `docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md`): `karma_events` ledger (service-role only, RLS on, no policies, anon/authenticated revoked) + `karma_totals` view (security_invoker), `support_threads.conduct` (guest conduct tag), `badges.rarity` (+ starting rarities), `profiles.leaderboard_opt_out`, and the `karma` + `leaderboard` flag rows seeded **OFF** (must exist before deploy: unknown flags fail open). Additive. Until applied the `karma-reconcile` job returns skipped and every karma read is best-effort null. After applying: the next hourly run backfills the whole history. Rollback: `DROP VIEW karma_totals; DROP TABLE karma_events; ALTER TABLE support_threads DROP COLUMN conduct; ALTER TABLE badges DROP COLUMN rarity; ALTER TABLE profiles DROP COLUMN leaderboard_opt_out; DELETE FROM feature_flags WHERE key IN ('karma','leaderboard');`.
- **v3.248** (`v3.248_sale_route_transfer_columns.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-approved, with PR #657) and verified 2026-12-11: the 11 transfer columns on `product_purchases` / `course_purchases`, the 3 settlement columns on `membership_charges`, and all 3 `*_transfer_uidx` indexes present. Sale payouts still wait on the `route_sale_payouts` flag (OFF). Route payout rail for sales: adds the bookings transfer bookkeeping (`razorpay_transfer_id`, `transfer_status`, `transfer_error`, `transfer_hold_until`, `transfer_released_at`, `transfer_attempts`, `transfer_last_attempt_at`, `transfer_settlement_status`, `transfer_settled_at`, `recipient_settlement_id`, plus `updated_at`) to `product_purchases` and `course_purchases`, the v3.124 three to `membership_charges`, and a partial unique index on `razorpay_transfer_id` for each. Additive, no data changes. Until applied, routeAutoPayoutService / payoutReconciler skip the sale sources (logged, never transferred) and settlementService reads product/course rows without `transfer_status`. Everything is also behind the `route_sale_payouts` flag (OFF). Apply BEFORE flipping that flag. v3.247 is reserved by another PR. Verify + rollback in the file header.
- **v3.249** (`v3.249_product_withholding.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-approved) and verified: `tds_amount` + `tcs_amount` numeric(12,2) present. Adds `product_purchases.tds_amount` / `tcs_amount` (NUMERIC(12,2)): product sales now withhold 194-O TDS / §52 TCS with the booking/membership engine (`resolveWithholding`, `tds_tcs_v2`), and `vendor_amount` is net of it. Additive, no data changes. Until applied, `materializeProductPurchase` retries the insert without the two columns (keeps the v3.37/v3.231 snapshot); vendor_amount is still net and PRODUCT_PAYMENT still posts the TDS/TCS legs, only the per-row record is missing (and a ledger-reconciler heal of such a row would not balance — apply soon after deploy). Rollback: `ALTER TABLE product_purchases DROP COLUMN tds_amount, DROP COLUMN tcs_amount;`.
- **v3.250** (`v3.250_course_withholding.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-approved, ahead of founder-CA review — review still owed) and verified: 4 withholding columns on course_purchases, `COURSE_PAYMENT` in `journal_entries_source_type_check` (constraint re-written in ARRAY[...] form afterwards so later append-if-missing blocks can parse it). Course TDS/TCS is live once release/2026-12 reaches main. Video course sales on the Route payout rail: adds `course_purchases.tds_amount` / `tcs_amount` / `tds_rate` / `tcs_rate` (194-O TDS + §52 TCS from the same `resolveWithholding` engine as bookings/memberships, `vendor_amount` stored net of both) and appends `COURSE_PAYMENT` to `journal_entries_source_type_check` (append-if-missing DO block, safe in any order with other PRs adding source types). Additive. Until applied, `materializeCoursePurchase` stores and deducts no withholding (vendor_amount gross, as before), the COURSE_PAYMENT post fails soft (postSafe), the Route release defers its SETTLEMENT entry and `ledgerReconciler` posts both once applied. Apply BEFORE flipping `route_sale_payouts`. Verify + rollback in the file header.
- **v3.251** (`v3.251_membership_payment_ledger.sql`) — **APPLIED 2026-12-12** on the Meeticulous DB (verified: constraint lists MEMBERSHIP_PAYMENT). Appends `MEMBERSHIP_PAYMENT` to `journal_entries_source_type_check` (append-if-missing DO block, safe in any order with v3.250). Membership charges now post a MEMBERSHIP_PAYMENT entry at capture (healed by ledgerReconciler); until applied the post is rejected, logged and retried, and a Route release defers its SETTLEMENT until both can post; nothing else breaks. Apply with v3.248 BEFORE flipping `route_sale_payouts`. Verify + rollback in the file header.
- **v3.252** (`v3.252_all_in_commission.sql`) — **APPLIED 2026-12-12** on the Meeticulous DB (verified: premium + premium_founding products/courses/memberships = 6). Live content script `updateProCommissionContent.js --apply` run the same day (15 rows: 12 blogs, 3 bot_faqs). Sets Pro + founding Pro `commission_rates` products/courses/memberships 4 → 6 (jsonb `||`, idempotent); Starter stays 12; appointments untouched. The code side (all-in: host gets exactly price × (1 − rate), Meeticulous bears gateway fee + TDS/TCS, `computeBreakdown({ allIn: true })`) works at either rate; planService `FALLBACK_PLANS` already carries 6. Until applied, live Pro goods stay at 4% all-in. Rollback: set the three keys back to 4.
- **v3.253** (`v3.253_list_snapshots.sql`) — **APPLIED 2026-12-11** (founder-requested). `list_snapshots`: the weekly frozen "Best <profession> in <city>" lists served at `/lists/<slug>` (API, bot HTML, sitemap). Written only by `services/lists/listSnapshots.js` in the Saturday-night `weekly-maintenance` batch. Service-role only (RLS on, anon/authenticated revoked). Additive. Until applied, `/lists/*` 404s and the weekly batch stops at the lists step (badges + karma still run; it retries hourly). Rollback: `DROP TABLE list_snapshots;`.
- **v3.254** (`v3.254_membership_yearly.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-requested) and verified: 2 tier columns, `billing_cadence`, `tier_yearly_price_valid`. Yearly membership billing: `community_membership_tiers.price_inr_yearly` (optional, CHECK < 12 × monthly, paid tiers only) + `razorpay_plan_id_annual`, and `community_membership_subscriptions.billing_cadence` ('monthly'|'annual', default monthly). Code ships first: tier writes and webhook activation retry without the new columns, so tiers stay monthly-only until applied. Apply on BOTH DBs. Rollback: `ALTER TABLE ... DROP COLUMN IF EXISTS` each, and `DROP CONSTRAINT tier_yearly_price_valid`.
- **v3.255** (`v3.255_member_pass.sql`) — **APPLIED 2026-12-11** on the Meeticulous DB (founder-requested) and verified: all columns, RLS on `community_membership_numbers` with 0 anon/authenticated grants, both functions SECURITY DEFINER with pinned search_path and no anon EXECUTE. Member Pass: `community_membership_programs.pass_family` (groovy|mascot|stamp), tiers `pass_colourway` / `badge` (≤24) / `max_members` (soft seat cap), subscriptions `seat_no` / `seat_tier_id` / `cancel_at_period_end`, new `community_membership_numbers` (per-host member no., PK host+member, UNIQUE host+no, RLS on, no policy) and SECURITY DEFINER `assign_membership_no(uuid,uuid)` / `assign_membership_seat(uuid)` (search_path pinned, EXECUTE revoked from PUBLIC/anon/authenticated, granted to service_role). Code ships first: tier/program writes retry without the columns; numbering RPCs are best-effort. Needs v3.254 first. Apply on BOTH DBs. Rollback in the file header.
- **v3.242** (`v3.242_support_p2c.sql`) — **APPLIED 2026-12-10** (verified live: support_holidays with RLS on + 5 seeded 2027 dates; support_threads.nudged_at). Support P2c: `support_holidays (date pk, label, created_at)` (RLS on, no policies, service role only) +
  seeds 5 2027 holidays (founder verifies/edits in admin) and `support_threads.nudged_at timestamptz` (idle-nudge idempotency). Code degrades without it: holidays read empty,
  the nudge job skips (`schema`), holiday admin API 409s "Support holidays need migration v3.242." Apply on BOTH DBs. Rollback: `DROP TABLE support_holidays; ALTER TABLE support_threads DROP COLUMN nudged_at;`.
- **v3.244** (`v3.244_seed_review_guard.sql`) — **APPLIED 2026-12-10** on the Meeticulous DB (`spquowzrefozmrzoszkf`, founder-approved, PR #589); verified: trigger enabled, SECURITY DEFINER + pinned search_path, anon has no EXECUTE, a rolled-back demo-reviewer insert came back `hidden`. BEFORE INSERT trigger on `reviews`: a reviewer whose profile email ends `@demo.meeticulous.test` gets `status='hidden'` (search readiness P0: seed reviews fed aggregateRating). The 15 existing seed reviews were hidden by hand 2026-12-10 (status + admin_note; reversible from admin moderation), and the 12 seeded `services.rating/total_reviews` counters zeroed. Apply on BOTH DBs. Rollback: `DROP TRIGGER IF EXISTS trg_hide_seed_reviews ON reviews; DROP FUNCTION IF EXISTS hide_seed_reviews();`.
- **v3.241** (`v3.241_support_notes.sql`) — **APPLIED 2026-12-09** (live constraint verified: user|bot|admin|system|note). Support internal notes (audit M3): drops and re-creates
  `support_messages_sender_check` as `CHECK (sender IN ('user','bot','admin','system','note'))` (live values verified 2026-12-09:
  user|bot|admin|system). Until applied, posting a note 409s "Internal notes need migration v3.241." and replies are unaffected.
  Apply on BOTH DBs. Rollback: re-create the check without `'note'` (delete note rows first).
- **v3.240** (`v3.240_support_lifecycle.sql`) — **Applied 2026-12-09** on the Meeticulous DB (`spquowzrefozmrzoszkf`, founder-approved, PR #576) and verified: 3 non-bot threads backfilled (first_waiting_at from handoff note / sla_waiting_since / created_at; SUP-ED10BD resolved_at = its updated_at proxy). Support Phase 3a lifecycle
  timestamps (audit M2): `support_threads.first_waiting_at / first_human_response_at / resolved_at / reopened_at /
  reopen_count (int, default 0) / auto_closed_at` and `bot_escalations.first_reply_at / closed_at`, with idempotent
  backfills from message history. All writers are best-effort (42703-safe), so code ships before the migration; KPI
  cards show "needs v3.240" until applied. Apply on BOTH DBs. Rollback: `ALTER TABLE ... DROP COLUMN IF EXISTS` each.
- **v3.235** (`v3.235_community_card_theme.sql`) — applied 2026-12-09 on the Meeticulous DB
  (`spquowzrefozmrzoszkf`, PR #577) and verified: `community_posts.card_theme text` (nullable) + CHECK
  `community_posts_card_theme_check` on blush|maroon|cream|ink; 509 existing posts, all NULL; PostgREST schema
  reloaded. Mascot short-text creative theme for ≤140-char text-only posts. `communityController.js` drops the
  field and retries on 42703, so code shipped first. Note: shares its number with `v3.235_bookings_cancelled_by.sql`.
  Rollback: `ALTER TABLE community_posts DROP COLUMN IF EXISTS card_theme;`.
- **v3.256** (`v3.256_product_system.sql`) — **APPLIED 2026-12-12** on the Meeticulous DB (founder-requested) and verified: 6 product columns, coupon_id + discount_amount, reviews product_id + product_purchase_id, both indexes (additive; all readers/writers carry 42703 schema fallbacks):
  rich product listing & AEO/GEO columns on `products` (`short_description`, `long_description`, `included_items`,
  `preview_images`, `faqs`, `important_note`), coupon trace on `product_purchases` (`coupon_id`, `discount_amount`),
  and verified product review columns on `reviews` (`product_id`, `product_purchase_id` + partial unique index
  `reviews_product_purchase_reviewer_uniq`). Rollback in file header.
- **v3.258** (`v3.258_badges_drop_bas_name.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: 22 badges and 27 held badges unchanged, no BAS names left. Data only: badge category "BAS Team" → "Meeticulous Team"
  and three badge slugs lose "bas" (`top-pick-by-meeticulous-team`, `verified-sessions-by-meeticulous-team`,
  `meeticulous-certified`). No code depends on it, so it can run before or after the deploy. Rollback in file header.
- **v3.257** (`v3.257_blog_comments.sql`) — **APPLIED 2026-12-15** on the Meeticulous DB (founder-requested) and verified: both tables with RLS on and no policy, view `security_invoker`, 0 anon/authenticated grants, 25 blogs intact. `blog_comments` (live at once; ones
  with a link wait for an admin), `blog_reactions` (one per post per browser), view `blog_reaction_totals`, and `blogs.summary` (jsonb,
  written "Key takeaways"). Service role only. Without it the blog page hides comments and reactions and
  posts load without a summary. Rollback in file header.

- **v3.291** (`v3.291_team_hosts_internal.sql`) — **PENDING**. Apply ONLY AFTER the server release that reads `is_test_account` is live.
  `host_activation.is_internal` now also covers the internal Supreme plan (our team), so the team leaves the admin host counts, the KYC report
  and the host reminders. New last column `is_test_account` keeps the old rule for `lib/professionIndexing.js`, so the profession pages listed
  in search do not change. Rollback in file header.

- **v3.288** (`v3.288_host_activation_real_counts.sql`) — **APPLIED 2026-12-26** on the Meeticulous DB (founder approved), before the deploy, and verified: counts match the dry run, browser keys still refused. Rebuilds the views `host_activation` and
  `host_activation_funnel`: demo bookings left out, paid = above ₹0, booked = not cancelled or unfinished, listed = any live service, new last
  column `live_services`. Service role only, as before. Apply before or after the deploy: the server falls back to `priced_services`.
  Side effect: hosts can change stage, so `activationNudges` may email some of them on its next run.

- **v3.284** (`v3.284_starter_all_in_values.sql`) — **APPLIED 2026-12-25** on the Meeticulous DB (founder approved), after the server release (225b5bf0) was live, and verified: the three Starter slugs have the key, Pro plans unchanged, no bookings made in between. Data only: sets `commission_rates.appointments_all_in = true` on `free`, `starter`, `starter_legacy`.
  Apply AFTER v3.283 and after the server release that reads the key is live. New bookings then store `all_in = true`; bookings already made do not change. Rollback in file header.
  Stops with an error if `bookings.all_in` is missing. The admin plan switch refuses in the same case.
- **v3.283** (`v3.283_booking_all_in.sql`) — **APPLIED 2026-12-25** on the Meeticulous DB (founder approved), before the deploy, and verified: all 105 bookings kept, every row false. `bookings.all_in` boolean, NOT NULL, default false. Additive. Apply BEFORE the deploy. Ends with a PostgREST schema reload.
  The server also runs without it: `createBooking` drops only that column and retries, and capture, refunds and payouts read the terms back from the stored amounts.
- **v3.282** (`v3.282_host_reviews_enabled.sql`) — **APPLIED 2026-12-25** on the Meeticulous DB (run by the founder in the SQL editor): `profiles.reviews_enabled` boolean, NOT NULL, default true; their check showed all 30 profiles on. Additive. On a database without it every host has reviews on, and switching them off answers 503 `REVIEWS_SETTING_UNAVAILABLE` (the rest of the save is kept).
- **v3.281** (`v3.281_bot_message_routing.sql`) — **APPLIED 2026-12-25** on the Meeticulous DB (founder approved) and verified: 7 new columns and the index present, RLS still on, all 528 rows kept. Adds route, matched answer, score, tokens and cost to `bot_messages`. Additive.
- **v3.280** (`v3.280_membership_host_suspended_event.sql`) — **APPLIED 2026-12-24** on the Meeticulous DB (founder approved) and verified: event `MEMBERSHIP_HOST_SUSPENDED` present with email and bell on, WhatsApp off. Additive.
- **v3.279** (`v3.279_host_page_closed.sql`) — **APPLIED 2026-12-24** on the Meeticulous DB (founder approved) and verified: `profiles.page_closed` boolean, NOT NULL, default false, no page closed, no anon/authenticated read or write. Additive.
- **v3.278** (`v3.278_credit_notes.sql`) — **APPLIED 2026-12-24** on the Meeticulous DB (founder approved) and verified: table `credit_notes` with 30 columns, 7 indexes, RLS on, no policy, no anon/authenticated grant; `create_credit_note` runs for service_role only, `search_path` pinned; 0 rows and no `CRN` counter yet. Additive. The code that issues notes ships after it.
- **v3.275** (`v3.275_product_purchase_order_unique.sql`) — **APPLIED 2026-12-23** on the Meeticulous DB (founder approved) and verified: `idx_product_purchases_rzp_order` present, 58 purchases unchanged, no duplicate orders before or after. The index was defined in v1.10 and never created on live. The second index of v1.10 (`idx_product_purchases_free_dedupe`) is **not applied on purpose**: `freeDownload` inserts a new row when the 24-hour link has expired, and that index would make it fail. Rollback in file header.
- **v3.274** (`v3.274_revoke_browser_reads_profiles_products_reviews.sql`) — **APPLIED 2026-12-23** on the Meeticulous DB (founder approved) and verified: anon/authenticated hold no SELECT on `profiles`, `products` or `reviews`, column grants included (service_role still does); `/rest/v1` answers `42501` for all three with the public key; host, product and explore pages and their API answers are unchanged, and the database log shows no other refused read. Replaces the `profiles` column list of v3.205. Rollback in file header.
- **v3.273** (`v3.273_membership_benefits.sql`) — **APPLIED 2026-12-23** on the Meeticulous DB (founder approved), after PR #886 merged, and verified: 9 new columns, 6 notification events with email and bell on, the flag present and off, 21 subscriptions, 19 tiers and 2 charges unchanged, membership pages and API answer 200. Adds `benefits` to tiers, `tagline` and `faqs` to programmes, `terms_version` and `terms_accepted_at` to subscriptions, and the flag `membership_storefront_v2` (off).
- **v3.272** (`v3.272_membership_plan_changes.sql`) — **APPLIED 2026-12-23** on the Meeticulous DB (founder approved), after PR #882 merged, and verified: 4 `pending_*` columns, tier key `NO ACTION`, status allows `archived`, private `community-private` bucket, 21 subscriptions and 19 tiers unchanged, membership pages and embeds answer 200. Adds `pending_subscription_id` / `pending_tier_id` / `pending_cadence` / `pending_approved_at` to `community_membership_subscriptions` (a plan change waiting to start), makes the `tier_id` key `NO ACTION` so removing a tier can never erase subscriptions, allows tier status `archived`, and creates the private `community-private` bucket for photos on members-only posts. Until it is applied, plan changes answer "not available" before any payment opens and members-only posts with photos are refused. `scripts/moveGatedMedia.js` had nothing to move: live had no photos on members-only posts.
- **v3.271** (`v3.271_badge_svg_icons.sql`) — **APPLIED 2026-12-23** on the Meeticulous DB (founder approved), after the client release that ships the files was live. Verified: 16 of 22 badges use `/brand/badges/*.svg` and every file loads; the other 6 keep their own uploaded images because no built-in icon matches them. Rollback is in the file header.
- **v3.270** (`v3.270_course_reviews.sql`) — **APPLIED 2026-12-22** on the Meeticulous DB (founder asked) and verified: both columns (uuid), both FKs, `reviews_course_target_check`, `reviews_course_purchase_unique` and `reviews_course_visible` present; existing 21 reviews unchanged. Verified course-enrollment reviews: `reviews.course_id` + `course_purchase_id` (FK, cascade), a CHECK that a course review targets nothing else and is guest_to_host, one review per course purchase, and a visible-by-course index. Course page reads reviews in a try/catch, so it works before the migration is applied.
- **v3.269** (`v3.269_onboarding_goal.sql`) — **APPLIED 2026-12-20** on the Meeticulous DB (founder approved) and verified: `profiles.onboarding_goal` (text, 4-value CHECK), `monthly_client_target` (smallint 1–30), `onboarding_draft` (jsonb); anon/authenticated cannot SELECT them. Signup v2 (build first, Google last): the draft rides the Google sign-in state and is stored once for a host still onboarding, then cleared after publish. Code keeps a schema fallback. Rollback in file header.

- **v3.268** (`v3.268_revoke_browser_reads.sql`) — **APPLIED 2026-12-18** on the Meeticulous DB (founder's go) and verified: anon/authenticated hold no SELECT on `bookings` or `availability` (service_role still does); `/rest/v1/bookings` and `/rest/v1/availability` with the anon key return `42501`; `GET /api/host/sndatarkar` still 200. Checked first: no RLS policy references these tables, the invoker views `host_activation` / `vendor_metrics` are not readable by browser roles, `explore_trust_inputs` is not executable by them. Host plans audit F2 (2026-12-18): revokes SELECT on
  `public.bookings` and `public.availability` from `anon` and `authenticated`, so a signed-in host can no longer read every
  guest's phone straight from PostgREST. The browser never reads these tables (no `supabase.from(` or realtime table in
  `client/src`); the API uses the service role and is unaffected. Rollback: `GRANT SELECT ON public.bookings,
  public.availability TO anon, authenticated;` (also in file header).
- **v3.267** (`v3.267_course_whatsapp.sql`) — **APPLIED 2026-12-18** on the Meeticulous DB (founder-requested) and verified: `COURSE_ENROLLED` campaign = `Course Enrolled - Customer`, email on. **whatsapp_enabled flipped ON 2026-12-18** by the founder ahead of Meta approval; nothing leaves on WhatsApp until a `notification_providers` row is active (0 today). Gives `COURSE_ENROLLED` its AiSensy
  campaign `Course Enrolled - Customer` (inserts the row if missing); WhatsApp stays OFF until Meta approves the template, then
  `UPDATE notification_events SET whatsapp_enabled = true WHERE event_key = 'COURSE_ENROLLED'`. Safe before or after the deploy. Undo in file header.
- **v3.265** (`v3.265_seo_crawl_retention.sql`) — **APPLIED 2026-12-17** on the Meeticulous DB (founder-requested, told that the clean-up cannot be undone) and verified: nightly job `seo-crawl-retention` active at 21:00 UTC, function closed to the public key; first clean-up the following night. Nightly clean-up of SEO check history, function `prune_seo_crawls()`: page details emptied after
- **v3.266** (`v3.266_product_whatsapp.sql`) — **APPLIED 2026-12-18** on the Meeticulous DB (founder-requested) and verified: `PRODUCT_DOWNLOAD_READY` (buyer link on WhatsApp; email off, the link email is sent separately) and `PRODUCT_SOLD_VENDOR` (host sale/download alert: email + bell on), both WhatsApp OFF with campaign names `Product Download Ready - Guest` / `Product Sold - Vendor` until Meta approves. The host email template is in code (`config/emailTemplates.js`, new transactional design) and arrives by the boot sync; a hand-written old-layout row from the first version of this file was deleted the same day (never sent). Rollback in the file header.
  7 days, page rows and issues deleted after 90. The two newest finished runs, the run list and the score history are always kept. Undo in file header.
- **v3.264** (`v3.264_search_views.sql`) — **APPLIED 2026-12-17.** Table `search_views` (one row per Explore results view: words, filters, cards seen, cards opened),
  functions `log_search_view(jsonb)` and `search_report(int)`, and a nightly job that deletes rows after 12 months. Service role only, no visitor,
  account or IP data. Undo in file header.
- **v3.262** (`v3.262_explore_trust_inputs.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: 79 rows, readable by the server, refused to the public key. Function `explore_trust_inputs()`: counts per service, product and course
  (different buyers, host cancellations, visible guest reviews, open days, outside sites) for the new Explore ranking. Service role only, no
  personal data. Without it every listing gets neutral trust. Undo in file header.
- **v3.261** (`v3.261_score_new_listings.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: create, edit and hours each rescore (tested in a rolled-back transaction), existing scores unchanged. Two triggers give a service its Explore score when it is created or
  edited, and when its host changes weekly hours. Before, that waited for the Friday pass or a first booking. No code depends on it. Undo in file header.
- **v3.260** (`v3.260_search_controls.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: both tables empty, RLS on, no anon/authenticated access, pin clashes refused. Adds `search_hidden` (a service, or a host and all their listings, kept
  out of search, with a reason) and `search_pins` (a service held at place 1 to 3 for one search or for browsing, always with an end date;
  two EXCLUDE constraints stop clashes). Service role only. Undo: drop both tables.
- **v3.259** (`v3.259_service_score_visible_reviews.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: 37 services rescored, 0 still count a hidden review, grants unchanged. Replaces `compute_service_score` so the Explore
  quality score counts only `visible`, `guest_to_host` reviews, then recomputes every score. Before it, 15 hidden demo reviews and 4
  host-written reviews raised 8 of the 22 searchable services. No code depends on it. Undo: re-run the v3.72 function and recompute.
- **v3.263** (`v3.263_host_webhooks.sql`) — **APPLIED 2026-12-17** on the Meeticulous DB (founder-requested) and verified: both tables readable by the server and refused to the public key, RLS on, only `limits.webhooks` changed on the Pro plans, flag still OFF. Host booking webhooks: tables `host_webhooks` + `host_webhook_deliveries` (RLS on, service role only), `limits.webhooks = 3` on the Pro plan slugs, and the `HOST_WEBHOOK_PAUSED` notification event. Flag `host_webhooks` ships OFF.
- **v3.258** (`v3.258_new_email_events.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB (founder-requested) and verified: the five rows went from email off to on, no other row changed. Turns email on for `MEMBERSHIP_NEW_POST`, `MEMBERSHIP_NEW_MEMBER`,
  `MEMBERSHIP_RENEWED`, `MEMBERSHIP_PAYMENT_FAILED` and `COMMUNITY_COLLABORATOR_ADDED` (bell only before). They start sending
  once the code with their templates reaches `main`. Rollback in file header.
- **Course page details + buyer billing** (`course_public_details.sql`, `course_purchase_buyer_state.sql`,
  `course_purchase_buyer_gstin.sql`, `course_purchase_buyer_address.sql`) — **APPLIED 2026-12-16** on the Meeticulous DB
  (founder ran the billing SQL by hand) and verified: all four columns answer a live select. Additive nullable columns:
  `courses.public_details` (jsonb) and `course_purchases.buyer_state` / `buyer_gstin` / `buyer_address` (text). Any other
  environment needs `course_public_details.sql` before this code: without it every course create or edit returns 503.
