-- v3.247 Course delivery modes + free-preview lessons.
-- A course is delivered one of two ways: 'watch' (video lessons in-app, the
-- original behaviour) or 'online' (the host shares a Google Drive folder with the
-- buyer's Google email after payment). Hosts can also mark lessons as free
-- previews (their video_url is shown on the public page).
--
-- Apply by hand on BOTH DBs (founder). Additive; courses / course_lessons /
-- course_purchases already have RLS on with no policies (service role only), so
-- no grants are needed. Code is schema-fallback safe until applied everywhere.
--
-- Verify:
--   SELECT table_name, column_name FROM information_schema.columns
--   WHERE (table_name, column_name) IN (('courses','delivery_mode'),('courses','access_url'),
--     ('course_lessons','is_preview'),('course_purchases','buyer_google_email'));   -- 4 rows
--   SELECT 1 FROM pg_indexes WHERE indexname = 'uq_course_purchases_free_buyer';   -- 1 row
--
-- Rollback:
--   ALTER TABLE courses DROP COLUMN IF EXISTS delivery_mode;
--   ALTER TABLE courses DROP COLUMN IF EXISTS access_url;
--   ALTER TABLE course_lessons DROP COLUMN IF EXISTS is_preview;
--   ALTER TABLE course_purchases DROP COLUMN IF EXISTS buyer_google_email;
--   DROP INDEX IF EXISTS uq_course_purchases_free_buyer;

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS delivery_mode TEXT NOT NULL DEFAULT 'watch'
    CHECK (delivery_mode IN ('watch', 'online'));
ALTER TABLE courses ADD COLUMN IF NOT EXISTS access_url TEXT;
ALTER TABLE course_lessons ADD COLUMN IF NOT EXISTS is_preview BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE course_purchases ADD COLUMN IF NOT EXISTS buyer_google_email TEXT;
-- One free enrollment per buyer per course (free rows have no razorpay_order_id).
CREATE UNIQUE INDEX IF NOT EXISTS uq_course_purchases_free_buyer
  ON course_purchases(course_id, buyer_id) WHERE razorpay_order_id IS NULL;
