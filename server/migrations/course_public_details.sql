ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS public_details jsonb;
COMMENT ON COLUMN public.courses.public_details IS 'Public course page content and lesson durations in sort order. No protected links.';
