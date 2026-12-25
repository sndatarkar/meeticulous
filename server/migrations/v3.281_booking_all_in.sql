-- ============================================================
-- v3.281: bookings.all_in, the terms an appointment was booked on
-- ------------------------------------------------------------
-- true  = the commission also covers the payment charge and the standard TDS/TCS,
--         so the host gets price - commission (less TDS above the standard rate when
--         no PAN is on file).
-- false = the payment charge, TDS and TCS come off the host's payout. Every booking
--         made before this column, and every booking on a plan without the switch.
--
-- Written once, at booking time (bookingController), from the plan's
-- commission_rates.appointments_all_in. A later plan change never moves an old booking.
-- TDS/TCS amounts, reports and certificates do not depend on this column.
--
-- Additive, safe to run twice. APPLY BEFORE THE DEPLOY. The server also runs without it.
-- Rollback: ALTER TABLE bookings DROP COLUMN all_in;  -- only while no row is true
-- ============================================================

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS all_in boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN bookings.all_in IS
  'Pricing snapshot: commission covered the payment charge and standard TDS/TCS. Immutable after insert. v3.281';

-- ── Verify ──────────────────────────────────────────────────────────────────
SELECT data_type, is_nullable, column_default FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = 'all_in';
SELECT all_in, count(*) FROM bookings GROUP BY all_in;  -- expect: false only

-- PostgREST caches the columns: without this, inserts that name all_in can fail for a while.
NOTIFY pgrst, 'reload schema';
