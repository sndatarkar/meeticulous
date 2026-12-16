-- v3.257 — Blog post comments, reactions and the written "Key takeaways" summary.
--
-- A comment is posted by a signed-in account (user_id) or by a visitor who proved an
-- email address with a one-time code. It is public at once, unless it contains a link:
-- those wait as 'pending'. Neither the visitor's email nor an IP is stored here; an
-- address is kept only if the person ticked the updates box (it then goes to the
-- existing `contacts` subscriber list). A reaction is one row per
-- post per browser (random visitor id kept in localStorage).
--
-- Additive + idempotent. Code degrades without it: the page hides comments and
-- reactions, and posts load with no summary.
--
-- Rollback:
--   DROP VIEW IF EXISTS blog_reaction_totals;
--   DROP TABLE IF EXISTS blog_reactions;
--   DROP TABLE IF EXISTS blog_comments;
--   ALTER TABLE blogs DROP COLUMN IF EXISTS summary;

ALTER TABLE blogs ADD COLUMN IF NOT EXISTS summary jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS blog_comments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  blog_slug    text NOT NULL REFERENCES blogs(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  role         text CHECK (char_length(role) <= 80),
  handle       text CHECK (char_length(handle) <= 60),   -- username of a signed-in host, never typed in
  user_id      uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_kind  text NOT NULL DEFAULT 'visitor' CHECK (author_kind IN ('visitor', 'guest', 'host')),
  body         text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by  uuid,
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS blog_comments_post ON blog_comments (blog_slug, created_at DESC) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS blog_comments_queue ON blog_comments (status, created_at DESC);

CREATE TABLE IF NOT EXISTS blog_reactions (
  blog_slug    text NOT NULL REFERENCES blogs(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  visitor_id   uuid NOT NULL,
  reaction     text NOT NULL CHECK (reaction IN ('heart', 'fire', 'idea', 'okay', 'question', 'sad')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blog_slug, visitor_id)
);

CREATE OR REPLACE VIEW blog_reaction_totals WITH (security_invoker = true) AS
SELECT blog_slug, reaction, count(*)::int AS total
FROM blog_reactions
GROUP BY blog_slug, reaction;

-- Service role only: no policies, and Supabase's default table grants are stripped.
ALTER TABLE blog_comments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_reactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON blog_comments, blog_reactions, blog_reaction_totals FROM anon, authenticated;
