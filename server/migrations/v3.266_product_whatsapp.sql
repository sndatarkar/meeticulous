-- v3.266 — Product checkout on WhatsApp, as in booking (founder, 2026-12-18)
--
-- 1. PRODUCT_DOWNLOAD_READY — the buyer's download link on WhatsApp. WhatsApp only:
--    the link email is still sent by utils/productEmail.js (PRODUCT_DOWNLOAD direct
--    email), so email_enabled stays false here or the buyer would get two emails.
--    Params: [buyer first name, product title, host name, download link]
-- 2. PRODUCT_SOLD_VENDOR — tells the host about every new sale or free download,
--    like BOOKING_CONFIRMED_VENDOR. Email + bell on now; WhatsApp waits for Meta.
--    Params: [host first name, buyer name, product title, amount, dashboard link]
-- 3. The host email template is in code (config/emailTemplates.js); see the end.
--
-- WhatsApp is OFF for both until the AiSensy template with the exact campaign_name
-- below is approved. Then (docs/aisensy-template-spec.md, "How to go live"):
--   UPDATE notification_events SET whatsapp_enabled = true, updated_at = now()
--    WHERE event_key IN ('PRODUCT_DOWNLOAD_READY', 'PRODUCT_SOLD_VENDOR');
--
-- Code before this is applied: the engine treats a missing event row as email ON,
-- WhatsApp OFF; the host email comes from the boot sync either way.
--
-- Idempotent (ON CONFLICT DO NOTHING; the DELETE only hits a row the sync never wrote). No grants.
-- Rollback:
--   DELETE FROM notification_events WHERE event_key IN ('PRODUCT_DOWNLOAD_READY', 'PRODUCT_SOLD_VENDOR');

INSERT INTO public.notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, campaign_name, email_subject)
VALUES
  ('PRODUCT_DOWNLOAD_READY', 'Product — download link (buyer)', false, false, false, true, 'Product Download Ready - Guest', ''),
  ('PRODUCT_SOLD_VENDOR',    'Product — new sale (host)',        true,  false, true,  true, 'Product Sold - Vendor', '')
ON CONFLICT (event_key) DO NOTHING;

-- The host email itself lives in code (server/config/emailTemplates.js, new transactional
-- design): templateSync copies it into email_templates on every server boot. The first
-- version of this file inserted a hand-written row on the old layout (applied live
-- 2026-12-18, never sent); it is removed here so the boot sync can insert the code one.
-- seed_hash IS NULL = never written by the sync, so a synced row is never touched.
DELETE FROM public.email_templates
 WHERE event_key = 'PRODUCT_SOLD_VENDOR' AND seed_hash IS NULL;
