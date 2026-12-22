-- ============================================================
-- v3.259 — Supreme team rollout (limits + 4 membership tiers + team accounts)
--
-- 1) Ensures the hidden internal `supreme` plan row carries explicit 0% rates
--    on all surfaces, unlimited (-1) limits across every key, and
--    `membership_tiers: 4` (3 paid + 1 free; standard plans stay at 3).
-- 2) Moves the 5 internal Meeticulous team accounts onto `supreme` with
--    `plan_expires_at = NULL` (never expires, comped internal tier).
--
-- Idempotent and re-runnable.
-- ============================================================

-- 1. Ensure Supreme plan limits + 0% commission across all surfaces
UPDATE subscription_plans
SET
  annual_price          = 0,
  monthly_price         = 0,
  commission_percentage = 0,
  commission_rates      = '{"appointments":0,"products":0,"courses":0,"memberships":0,"appointment_band_inr":null,"appointment_rate_above_band":null}'::jsonb,
  limits                = COALESCE(limits, '{}'::jsonb)
                       || '{"services":-1,"free_services":-1,"bookings_per_year":-1,"digital_products":-1,"calendar_integrations":-1,"profile_theme_colors":-1,"reminder_flows":-1,"followup_flows":-1,"categories":-1,"crm":-1,"ai_generations":-1,"insights":-1,"membership_tiers":4}'::jsonb,
  bypasses_kill_switches = true,
  active                = false,
  updated_at            = now()
WHERE slug = 'supreme';

-- 2. Assign the 5 team accounts to Supreme (case-insensitive email match)
UPDATE profiles
SET
  plan              = 'supreme',
  plan_expires_at   = NULL,
  plan_activated_at = COALESCE(plan_activated_at, now()),
  plan_updated_at   = now(),
  updated_at        = now()
WHERE lower(email) IN (
  'sndatarkar@gmail.com',
  'shubham@meeticulous.com',
  'team@meeticulous.com',
  'appotmenthive@gmail.com',
  'nikhareaastha@gmail.com'
);

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT slug, active, monthly_price, annual_price, commission_percentage,
       commission_rates, limits->'membership_tiers' AS membership_tiers,
       bypasses_kill_switches
FROM subscription_plans
WHERE slug = 'supreme';

SELECT id, name, email, role, plan, plan_expires_at
FROM profiles
WHERE lower(email) IN (
  'sndatarkar@gmail.com',
  'shubham@meeticulous.com',
  'team@meeticulous.com',
  'appotmenthive@gmail.com',
  'nikhareaastha@gmail.com'
)
ORDER BY email;
