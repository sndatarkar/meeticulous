-- v3.233: Snapshot discounted net service price (`service_price`) and
-- statutory TDS rate (`tds_rate`) onto `bookings` at booking creation.
--
-- Fixes two production audit defects:
--   1. F-02: bookingCapture / verifyPayment / refundService previously read live
--      `services.price`, overpaying hosts on coupon-discounted bookings or price edits.
--   2. F-07: withholdingReportService previously divided `tds_amount` by hardcoded
--      `0.01`, distorting 26Q / GSTR-8 gross sales 10x under `tds_tcs_v2` (0.1%/5%).

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS service_price numeric(12,2);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS tds_rate      numeric(6,4);

-- Best-effort backfill for historical rows that recorded `customer_total`.
-- Safe & idempotent: only populates NULL `service_price` rows.
UPDATE bookings
   SET service_price = GREATEST(
         0,
         ROUND(
           COALESCE(customer_total, 0)
           - COALESCE(platform_fee_gross, COALESCE(platform_fee_amount, 0) + COALESCE(platform_fee_gst, 0)),
           2
         )
       )
 WHERE service_price IS NULL
   AND customer_total IS NOT NULL;
