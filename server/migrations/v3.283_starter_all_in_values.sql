-- ============================================================
-- v3.283: turn on appointments_all_in for Starter
--         (founder decision 2026-12-25)
-- ------------------------------------------------------------
-- APPLY ONLY AFTER (1) v3.282 is applied and (2) the server release that reads this key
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

-- Stop here if v3.282 has not run: the bookings made from now on must be able to store their terms.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = 'all_in') THEN
    RAISE EXCEPTION 'bookings.all_in does not exist. Apply v3.282_booking_all_in.sql first.';
  END IF;
END $$;

UPDATE subscription_plans
   SET commission_rates = COALESCE(commission_rates, '{}'::jsonb) || '{"appointments_all_in": true}'::jsonb
 WHERE slug IN ('free', 'starter', 'starter_legacy');

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT slug, commission_percentage, commission_rates FROM subscription_plans ORDER BY sort_order;
