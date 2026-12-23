-- v3.276_mask_logged_codes.sql
--
-- Clean-up of old rows: replaces one-time codes that earlier versions wrote into the
-- message logs. The codes expired ten minutes after they were sent. No row is deleted,
-- so counts, status and "already sent" checks do not change.
--
-- Run AFTER the release with utils/codeMask.js is live. Before that, new rows would
-- still arrive with a code. Safe to run more than once.
--
-- Mail that is still waiting ('queued', 'sending') is left alone.
--
-- Roll back: none. The old text is gone on purpose.
--
-- Status: see docs/database-schema.md, Migration Status Log.

UPDATE public.email_logs
   SET subject = 'Code hidden', html = ''
 WHERE event_key IN ('BOOKING_OTP', 'WHATSAPP_VERIFY_OTP', 'PASSWORD_RESET')
   AND status NOT IN ('queued', 'sending')
   AND coalesce(subject, '') NOT LIKE '%••••••%'
   AND coalesce(subject, '') <> 'Code hidden';

UPDATE public.notification_logs
   SET payload = payload || jsonb_build_object(
         'templateParams', jsonb_build_array('••••••'),
         'buttonParams', jsonb_build_array('••••••'))
 WHERE event_key IN ('BOOKING_OTP', 'WHATSAPP_VERIFY_OTP', 'PASSWORD_RESET')
   AND channel = 'whatsapp'
   AND payload ? 'templateParams';
