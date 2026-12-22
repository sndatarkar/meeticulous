-- v3.267 — Course confirmation and course link on WhatsApp, as in booking (founder, 2026-12-18)
--
-- COURSE_ENROLLED (the buyer's "You're enrolled" message, email on today) gets its
-- AiSensy campaign. services/courseEmails.js now passes the buyer's number and
--   templateParams: [buyer name, course title, host name, amount or "Free", course link]
-- Draft template text (founder submits it in AiSensy under this exact campaign name):
--   Hi {{1}}, you're enrolled in {{2}} by {{3}}.
--   Paid: {{4}}
--   Open your course: {{5}}
--   Keep this message to find your course any time. – Meeticulous
--
-- WhatsApp stays OFF until Meta approves the template. Then:
--   UPDATE notification_events SET whatsapp_enabled = true, updated_at = now()
--    WHERE event_key = 'COURSE_ENROLLED';
-- (and a live row in notification_providers is needed for any WhatsApp to leave.)
--
-- Code before this is applied: nothing changes (WhatsApp off, email as today).
-- Idempotent, additive, no grants.
-- Rollback: UPDATE notification_events SET campaign_name = '' WHERE event_key = 'COURSE_ENROLLED';

INSERT INTO public.notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, campaign_name, email_subject)
VALUES
  ('COURSE_ENROLLED', 'Course — enrolled (buyer)', true, false, false, true, 'Course Enrolled - Customer', '')
ON CONFLICT (event_key) DO NOTHING;

UPDATE public.notification_events
   SET campaign_name = 'Course Enrolled - Customer', updated_at = now()
 WHERE event_key = 'COURSE_ENROLLED' AND COALESCE(campaign_name, '') = '';
