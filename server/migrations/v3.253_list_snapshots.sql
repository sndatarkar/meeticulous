-- v3.253 — Weekly "Best <profession> in <city>" list snapshots (/lists/<slug>).
-- Written ONLY by services/lists/listSnapshots.js during the Saturday-night weekly
-- maintenance; read by GET /api/lists/:slug, the /prerender/lists bot HTML and the
-- sitemap. Frozen weekly on purpose: the page a crawler sees is stable all week.
-- Service role only (RLS on, no policies, anon/authenticated revoked).
-- Additive + idempotent. Rollback: DROP TABLE list_snapshots;

CREATE TABLE IF NOT EXISTS list_snapshots (
  slug             text PRIMARY KEY,            -- best-physiotherapists-in-nagpur
  profession_slug  text,                        -- categories.slug, NULL = every profession
  city_slug        text,                        -- NULL = all of India
  host_count       int  NOT NULL DEFAULT 0,
  indexable        boolean NOT NULL DEFAULT false,  -- host_count >= 5
  week_of          date NOT NULL,               -- Sunday (IST) the ranking was frozen
  title            text NOT NULL,
  h1               text NOT NULL,
  description      text NOT NULL,
  data             jsonb NOT NULL DEFAULT '{}'::jsonb,  -- hosts, faqs, h2s, related lists
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS list_snapshots_indexable ON list_snapshots (indexable) WHERE indexable;

ALTER TABLE list_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON list_snapshots FROM anon, authenticated;
