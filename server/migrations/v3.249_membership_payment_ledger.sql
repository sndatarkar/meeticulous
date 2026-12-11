-- v3.249_membership_payment_ledger.sql — membership charges join the ledger.
--
-- membership_charges (v3.225) records every paid membership charge (monthly
-- subscription charges and one-off upgrade charges) with a full pricingEngine
-- snapshot, but no journal entry was ever posted for one: the host's share never
-- reached Vendor Payables, so the Route release (SETTLEMENT, Vendor Payables →
-- Bank) had nothing to relieve. The server now posts MEMBERSHIP_PAYMENT per charge
-- (membershipCharges.joinPayoutRail, healed by ledgerReconciler).
--
-- This allows that source type on journal_entries. COURSE_PAYMENT is allowed too,
-- so a course-ledger migration and this one can be applied in either order without
-- one dropping the other's value (each replaces the whole CHECK list).
--
-- Until applied: post_journal_entry rejects MEMBERSHIP_PAYMENT, postSafe logs and
-- alerts, the reconciler retries; no payment or entitlement is affected. Apply
-- BEFORE flipping route_sale_payouts ON (with v3.248), or the release would post a
-- SETTLEMENT debit against a payable that was never credited.
-- Apply by hand on the Meeticulous DB. NOT APPLIED as of 2026-12-11.
--
-- Rollback (only if no MEMBERSHIP_PAYMENT / COURSE_PAYMENT entries exist yet):
--   ALTER TABLE journal_entries DROP CONSTRAINT IF EXISTS journal_entries_source_type_check;
--   ALTER TABLE journal_entries ADD CONSTRAINT journal_entries_source_type_check
--     CHECK (source_type = ANY (ARRAY['ORDER_PAYMENT','SUBSCRIPTION_PAYMENT','PRODUCT_PAYMENT','SETTLEMENT',
--       'REFUND','ADJUSTMENT','REVERSAL','BANK_TRANSFER','BACKFILL','BACKFILL_SETTLEMENT','RESCHEDULE_FEE']));

ALTER TABLE journal_entries DROP CONSTRAINT IF EXISTS journal_entries_source_type_check;
ALTER TABLE journal_entries ADD CONSTRAINT journal_entries_source_type_check
  CHECK (source_type = ANY (ARRAY[
    'ORDER_PAYMENT', 'SUBSCRIPTION_PAYMENT', 'PRODUCT_PAYMENT', 'COURSE_PAYMENT', 'MEMBERSHIP_PAYMENT',
    'SETTLEMENT', 'REFUND', 'ADJUSTMENT', 'REVERSAL', 'BANK_TRANSFER', 'BACKFILL',
    'BACKFILL_SETTLEMENT', 'RESCHEDULE_FEE'
  ]));

-- Verify: the constraint lists MEMBERSHIP_PAYMENT.
SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'journal_entries_source_type_check';
