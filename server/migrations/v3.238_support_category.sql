-- v3.238 — support intake category (support P1a, audit B3/U3).
-- The host picks one of five categories when asking for a person; it drives
-- priority + team routing in the admin inbox. Ids mirror
-- server/config/supportCategories.js and client/src/utils/supportTeams.js.
-- Code degrades without it: the category write at escalation is best-effort and
-- the inbox falls back to the subject regex. Safe to re-run.

ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS category TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_threads_category_check') THEN
    ALTER TABLE support_threads
      ADD CONSTRAINT support_threads_category_check
      CHECK (category IS NULL OR category IN ('payout', 'kyc', 'bookings', 'billing', 'bug'));
  END IF;
END $$;
