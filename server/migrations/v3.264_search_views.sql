-- v3.264_search_views.sql
-- What guests really see and click on the Explore results pages (search console, step 3).
-- Plan: docs/superpowers/specs/2026-12-16-search-console-design.md, section 6.
--
-- One row per results view. The browser makes the ID, because search answers are shared
-- from a cache for 120 seconds and the server never sees the repeats.
--   seen     [{id, rank}] cards at least half visible for one second
--   clicked  [{id, rank}] cards opened, at most once each
--
-- No account, IP address, device or visitor ID is stored, so views cannot be joined
-- into one person's history. Rows are deleted after 12 months.
--
-- Additive. Until it runs, tracking is dropped silently and the console says so.
-- Apply by hand to the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent.
-- Undo: SELECT cron.unschedule('search-views-retention');
--       DROP FUNCTION public.log_search_view(jsonb), public.search_report(int);
--       DROP TABLE public.search_views;

BEGIN;

CREATE TABLE IF NOT EXISTS public.search_views (
  id         uuid PRIMARY KEY,
  type       text NOT NULL,
  query      text NOT NULL DEFAULT '',          -- lower case; '' = browsing
  filters    jsonb NOT NULL DEFAULT '{}'::jsonb, -- only the ones in use
  page       smallint NOT NULL DEFAULT 1,
  match      text NOT NULL DEFAULT '',          -- exact | partial | relaxed_* | none
  total      int NOT NULL DEFAULT 0,
  seen       jsonb NOT NULL DEFAULT '[]'::jsonb,
  clicked    jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_search_views_created ON public.search_views (created_at);

ALTER TABLE public.search_views ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.search_views FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.search_views TO service_role;

-- A view reports more than once (the guest scrolls, hides the tab, clicks). Each call
-- adds what is new: a card counts once per view, however often it is sent. A view stops
-- accepting reports after a day, so an old ID cannot be replayed.
CREATE OR REPLACE FUNCTION public.log_search_view(v jsonb)
RETURNS void
LANGUAGE sql
SET search_path = public, pg_temp
AS $$
  INSERT INTO search_views AS s (id, type, query, filters, page, match, total, seen, clicked)
  VALUES ((v->>'id')::uuid, v->>'type', v->>'query', v->'filters', (v->>'page')::smallint,
          v->>'match', (v->>'total')::int, v->'seen', v->'clicked')
  ON CONFLICT (id) DO UPDATE SET
    seen = (SELECT coalesce(jsonb_agg(x ORDER BY (x->>'rank')::int), '[]') FROM (
              SELECT DISTINCT ON (e->>'id') e AS x FROM jsonb_array_elements(s.seen || excluded.seen) WITH ORDINALITY t(e, n)
               ORDER BY e->>'id', n LIMIT 24) q),
    clicked = (SELECT coalesce(jsonb_agg(x ORDER BY (x->>'rank')::int), '[]') FROM (
              SELECT DISTINCT ON (e->>'id') e AS x FROM jsonb_array_elements(s.clicked || excluded.clicked) WITH ORDINALITY t(e, n)
               ORDER BY e->>'id', n LIMIT 24) q)
  WHERE s.created_at > now() - interval '1 day';
$$;

-- Everything the console shows for the last p_days, in one answer.
--   searches    first pages with typed words. Page 2 is the same search.
--   unanswered  searches where no listing matched the words
CREATE OR REPLACE FUNCTION public.search_report(p_days int)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH v AS (
    SELECT *, (created_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
           query <> '' AND page = 1 AS is_search,
           match NOT IN ('exact', 'partial') AS unmatched,
           jsonb_array_length(clicked) AS clicks, jsonb_array_length(seen) AS seen_n,
           created_at > now() - make_interval(days => p_days) AS now_period
      FROM search_views WHERE created_at > now() - make_interval(days => 2 * p_days)
  ),
  totals AS (
    SELECT now_period,
           jsonb_build_object(
             'views', count(*), 'searches', count(*) FILTER (WHERE is_search),
             'unanswered', count(*) FILTER (WHERE is_search AND unmatched),
             'clickedSearches', count(*) FILTER (WHERE is_search AND clicks > 0),
             'impressions', coalesce(sum(seen_n), 0), 'clicks', coalesce(sum(clicks), 0)) AS t
      FROM v GROUP BY now_period
  ),
  days AS (
    SELECT day, count(*) FILTER (WHERE is_search) AS searches, coalesce(sum(clicks), 0) AS clicks
      FROM v WHERE now_period GROUP BY day
  ),
  queries AS (
    SELECT query, count(*) AS searches, count(*) FILTER (WHERE clicks > 0) AS clicked,
           count(*) FILTER (WHERE unmatched) AS unanswered, max(created_at) AS last_at,
           (array_agg(total ORDER BY created_at DESC))[1] AS total,
           (array_agg(type ORDER BY created_at DESC))[1] AS type
      FROM v WHERE now_period AND is_search GROUP BY query
     ORDER BY count(*) DESC, max(created_at) DESC LIMIT 300
  ),
  items AS (
    SELECT type, e->>'id' AS id, count(*) AS seen, round(avg((e->>'rank')::numeric), 1) AS rank
      FROM v, jsonb_array_elements(v.seen) e WHERE now_period GROUP BY 1, 2
  ),
  opened AS (
    SELECT type, e->>'id' AS id, count(*) AS clicks
      FROM v, jsonb_array_elements(v.clicked) e WHERE now_period GROUP BY 1, 2
  )
  SELECT jsonb_build_object(
    'totals', (SELECT t FROM totals WHERE now_period),
    'before', (SELECT t FROM totals WHERE NOT now_period),
    'days', (SELECT coalesce(jsonb_agg(d ORDER BY d.day), '[]') FROM days d),
    'queries', (SELECT coalesce(jsonb_agg(q), '[]') FROM queries q),
    'items', (SELECT coalesce(jsonb_agg(jsonb_build_object('type', i.type, 'id', i.id, 'seen', i.seen, 'rank', i.rank,
                'clicks', coalesce(o.clicks, 0))), '[]')
                FROM items i LEFT JOIN opened o USING (type, id)));
$$;

REVOKE ALL ON FUNCTION public.log_search_view(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.search_report(int)     FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_search_view(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.search_report(int)     TO service_role;

-- 12 months, then gone. 20:30 UTC = 02:00 IST.
DO $$ BEGIN PERFORM cron.unschedule('search-views-retention'); EXCEPTION WHEN OTHERS THEN NULL; END $$;
SELECT cron.schedule('search-views-retention', '30 20 * * *',
  $cron$DELETE FROM public.search_views WHERE created_at < now() - interval '12 months'$cron$);

NOTIFY pgrst, 'reload schema';

COMMIT;
