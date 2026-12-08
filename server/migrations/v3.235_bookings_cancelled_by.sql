-- v3.235 — record WHO cancelled a booking.
--   'host'   : host cancelled (bookingController.cancelBooking)
--   'guest'  : guest cancelled (session or manage-booking link)
--   'system' : unpaid pending hold expired (expireStalePendingBookings)
-- NULL = cancelled before this column existed (unknown).
-- Feeds the "Needs Improvement" badge (host cancellations only), so a guest's
-- cancellation never counts against the host.
-- Additive; code drops the field on "column does not exist" until applied.
-- Rollback: ALTER TABLE bookings DROP COLUMN IF EXISTS cancelled_by;

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cancelled_by text
  CHECK (cancelled_by IN ('host', 'guest', 'system'));

CREATE INDEX IF NOT EXISTS idx_bookings_host_cancelled
  ON bookings (host_id, cancelled_at) WHERE cancelled_by = 'host';
