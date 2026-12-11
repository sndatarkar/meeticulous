-- ============================================================
-- v3.254 — Yearly membership billing
-- ------------------------------------------------------------
-- A paid tier keeps its monthly price (price_inr) and MAY add a yearly price.
-- Yearly is offered only on tiers that carry one. Each cadence mints its own
-- Razorpay plan (cached per column). The member's subscription row records the
-- cadence it bills on, so an upgrade prorates over the right cycle length.
-- Code ships first: tier writes and webhook activation retry without these
-- columns until this is applied (schema fallback in membershipController /
-- membershipBillingService).
-- APPLY TO the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent.
-- Rollback: ALTER TABLE ... DROP COLUMN IF EXISTS each column below.
-- ============================================================

ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS price_inr_yearly int
    CHECK (price_inr_yearly IS NULL OR price_inr_yearly > 0);
ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS razorpay_plan_id_annual text;

-- Yearly only on paid tiers, and cheaper than 12 monthly charges.
DO $$ BEGIN
  ALTER TABLE community_membership_tiers
    ADD CONSTRAINT tier_yearly_price_valid CHECK (
      price_inr_yearly IS NULL
      OR (type = 'paid' AND price_inr IS NOT NULL AND price_inr_yearly < price_inr * 12)
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS billing_cadence text NOT NULL DEFAULT 'monthly'
    CHECK (billing_cadence IN ('monthly','annual'));
