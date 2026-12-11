-- v3.248_sale_route_transfer_columns.sql — product, course and membership sales
-- join the Razorpay Route payout rail (same held per-payment transfer as bookings).
--
-- routeAutoPayoutService / payoutReconciler now drive a `source` (payoutSources.js)
-- instead of only `bookings`. A sale gets a held transfer of its vendor_amount at
-- capture, held until paid + settlement_clearing_days, then released by the
-- reconciler. All of that is behind the route_sale_payouts flag (ships OFF).
--
-- This adds the bookkeeping bookings got in v3.99 / v3.116 / v3.124:
--   product_purchases, course_purchases:
--     razorpay_transfer_id, transfer_status, transfer_error, transfer_hold_until,
--     transfer_released_at, transfer_attempts, transfer_last_attempt_at,
--     transfer_settlement_status, transfer_settled_at, recipient_settlement_id,
--     updated_at (the rail stamps it on every transfer write; neither table had one)
--   membership_charges (already has the v3.99/v3.116 set from v3.225):
--     transfer_settlement_status, transfer_settled_at, recipient_settlement_id
-- plus a partial unique index on razorpay_transfer_id (one row per transfer).
-- No settlement_status on products/courses: a refunded sale is payment_status
-- 'refunded', which the rail already treats as cancelled.
--
-- Additive only, no data changes. Code keeps a schema fallback: until this is
-- applied, the sale sources are skipped (logged) and never transferred.
-- Apply by hand on the Meeticulous DB. NOT APPLIED as of 2026-12-11.
--
-- Rollback:
--   DROP INDEX IF EXISTS product_purchases_transfer_uidx;
--   DROP INDEX IF EXISTS course_purchases_transfer_uidx;
--   ALTER TABLE product_purchases DROP COLUMN IF EXISTS razorpay_transfer_id, DROP COLUMN IF EXISTS transfer_status,
--     DROP COLUMN IF EXISTS transfer_error, DROP COLUMN IF EXISTS transfer_hold_until, DROP COLUMN IF EXISTS transfer_released_at,
--     DROP COLUMN IF EXISTS transfer_attempts, DROP COLUMN IF EXISTS transfer_last_attempt_at,
--     DROP COLUMN IF EXISTS transfer_settlement_status, DROP COLUMN IF EXISTS transfer_settled_at,
--     DROP COLUMN IF EXISTS recipient_settlement_id, DROP COLUMN IF EXISTS updated_at;
--   (same ALTER for course_purchases)
--   ALTER TABLE membership_charges DROP COLUMN IF EXISTS transfer_settlement_status,
--     DROP COLUMN IF EXISTS transfer_settled_at, DROP COLUMN IF EXISTS recipient_settlement_id;
--   (membership_charges_transfer_uidx belongs to v3.225: leave it)

ALTER TABLE product_purchases
  ADD COLUMN IF NOT EXISTS razorpay_transfer_id       TEXT,
  ADD COLUMN IF NOT EXISTS transfer_status            TEXT,
  ADD COLUMN IF NOT EXISTS transfer_error             TEXT,
  ADD COLUMN IF NOT EXISTS transfer_hold_until        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_released_at       TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_attempts          INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transfer_last_attempt_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_settlement_status TEXT,
  ADD COLUMN IF NOT EXISTS transfer_settled_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_settlement_id    TEXT,
  ADD COLUMN IF NOT EXISTS updated_at                 TIMESTAMPTZ;

ALTER TABLE course_purchases
  ADD COLUMN IF NOT EXISTS razorpay_transfer_id       TEXT,
  ADD COLUMN IF NOT EXISTS transfer_status            TEXT,
  ADD COLUMN IF NOT EXISTS transfer_error             TEXT,
  ADD COLUMN IF NOT EXISTS transfer_hold_until        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_released_at       TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_attempts          INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS transfer_last_attempt_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS transfer_settlement_status TEXT,
  ADD COLUMN IF NOT EXISTS transfer_settled_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_settlement_id    TEXT,
  ADD COLUMN IF NOT EXISTS updated_at                 TIMESTAMPTZ;

ALTER TABLE membership_charges
  ADD COLUMN IF NOT EXISTS transfer_settlement_status TEXT,
  ADD COLUMN IF NOT EXISTS transfer_settled_at        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recipient_settlement_id    TEXT;

-- One row per Route transfer (mirrors bookings_transfer_uidx).
CREATE UNIQUE INDEX IF NOT EXISTS product_purchases_transfer_uidx
  ON product_purchases (razorpay_transfer_id) WHERE razorpay_transfer_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS course_purchases_transfer_uidx
  ON course_purchases (razorpay_transfer_id) WHERE razorpay_transfer_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS membership_charges_transfer_uidx
  ON membership_charges (razorpay_transfer_id) WHERE razorpay_transfer_id IS NOT NULL;

-- Verify: expect 11 + 11 + 3 = 25 rows, and 3 indexes.
SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('product_purchases', 'course_purchases', 'membership_charges')
  AND column_name IN ('razorpay_transfer_id', 'transfer_status', 'transfer_error', 'transfer_hold_until',
    'transfer_released_at', 'transfer_attempts', 'transfer_last_attempt_at', 'transfer_settlement_status',
    'transfer_settled_at', 'recipient_settlement_id', 'updated_at')
  AND NOT (table_name = 'membership_charges'
    AND column_name NOT IN ('transfer_settlement_status', 'transfer_settled_at', 'recipient_settlement_id'))
ORDER BY table_name, column_name;
SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
  AND indexname IN ('product_purchases_transfer_uidx', 'course_purchases_transfer_uidx', 'membership_charges_transfer_uidx');
