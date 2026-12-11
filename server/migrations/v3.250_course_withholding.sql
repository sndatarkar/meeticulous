-- v3.250_course_withholding.sql — video course sales: statutory withholding + ledger.
--
-- Course sales join the Razorpay Route payout rail (route_sale_payouts, ships OFF).
-- Two things the rail needs that course_purchases / journal_entries lack:
--
--   1) Withholding snapshot on course_purchases (marketplace model, same engine as
--      bookings and memberships — lib/pricingEngine resolveWithholding behind
--      tds_tcs_v2): tds_amount (194-O), tcs_amount (§52 GST TCS) and the rates
--      applied. vendor_amount is stored NET of both.
--   2) A COURSE_PAYMENT journal source type: at capture it credits Vendor Payables
--      with vendor_amount; the Route release posts the SETTLEMENT that debits it.
--
-- The CHECK on journal_entries.source_type is widened by APPENDING to whatever the
-- live constraint holds (not a hard-coded list), so this applies safely in any
-- order with other PRs that add their own source types.
--
-- Code keeps a schema fallback until this is applied: materializeCoursePurchase
-- stores no withholding and deducts none (vendor_amount gross of it, exactly as
-- today), and the COURSE_PAYMENT post fails soft (postSafe, logged) — in which
-- case the Route release defers its SETTLEMENT and ledgerReconciler posts both
-- once this is applied.
-- Additive, no data changes. Apply by hand on the Meeticulous DB.
-- NOT APPLIED as of 2026-12-11. Apply BEFORE flipping route_sale_payouts.
--
-- CA GATE (founder, 2026-12-11): DO NOT APPLY until the founder-CA has signed off
-- course withholding. This migration IS the switch: until it is applied, course
-- capture withholds nothing and books nothing new (exactly today's behaviour), so
-- the code can ship dark. Applying it turns on TDS/TCS deduction for course sales.
--
-- Rollback:
--   ALTER TABLE course_purchases DROP COLUMN IF EXISTS tds_amount, DROP COLUMN IF EXISTS tcs_amount,
--     DROP COLUMN IF EXISTS tds_rate, DROP COLUMN IF EXISTS tcs_rate;
--   (leave COURSE_PAYMENT in the CHECK once any entry uses it)

BEGIN;

ALTER TABLE course_purchases
  ADD COLUMN IF NOT EXISTS tds_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS tcs_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS tds_rate   numeric(6,4),
  ADD COLUMN IF NOT EXISTS tcs_rate   numeric(6,4);

DO $$
DECLARE
  def  text;
  vals text[];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO def
  FROM pg_constraint
  WHERE conname = 'journal_entries_source_type_check'
    AND conrelid = 'public.journal_entries'::regclass;
  IF def IS NULL THEN
    RAISE EXCEPTION 'journal_entries_source_type_check not found';
  END IF;
  IF position('''COURSE_PAYMENT''' IN def) > 0 THEN
    RETURN;  -- already allowed
  END IF;
  SELECT array_agg(m[1]) INTO vals FROM regexp_matches(def, '''([A-Z_]+)''', 'g') AS m;
  vals := vals || 'COURSE_PAYMENT'::text;
  ALTER TABLE public.journal_entries DROP CONSTRAINT journal_entries_source_type_check;
  EXECUTE format(
    'ALTER TABLE public.journal_entries ADD CONSTRAINT journal_entries_source_type_check CHECK (source_type = ANY (%L::text[]))',
    vals);
END $$;

COMMIT;

-- Verify
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'course_purchases'
  AND column_name IN ('tds_amount', 'tcs_amount', 'tds_rate', 'tcs_rate');
SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'journal_entries_source_type_check';
