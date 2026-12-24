-- v3.280_membership_host_suspended_event.sql: the email and bell that ask a suspended host's
-- paying members to cancel the payment in their own payment app.
-- Transactional: it is about a payment the member makes. The template ships with the code
-- (config/emailTemplates.js, synced at boot). Additive and safe to run twice.
-- Without it the email goes out; the bell is off once the server has added the row on boot.
-- Rollback: UPDATE notification_events SET is_active = FALSE WHERE event_key = 'MEMBERSHIP_HOST_SUSPENDED';

INSERT INTO notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, email_subject)
VALUES
  ('MEMBERSHIP_HOST_SUSPENDED', 'Membership — host suspended', TRUE, FALSE, TRUE, TRUE, 'Please cancel your membership payment')
-- The server may have added the row on boot already, with the bell off.
ON CONFLICT (event_key) DO UPDATE SET in_app_enabled = EXCLUDED.in_app_enabled;
