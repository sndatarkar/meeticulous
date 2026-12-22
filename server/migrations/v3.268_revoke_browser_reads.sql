-- v3.268_revoke_browser_reads.sql
--
-- F2 (host plans audit, 2026-12-18). anon + authenticated still held SELECT on
-- public.bookings and public.availability, so any signed-in user could read
-- every booking row (guest_phone included) straight from PostgREST with the
-- public anon key, skipping the API's contact-visibility rule.
--
-- The browser never reads these tables: there is no supabase.from( call and no
-- realtime table subscription in client/src (checked 2026-12-18). Every read
-- goes through the Express API with the service role, which these revokes do
-- not touch.
--
-- Roll back: grant SELECT on the same two tables back to the two browser roles
-- (only if a browser read is ever added on purpose, with RLS reviewed first).
--
-- Status: APPLIED 2026-12-18 on the live Meeticulous DB (founder's go). Verified:
-- anon/authenticated hold no SELECT on either table; service_role still does.

REVOKE SELECT ON TABLE public.bookings FROM anon, authenticated;
REVOKE SELECT ON TABLE public.availability FROM anon, authenticated;
