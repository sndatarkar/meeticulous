-- v3.234 — revoke TRUNCATE from the browser roles on every public table.
--
-- Open finding from 2026-11-17 (CLAUDE.md, "Open security gap"): v3.206 revoked
-- INSERT/UPDATE/DELETE from anon/authenticated but not TRUNCATE, and RLS does not
-- cover TRUNCATE. Not reachable today (PostgREST has no TRUNCATE verb, so the
-- publishable key has no route to it), but it is the posture v3.206 set out to
-- close. The browser never truncates anything: it uses supabase-js for auth and
-- realtime only (verified for v3.206).
--
-- REVOKE-only and idempotent. Also sets the default so tables created later by
-- postgres do not get the grant back.
--
-- Verify (expect 0):
--   SELECT count(*) FROM information_schema.role_table_grants
--   WHERE table_schema = 'public' AND grantee IN ('anon','authenticated')
--     AND privilege_type = 'TRUNCATE';
-- Rollback:
--   GRANT TRUNCATE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
--   ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
--     GRANT TRUNCATE ON TABLES TO anon, authenticated;

REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE ON TABLES FROM anon, authenticated;
