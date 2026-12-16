-- v3.258 — switch on email for five events that only had a bell until now.
-- v3.220 and v3.226 registered them with email OFF "until templates exist". The templates
-- ship with the code (config/emailTemplates.js, synced at boot). Safe to run before or after
-- the deploy: the old code never passes an email address for these events, so nothing sends.
-- Idempotent. APPLY TO the Meeticulous DB (spquowzrefozmrzoszkf).
-- Rollback: the same statement with email_enabled = FALSE.
UPDATE notification_events
   SET email_enabled = TRUE
 WHERE event_key IN ('MEMBERSHIP_NEW_POST', 'MEMBERSHIP_NEW_MEMBER', 'MEMBERSHIP_RENEWED',
                     'MEMBERSHIP_PAYMENT_FAILED', 'COMMUNITY_COLLABORATOR_ADDED');
