# AI Context — Meeticulous

## What This Project Is
A multi-tenant appointment booking SaaS. Hosts (creators) sign up, create services, set availability, and receive bookings. Guests browse public profiles, book via OTP verification or logged-in session, and pay via Razorpay.

## Active Rules (follow every session)

### Schema Fallback Pattern
The codebase uses supabaseAdmin for all server queries. Because Supabase caches its schema and migrations may lag, every SELECT that touches newer columns must include a fallback:
```js
let result = await supabaseAdmin.from('bookings').select('*, commission_applied');
if (result.error && /Could not find the|column.*does not exist/i.test(result.error.message)) {
  result = await supabaseAdmin.from('bookings').select('id, status, ...'); // core fields only
}
```
INSERT fallbacks use destructuring:
```js
const { newColumn: _dropped, ...safePayload } = fullPayload;
result = await supabaseAdmin.from('table').insert(safePayload);
```

### Auth Pattern
- Server uses Supabase JWT verification via `protect` middleware (`authMiddleware.js`)
- Admin uses separate JWT verified by `adminMiddleware.js` — stored under `bas_admin` in localStorage
- Frontend stores session as `user` key in localStorage; admin session as `bas_admin`
- `api.js` has auto-refresh via `supabase.auth.refreshSession()` on 401

### OTP Flow
- Booking OTP: `server/utils/otpStore.js` → writes to `otp_codes` Supabase table (DB-backed, survives restarts)
- Password reset OTP: `authController.js` → writes directly to `otp_codes` table
- `otp_codes.email` is PRIMARY KEY → upsert replaces prior OTP atomically
- TTL: 10 minutes. Single-use (deleted on verify).

### Pricing Engine
- All pricing in `server/lib/pricingEngine.js` — pure functions, no DB access
- Platform Fee: flat ₹10 **GST included**, on appointments of ₹300 or more only (none on products, courses, memberships)
- **Commission (GST-inclusive). Source of truth: `subscription_plans.commission_rates`, read only through `planService.getRate(slug, surface)`:**

  | | Appointments | Products, courses, memberships |
  |---|---|---|
  | Starter (`free`) | 9% all-in | 12% all-in |
  | Pro (`premium`, `premium_founding`) | 0%, no monthly limit | 6% all-in |

  All-in: the rate includes the gateway fee and TDS/TCS at standard rates, so the host keeps exactly 91% (Starter appointments, PAN on file) or 88% / 94% (goods). On Pro appointments the gateway fee and TDS/TCS come off the host's payout.
  Copy for the 9% lives in `client/src/data/allIn.js`; `client/src/__tests__/allInCopy.test.js` blocks the old wording.
  `commission_percentage` is only the fallback scalar and always equals the appointments rate. The website's copy of these numbers is
  `client/src/data/plans.js`; `client/src/__tests__/commissionRates.test.js` fails if the two differ. Never type a rate anywhere else.
- `commission_gst` is the tax already **inside** `commission_applied` — never add the two
- Snapshots written to `bookings`: `vendor_amount`, `platform_fee_amount`, `commission_applied`
- Never recalculate pricing from current settings — always read snapshots from booking row

### Plan Enforcement
- Two public plans (source of truth = `subscription_plans`): **Starter** (`free`) ₹0 · **Pro** (`premium`)
  ₹199/mo or ₹1,199/yr, GST included. Every other row (`creator`, `professional`, `starter`, `supreme`, …) is
  inactive; Host+ and Studio are retired names.
- Limits/features come from `subscription_plans.limits` — NEVER hardcode. Enforced in
  `planMiddleware.js`, checked in `bookingController.js`.
- Expired paid plan → falls back to `free` silently.

### Theme System
- Each host has a `theme_color` hex (plan-gated palette)
- Use `getContrastColor(hex)` from `themeUtils.js` for text-on-color
- `getPlanBorderColor(plan)` for avatar border: grey=Starter, orange=Host+, gold=Studio
- Never hardcode colors in booking flow — always derive from `host.theme_color`

### URL Structure
- Public profiles: `/:username`
- Service detail: `/:username/:serviceSlug`
- Booking flow: `/:username/booking/:serviceSlug`
- Product detail: `/:username/product/:productId` (also `/:username/products/:productId`)
- Product checkout: `/:username/product/:productId/checkout`
- Dashboard: `/dashboard/*`
- Admin: `/admin/*` (login at `/backstage`)

## Known Issues / Constraints
- WhatsApp is live via AiSensy — `notify.js` routes through `notificationEngine.js`, DB-configured per event/provider
- `commission_applied` column requires `v1.7_pricing_snapshot.sql` migration (fallback in place)
- Server reminder cron runs every 5 minutes, OTP cleanup every 60 minutes (set in `server.js`)
- `supabaseAdmin` (service role key) bypasses RLS — use only in server-side controllers
- Client uses `supabase` (anon key) for auth state change listener only

## File Opening Priority
For booking bugs: `bookingController.js` → `ServiceBooking.jsx` → `api.js`
For auth bugs: `authController.js` → `authMiddleware.js` → `AuthContext.jsx`
For UI bugs: relevant page in `client/src/pages/` → `design-system.md`
For payment bugs: `paymentController.js` → `ServiceBooking.jsx` (handlePayment)
For dashboard bugs: `client/src/pages/services/ServicesList.jsx` or `Dashboard.jsx`
