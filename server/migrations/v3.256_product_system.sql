-- v3.256_product_system.sql
-- Additive schema for the upgraded Product System:
--   1. Rich listing & SEO/GEO fields on `products` (mirroring `services` v2):
--      short_description, long_description, included_items, preview_images, faqs, important_note
--   2. Coupon redemption trace on `product_purchases` (mirroring `bookings` v3.204):
--      coupon_id, discount_amount
--   3. Verified product purchase reviews on `reviews`:
--      product_id, product_purchase_id + partial unique index per (product_purchase_id, reviewer_id)
--
-- All writers/readers in server controllers include 42703 schema fallbacks so code deploys safely
-- before or after this migration is applied.
--
-- Rollback:
--   DROP INDEX IF EXISTS idx_reviews_product;
--   DROP INDEX IF EXISTS reviews_product_purchase_reviewer_uniq;
--   ALTER TABLE reviews DROP COLUMN IF EXISTS product_purchase_id, DROP COLUMN IF EXISTS product_id;
--   ALTER TABLE product_purchases DROP COLUMN IF EXISTS discount_amount, DROP COLUMN IF EXISTS coupon_id;
--   ALTER TABLE products
--     DROP COLUMN IF EXISTS important_note,
--     DROP COLUMN IF EXISTS faqs,
--     DROP COLUMN IF EXISTS preview_images,
--     DROP COLUMN IF EXISTS included_items,
--     DROP COLUMN IF EXISTS long_description,
--     DROP COLUMN IF EXISTS short_description;

-- 1. Rich product content & AEO/GEO fields
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS short_description text,
  ADD COLUMN IF NOT EXISTS long_description text,
  ADD COLUMN IF NOT EXISTS included_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS preview_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS important_note text;

-- 2. Coupon trace on product_purchases (the purchase row is the redemption record)
ALTER TABLE product_purchases
  ADD COLUMN IF NOT EXISTS coupon_id uuid REFERENCES coupons(id),
  ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0;

-- 3. Verified buyer reviews for digital products
ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS product_id uuid REFERENCES products(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS product_purchase_id uuid REFERENCES product_purchases(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS reviews_product_purchase_reviewer_uniq
  ON reviews (product_purchase_id, reviewer_id)
  WHERE product_purchase_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reviews_product
  ON reviews (product_id)
  WHERE product_id IS NOT NULL;
