-- v3.244 — Marketing push (Phase 2), schema for all slices. Additive only.
-- Plan: docs/push-marketing-phase2-plan.md
--
-- 1. profiles.push_marketing_opt_in — the host's "Offers & tips" consent. Default OFF.
--    The ONE source of truth: campaign launch reads it by user_id, so there is no
--    copy on contacts to go stale. Booking alerts never read it.
-- 2. email_campaigns.push_* — content of a push campaign (the shared campaigns table).
-- 3. campaign_recipients.user_id / clicked_at — push recipients are users (the worker
--    fans out to their devices); clicked_at feeds CTR; the partial index serves the
--    1/day + 3/week frequency cap.
-- 4. feature_flags.marketing_push — kill switch, OFF, fail-closed in code.
--
-- Verify:
--   SELECT column_name FROM information_schema.columns WHERE table_schema='public'
--     AND ((table_name='profiles' AND column_name='push_marketing_opt_in')
--       OR (table_name='email_campaigns' AND column_name LIKE 'push_%')
--       OR (table_name='campaign_recipients' AND column_name IN ('user_id','clicked_at')));  -- 8 rows
--   SELECT key, enabled FROM feature_flags WHERE key='marketing_push';                     -- false
-- Rollback:
--   DROP INDEX IF EXISTS idx_camp_rcpt_push_cap;
--   ALTER TABLE campaign_recipients DROP COLUMN IF EXISTS user_id, DROP COLUMN IF EXISTS clicked_at;
--   ALTER TABLE email_campaigns DROP COLUMN IF EXISTS push_title, DROP COLUMN IF EXISTS push_body,
--     DROP COLUMN IF EXISTS push_image, DROP COLUMN IF EXISTS push_link, DROP COLUMN IF EXISTS push_actions;
--   ALTER TABLE profiles DROP COLUMN IF EXISTS push_marketing_opt_in;
--   DELETE FROM feature_flags WHERE key='marketing_push';

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS push_marketing_opt_in boolean NOT NULL DEFAULT false;

ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS push_title   text,
  ADD COLUMN IF NOT EXISTS push_body    text,
  ADD COLUMN IF NOT EXISTS push_image   text,
  ADD COLUMN IF NOT EXISTS push_link    text,
  ADD COLUMN IF NOT EXISTS push_actions jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE campaign_recipients
  ADD COLUMN IF NOT EXISTS user_id    uuid,
  ADD COLUMN IF NOT EXISTS clicked_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_camp_rcpt_push_cap
  ON campaign_recipients (user_id, sent_at)
  WHERE channel = 'push' AND status = 'sent';

INSERT INTO feature_flags (key, label, description, category, scope, enabled)
VALUES ('marketing_push', 'Marketing push',
        'Admin push campaigns (offers & tips) to hosts who opted in. Kill switch: off = nothing is sent, queued recipients wait.',
        'Operations', 'both', false)
ON CONFLICT (key) DO NOTHING;
