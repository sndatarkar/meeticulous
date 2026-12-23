-- v3.274_revoke_browser_reads_profiles_products_reviews.sql
--
-- Follow-up to v3.268: the last three tables that anon + authenticated could still
-- read in full through PostgREST. The API already chooses which columns and rows
-- the public may see; these grants went around it.
--
-- The browser never reads these tables: there is no supabase.from( / .rpc( call
-- and no realtime table subscription in client/src, and nothing in the repository
-- calls /rest/v1 (checked 2026-12-23). Every read goes through the Express API
-- with the service role, which these revokes do not touch.
--
-- A table-level REVOKE also removes the column-level grants that v3.205 left on
-- profiles.
--
-- Roll back: grant SELECT on the one table back to the two browser roles. For
-- profiles use the column list from v3.205, never the whole table.
--
-- Status: see docs/database-schema.md, Migration Status Log.

REVOKE SELECT ON TABLE public.profiles FROM anon, authenticated;
REVOKE SELECT ON TABLE public.products FROM anon, authenticated;
REVOKE SELECT ON TABLE public.reviews FROM anon, authenticated;
