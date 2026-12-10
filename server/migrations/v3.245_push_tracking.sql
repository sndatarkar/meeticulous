-- v3.245 — Marketing push slice 2: per-recipient tracking + campaign thumbnail. Additive.
-- Plan: docs/push-marketing-phase2-plan.md §8. Every send leaves data to decide with later:
--   devices        how many of the person's devices accepted the push
--   platforms      which ones ('android'/'ios'/'desktop') — iOS drops image + buttons
--   clicked_action '' = body tap, 'a0'/'a1' = which button
--   dismissed_at   swiped away without a tap (Android/desktop report this; iOS does not)
--   opted_out_at   tapped "Turn off offers" on THIS push (which campaign cost us the opt-in)
-- clicked_at + sent_at (existing) give time-to-click and send-hour performance.
-- email_campaigns.push_icon: optional small image on the right of the alert (thumbnail).
--
-- Verify:
--   SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND
--     ((table_name='campaign_recipients' AND column_name IN ('devices','platforms','clicked_action','dismissed_at','opted_out_at'))
--      OR (table_name='email_campaigns' AND column_name='push_icon'));   -- 6 rows
-- Rollback:
--   ALTER TABLE campaign_recipients DROP COLUMN IF EXISTS devices, DROP COLUMN IF EXISTS platforms,
--     DROP COLUMN IF EXISTS clicked_action, DROP COLUMN IF EXISTS dismissed_at, DROP COLUMN IF EXISTS opted_out_at;
--   ALTER TABLE email_campaigns DROP COLUMN IF EXISTS push_icon;

ALTER TABLE campaign_recipients
  ADD COLUMN IF NOT EXISTS devices        integer,
  ADD COLUMN IF NOT EXISTS platforms      text[],
  ADD COLUMN IF NOT EXISTS clicked_action text,
  ADD COLUMN IF NOT EXISTS dismissed_at   timestamptz,
  ADD COLUMN IF NOT EXISTS opted_out_at   timestamptz;

ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS push_icon text;
