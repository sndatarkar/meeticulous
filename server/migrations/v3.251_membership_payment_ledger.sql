-- v3.251_membership_payment_ledger.sql — membership charges join the ledger.
--
-- membership_charges (v3.225) records every paid membership charge (monthly
-- subscription charges and one-off upgrade charges) with a full pricingEngine
-- snapshot, but no journal entry was ever posted for one: the host's share never
-- reached Vendor Payables, so the Route release (SETTLEMENT, Vendor Payables →
-- Bank) had nothing to relieve. The server now posts MEMBERSHIP_PAYMENT per charge
-- (membershipCharges.joinPayoutRail, healed by ledgerReconciler).
--
-- This allows that source type. The CHECK on journal_entries.source_type is widened
-- by APPENDING to whatever the live constraint holds (the same DO block as v3.250),
-- so it applies safely in any order with other PRs that add source types.
--
-- Until applied: post_journal_entry rejects MEMBERSHIP_PAYMENT, postSafe logs and
-- alerts, and a Route release defers its SETTLEMENT (captureSourceType) until
-- ledgerReconciler can post both legs; no payment or entitlement is affected.
-- Apply BEFORE flipping route_sale_payouts ON (with v3.248).
-- Apply by hand on the Meeticulous DB. NOT APPLIED as of 2026-12-11.
--
-- Rollback (only if no MEMBERSHIP_PAYMENT entries exist yet): re-create the
-- constraint from the verify output without 'MEMBERSHIP_PAYMENT'.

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
  IF position('''MEMBERSHIP_PAYMENT''' IN def) > 0 THEN
    RETURN;  -- already allowed
  END IF;
  SELECT array_agg(m[1]) INTO vals FROM regexp_matches(def, '''([A-Z_]+)''', 'g') AS m;
  vals := vals || 'MEMBERSHIP_PAYMENT'::text;
  ALTER TABLE public.journal_entries DROP CONSTRAINT journal_entries_source_type_check;
  -- ARRAY['A','B'] form (not a '{A,B}' literal) so the next append-if-missing
  -- block's regexp can read the list back.
  EXECUTE format(
    'ALTER TABLE public.journal_entries ADD CONSTRAINT journal_entries_source_type_check CHECK (source_type = ANY (ARRAY[%s]))',
    (SELECT string_agg(quote_literal(v), ', ') FROM unnest(vals) AS v));
END $$;

-- Verify: the constraint lists MEMBERSHIP_PAYMENT.
SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'journal_entries_source_type_check';
