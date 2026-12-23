-- v3.275_product_purchase_order_unique.sql
--
-- One purchase row per Razorpay order. The index was written in v1.10 but was
-- never created on the live database. materializeProductPurchase already handles
-- the unique error (23505) when the browser confirmation and the webhook arrive
-- together, so the code needs no change.
--
-- Only the paid-order index of v1.10 is here. Its second index (one free download
-- per product and email) must NOT be applied yet: freeDownload (productController) inserts a new
-- row when the 24-hour link has expired, and that insert would fail.
--
-- Fails without changing anything if duplicates exist. Check first:
--   SELECT razorpay_order_id, count(*) FROM public.product_purchases
--   WHERE razorpay_order_id IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
--
-- Roll back: DROP INDEX public.idx_product_purchases_rzp_order;
--
-- Status: see docs/database-schema.md, Migration Status Log.

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_purchases_rzp_order
  ON public.product_purchases (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL;
