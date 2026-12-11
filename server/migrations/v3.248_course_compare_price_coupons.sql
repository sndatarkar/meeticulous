-- v3.248 Course compare price + promo codes.
-- compare_price: the host's "original price", shown struck through next to the
-- real price (the API returns it only when it is above the price).
-- course_purchases.coupon_id + discount_amount: the redemption record when a host
-- promo code (v3.204 coupons) was used at course checkout. amount_paid is already
-- the discounted amount; commission is computed on it, as on bookings.
--
-- Apply by hand on BOTH DBs (founder). Additive and idempotent; courses and
-- course_purchases already have RLS on with no policies (service role only), so
-- no grants are needed. Code is schema-fallback safe until applied everywhere.
--
-- Verify:
--   SELECT table_name, column_name FROM information_schema.columns
--   WHERE (table_name, column_name) IN (('courses','compare_price'),
--     ('course_purchases','coupon_id'),('course_purchases','discount_amount'));     -- 3 rows
--   SELECT 1 FROM pg_constraint WHERE conname = 'courses_compare_price_positive';  -- 1 row
--   SELECT proname FROM pg_proc WHERE proname IN ('claim_coupon_redemption','release_coupon_redemption'); -- 2 rows
--
-- Rollback:
--   DROP FUNCTION IF EXISTS claim_coupon_redemption(uuid);
--   DROP FUNCTION IF EXISTS release_coupon_redemption(uuid);
--   ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_compare_price_positive;
--   ALTER TABLE courses DROP COLUMN IF EXISTS compare_price;
--   ALTER TABLE course_purchases DROP COLUMN IF EXISTS coupon_id;
--   ALTER TABLE course_purchases DROP COLUMN IF EXISTS discount_amount;

ALTER TABLE courses ADD COLUMN IF NOT EXISTS compare_price NUMERIC NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_compare_price_positive') THEN
    ALTER TABLE courses ADD CONSTRAINT courses_compare_price_positive
      CHECK (compare_price IS NULL OR compare_price > 0);
  END IF;
END $$;

ALTER TABLE course_purchases ADD COLUMN IF NOT EXISTS coupon_id UUID NULL REFERENCES coupons(id);
ALTER TABLE course_purchases ADD COLUMN IF NOT EXISTS discount_amount NUMERIC NOT NULL DEFAULT 0;

-- Atomic coupon claim: the limit check and the +1 are one UPDATE, so concurrent
-- checkouts cannot all use a 1-use code (increment_coupon_redemption is an
-- unconditional +1). Returns the coupon id, or NULL when nothing was claimed
-- (inactive, expired or fully used).
-- SECURITY DEFINER + pinned search_path + revoke, as v3.204 / v3.221: service_role only.
CREATE OR REPLACE FUNCTION claim_coupon_redemption(c_id uuid)
  RETURNS uuid LANGUAGE sql SECURITY DEFINER
  SET search_path = public, pg_temp AS $$
  UPDATE coupons SET times_redeemed = times_redeemed + 1, updated_at = now()
  WHERE id = c_id AND active
    AND (expires_at IS NULL OR expires_at > now())
    AND (max_redemptions IS NULL OR times_redeemed < max_redemptions)
  RETURNING id;
$$;
REVOKE ALL ON FUNCTION claim_coupon_redemption(uuid) FROM public, anon, authenticated;

-- Give a claim back when the purchase it was for could not be recorded.
CREATE OR REPLACE FUNCTION release_coupon_redemption(c_id uuid)
  RETURNS void LANGUAGE sql SECURITY DEFINER
  SET search_path = public, pg_temp AS $$
  UPDATE coupons SET times_redeemed = GREATEST(times_redeemed - 1, 0), updated_at = now() WHERE id = c_id;
$$;
REVOKE ALL ON FUNCTION release_coupon_redemption(uuid) FROM public, anon, authenticated;
