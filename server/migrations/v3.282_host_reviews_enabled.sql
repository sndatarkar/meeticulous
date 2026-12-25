-- v3.282_host_reviews_enabled.sql: a host can turn guest reviews off for their own page.
-- false = guests are not asked for a review, new guest reviews are refused, and the host's
-- reviews, ratings and testimonials are not public. No review row is changed or deleted.
-- Separate from reviews.status (admin moderation of one review).
-- Additive and safe to run twice. Without it the server treats every host as on.
-- Rollback: ALTER TABLE public.profiles DROP COLUMN reviews_enabled;  -- shows everyone's reviews again

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS reviews_enabled BOOLEAN NOT NULL DEFAULT true;
