-- v3.249_product_withholding.sql — TDS (194-O) / TCS (§52) snapshot on product sales.
--
-- Route payouts for digital products: a product sale now withholds TDS/TCS with the
-- same engine bookings and memberships use (lib/pricingEngine resolveWithholding,
-- behind tds_tcs_v2), and vendor_amount is net of it. bookings and
-- membership_charges already store tds_amount / tcs_amount; product_purchases had
-- neither. NUMERIC(12,2) matches bookings.
--
-- Additive only, no data changes (existing rows keep NULL = nothing withheld).
-- Code keeps a schema fallback: until this is applied, materializeProductPurchase
-- retries the insert without these two columns (keeping the v3.37 / v3.231 money
-- snapshot), so vendor_amount is still net and the PRODUCT_PAYMENT journal still
-- carries the TDS/TCS legs — only the per-row record is missing.
-- APPLIED 2026-12-11 on the Meeticulous DB (spquowzrefozmrzoszkf), founder-approved; verified 2 numeric(12,2) columns.
--
-- Rollback:
--   ALTER TABLE product_purchases DROP COLUMN IF EXISTS tds_amount, DROP COLUMN IF EXISTS tcs_amount;

ALTER TABLE product_purchases
  ADD COLUMN IF NOT EXISTS tds_amount NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS tcs_amount NUMERIC(12,2);

-- Verify: expect 2 rows.
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'product_purchases'
  AND column_name IN ('tds_amount', 'tcs_amount');
