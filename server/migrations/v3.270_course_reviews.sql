-- Verified enrollment reviews. Existing booking and product rows are unchanged.
BEGIN;
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS course_purchase_id uuid REFERENCES public.course_purchases(id) ON DELETE CASCADE;
ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_course_target_check;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_course_target_check CHECK (
  (course_id IS NULL AND course_purchase_id IS NULL) OR
  (course_id IS NOT NULL AND course_purchase_id IS NOT NULL AND booking_id IS NULL
   AND product_purchase_id IS NULL AND product_id IS NULL AND direction = 'guest_to_host')
);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_course_purchase_unique
  ON public.reviews (course_purchase_id) WHERE course_purchase_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS reviews_course_visible
  ON public.reviews (course_id, created_at DESC) WHERE course_id IS NOT NULL AND status <> 'hidden';
NOTIFY pgrst, 'reload schema';
COMMIT;
