-- v3.263 — Host booking webhooks (Pro): tables, plan limit and the paused-webhook notice.
--
-- A host registers up to `subscription_plans.limits.webhooks` HTTPS URLs. Each booking
-- event (confirmed, rescheduled, cancelled) becomes one host_webhook_deliveries row per
-- webhook, sent at once and retried by a 5-minute job. `secret_enc` is the signing secret,
-- encrypted by the app. UNIQUE (webhook_id, event_key) makes a re-run enqueue a no-op.
--
-- Additive + idempotent. Service role only: RLS on, no policies, default grants stripped.
-- The host_webhooks flag ships OFF, so nothing is sent until it is flipped.
-- Apply on BOTH DBs.
--
-- Rollback:
--   DELETE FROM notification_events WHERE event_key = 'HOST_WEBHOOK_PAUSED';
--   UPDATE subscription_plans SET limits = limits - 'webhooks';
--   DROP TABLE IF EXISTS host_webhook_deliveries;
--   DROP TABLE IF EXISTS host_webhooks;
--   NOTIFY pgrst, 'reload schema';

BEGIN;

CREATE TABLE IF NOT EXISTS host_webhooks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id       uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  url           text NOT NULL CHECK (char_length(url) <= 2000),
  secret_enc    text NOT NULL,
  events        text[] NOT NULL,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused')),
  failing_since timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS host_webhooks_host ON host_webhooks (host_id);

CREATE TABLE IF NOT EXISTS host_webhook_deliveries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id       uuid NOT NULL REFERENCES host_webhooks(id) ON DELETE CASCADE,
  host_id          uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event            text NOT NULL,
  event_key        text NOT NULL,
  payload          jsonb NOT NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts         int NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  last_status_code int,
  last_error       text,
  delivered_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webhook_id, event_key)
);
CREATE INDEX IF NOT EXISTS host_webhook_deliveries_due ON host_webhook_deliveries (next_attempt_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS host_webhook_deliveries_host ON host_webhook_deliveries (host_id, created_at DESC);

ALTER TABLE host_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE host_webhook_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON host_webhooks, host_webhook_deliveries FROM PUBLIC, anon, authenticated;
GRANT ALL ON host_webhooks, host_webhook_deliveries TO service_role;

-- Plan limit: read from subscription_plans.limits.webhooks, never hardcoded in app code.
UPDATE subscription_plans SET limits = COALESCE(limits, '{}'::jsonb) || '{"webhooks":3}'::jsonb
 WHERE slug IN ('premium', 'premium_founding', 'creator', 'professional', 'supreme');

-- Sent when a webhook is paused after 3 days without success. Email + in-app, no WhatsApp.
INSERT INTO notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, email_subject)
VALUES
  ('HOST_WEBHOOK_PAUSED', 'Webhook paused', TRUE, FALSE, TRUE, TRUE, 'We paused one of your webhooks')
ON CONFLICT (event_key) DO UPDATE
  SET email_enabled  = EXCLUDED.email_enabled,
      in_app_enabled = EXCLUDED.in_app_enabled,
      is_active      = EXCLUDED.is_active;

NOTIFY pgrst, 'reload schema';

COMMIT;
