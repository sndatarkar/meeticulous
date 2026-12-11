-- v3.246 — course sales become payable to hosts (startup audit F-03).
--
-- course_purchases recorded price and commission but not what the host is owed,
-- so the settlement balance could not pay course earnings out. Add the same
-- payout snapshot product_purchases carries (v3.37). Rows from before this
-- migration keep vendor_amount NULL and are NOT counted as owed; the code writes
-- these columns with a schema fallback, so it is safe to deploy before applying.
ALTER TABLE course_purchases
  ADD COLUMN IF NOT EXISTS vendor_amount       numeric(12,2),
  ADD COLUMN IF NOT EXISTS razorpay_fee_actual numeric(12,2),
  ADD COLUMN IF NOT EXISTS razorpay_tax_actual numeric(12,2);

-- Verify
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'course_purchases'
  AND column_name IN ('vendor_amount', 'razorpay_fee_actual', 'razorpay_tax_actual');
