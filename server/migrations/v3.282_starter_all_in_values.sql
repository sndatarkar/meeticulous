-- ============================================================
-- v3.282: turn on appointments_all_in for Starter
--         (founder decision 2026-12-25)
-- ------------------------------------------------------------
-- APPLY ONLY AFTER (1) v3.281 is applied and (2) the server release that reads this key
-- is live. Until then the key does nothing. Live within planService's 60s cache.
--
-- The Starter appointments rate does not change. From here it also covers the payment
-- charge and the standard TDS/TCS. Bookings already made keep the terms they were made on
-- (bookings.all_in). Pro and every other plan are untouched.
--
-- starter / starter_legacy may have no rate map: they then get only this key, and every
-- rate still falls back to commission_percentage (planService.getRate).
--
-- Merges one key (jsonb ||), every other key survives. Safe to run twice.
-- Rollback (new bookings only):
--   UPDATE subscription_plans SET commission_rates = commission_rates || '{"appointments_all_in": false}'::jsonb
--    WHERE slug IN ('free', 'starter', 'starter_legacy');
-- ============================================================

UPDATE subscription_plans
   SET commission_rates = COALESCE(commission_rates, '{}'::jsonb) || '{"appointments_all_in": true}'::jsonb
 WHERE slug IN ('free', 'starter', 'starter_legacy');

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT slug, commission_percentage, commission_rates FROM subscription_plans ORDER BY sort_order;
