-- v3.281_bot_message_routing.sql: how each of Tithi's replies was made and what it cost, so the AI
-- bill can be compared before and after saved answers, and today's spending survives a restart.
-- Additive, no backfill, safe to run twice. The code works without it: replies are still saved,
-- the details go to the server log only, and the daily cap starts from zero after a restart.
-- No new table, so no new policy: bot_messages keeps its RLS (server only).
-- Rollback: ALTER TABLE bot_messages DROP COLUMN route, DROP COLUMN matched_key, DROP COLUMN match_score,
--   DROP COLUMN silent_key, DROP COLUMN silent_score, DROP COLUMN tokens, DROP COLUMN cost_usd;

ALTER TABLE bot_messages
  ADD COLUMN IF NOT EXISTS route        TEXT,          -- limit, spam, person, personal, lookup, greeting, button, words, typo, ask, close, ai
  ADD COLUMN IF NOT EXISTS matched_key  TEXT,          -- the saved answer that was sent
  ADD COLUMN IF NOT EXISTS match_score  REAL,
  ADD COLUMN IF NOT EXISTS silent_key   TEXT,          -- what close match would have said (not sent)
  ADD COLUMN IF NOT EXISTS silent_score REAL,
  ADD COLUMN IF NOT EXISTS tokens       JSONB,         -- { in, out, read, write, model }
  ADD COLUMN IF NOT EXISTS cost_usd     NUMERIC(10,6);

-- Today's spending is summed at every server start.
CREATE INDEX IF NOT EXISTS bot_messages_cost_day_idx ON bot_messages (created_at) WHERE cost_usd > 0;
