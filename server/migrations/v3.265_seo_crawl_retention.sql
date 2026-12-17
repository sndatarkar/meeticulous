-- v3.265_seo_crawl_retention.sql
-- The SEO check kept every run for ever: 73 MB of a 136 MB database on 2026-12-17, growing by
-- about 1.5 MB a run. Nothing in super admin reads further back than the run before the latest.
--
-- Every night, for runs that are not one of the two newest finished ones:
--   after 7 days   the page details (seo_crawl_pages.raw_signals) are emptied. The rows stay:
--                  "how long have we known this page" counts them.
--   after 90 days  the page rows and their issues are deleted.
-- seo_crawls and seo_score_snapshots are never touched, so the score history stays complete.
--
-- This deletes data that cannot be brought back. Running this file only schedules the job;
-- the first clean-up is the next night. The freed space is reused by new runs; the database
-- does not get smaller by itself.
-- Apply by hand to the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent.
-- Undo: SELECT cron.unschedule('seo-crawl-retention'); DROP FUNCTION public.prune_seo_crawls();

BEGIN;

CREATE OR REPLACE FUNCTION public.prune_seo_crawls()
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  keep uuid[];
  emptied int;
  removed int;
BEGIN
  -- Super admin always needs these two, however old they are.
  SELECT coalesce(array_agg(id), '{}') INTO keep FROM (
    SELECT id FROM seo_crawls WHERE status = 'done' ORDER BY started_at DESC LIMIT 2) newest;

  DELETE FROM seo_issues i USING seo_crawls c
   WHERE c.id = i.crawl_id AND c.started_at < now() - interval '90 days' AND c.id <> ALL (keep);
  DELETE FROM seo_crawl_pages p USING seo_crawls c
   WHERE c.id = p.crawl_id AND c.started_at < now() - interval '90 days' AND c.id <> ALL (keep);
  GET DIAGNOSTICS removed = ROW_COUNT;

  UPDATE seo_crawl_pages p SET raw_signals = '{}'::jsonb FROM seo_crawls c
   WHERE c.id = p.crawl_id AND c.started_at < now() - interval '7 days' AND c.id <> ALL (keep)
     AND p.raw_signals <> '{}'::jsonb;
  GET DIAGNOSTICS emptied = ROW_COUNT;

  RETURN jsonb_build_object('emptied', emptied, 'removed', removed);
END $$;

REVOKE ALL ON FUNCTION public.prune_seo_crawls() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_seo_crawls() TO service_role;

-- 21:00 UTC = 02:30 IST.
DO $$ BEGIN PERFORM cron.unschedule('seo-crawl-retention'); EXCEPTION WHEN OTHERS THEN NULL; END $$;
SELECT cron.schedule('seo-crawl-retention', '0 21 * * *', 'SELECT public.prune_seo_crawls()');

COMMIT;
