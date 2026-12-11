-- ============================================================
-- v3.252 — All-in commission on products, courses and memberships
--          (founder decision 2026-12-11)
-- ------------------------------------------------------------
-- NOT APPLIED — apply on ship day, after Pro hosts are notified.
--
-- Pro (and founding Pro) goes from 4% to 6% on products, courses and
-- memberships. Starter stays at 12%. Appointments are untouched
-- (Starter 9%, Pro 0%).
--
-- The code side (pricingEngine computeBreakdown allIn) makes the rate ALL-IN:
-- the host receives exactly price × (1 − rate) and Meeticulous bears the
-- gateway fee, the GST on its commission and the host's TDS/TCS out of it.
-- The code works at either rate; this row change is what moves Pro to 6%.
-- Live within planService's 60s cache. Checkout fixes the rate in the order
-- notes, so an order created before the apply keeps the rate it was quoted.
--
-- Merges only the three keys (jsonb ||); every other rate key survives.
-- Idempotent. Rollback: set the three keys back to 4.
-- ============================================================

UPDATE subscription_plans
   SET commission_rates = commission_rates
       || '{"products":6,"courses":6,"memberships":6}'::jsonb
 WHERE slug IN ('premium', 'premium_founding')
   AND commission_rates IS NOT NULL;

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT slug, commission_rates FROM subscription_plans
 WHERE slug IN ('free', 'premium', 'premium_founding');
