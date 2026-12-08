-- v3.236 — Web Push device subscriptions (Phase 1: transactional push + app badge).
-- One row per browser/device a signed-in user enabled notifications on. The
-- endpoint is the push-service URL the browser handed us; p256dh/auth are the
-- keys web-push encrypts the payload with. A user can have many rows (phone,
-- laptop, …).
--
-- Written ONLY by the server (service_role) via POST/DELETE /api/push/subscribe.
-- RLS on with no policies, no anon/authenticated grants — the v3.186/v3.206
-- posture. Dead rows are pruned by the sender: 404/410 from the push service
-- deletes the row; repeated other failures bump failure_count until it is dropped.
--
-- marketing_opt_in is for Phase 2 (marketing push via Admin → Campaigns). Ships
-- false and nothing reads it yet.
--
-- Additive; services/push/webPush.js fails soft (no table = no push, bell still
-- works) so this is safe to apply before or after the code deploys.
-- Rollback: DROP TABLE IF EXISTS push_subscriptions;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint         text NOT NULL UNIQUE,
  p256dh           text NOT NULL,
  auth             text NOT NULL,
  platform         text CHECK (platform IN ('ios', 'android', 'desktop')),
  user_agent       text,
  marketing_opt_in boolean NOT NULL DEFAULT false,
  failure_count    int NOT NULL DEFAULT 0,
  last_failure_at  timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT push_endpoint_https CHECK (endpoint LIKE 'https://%')
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions (user_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON push_subscriptions FROM anon, authenticated;

-- Ships OFF. The featureRegistry entry also carries enabled:false, so a boot
-- before this migration still creates the row OFF.
INSERT INTO feature_flags (key, label, description, category, scope, enabled)
VALUES (
  'web_push',
  'Web push notifications',
  'Booking push notifications + app icon badge for the installed Meeticulous app (Android, iPhone 16.4+ Home Screen, desktop). Off = no Enable button, no service worker, no pushes sent; the bell is unchanged.',
  'Operations',
  'both',
  false
)
ON CONFLICT (key) DO NOTHING;
