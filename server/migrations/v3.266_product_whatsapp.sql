-- v3.266 — Product checkout on WhatsApp, as in booking (founder, 2026-12-18)
--
-- 1. PRODUCT_DOWNLOAD_READY — the buyer's download link on WhatsApp. WhatsApp only:
--    the link email is still sent by utils/productEmail.js (PRODUCT_DOWNLOAD direct
--    email), so email_enabled stays false here or the buyer would get two emails.
--    Params: [buyer first name, product title, host name, download link]
-- 2. PRODUCT_SOLD_VENDOR — tells the host about every new sale or free download,
--    like BOOKING_CONFIRMED_VENDOR. Email + bell on now; WhatsApp waits for Meta.
--    Params: [host first name, buyer name, product title, amount, dashboard link]
-- 3. email_templates row for PRODUCT_SOLD_VENDOR. Inserted singly, never via
--    seedEmailTemplates.js (that script overwrites every template).
--
-- WhatsApp is OFF for both until the AiSensy template with the exact campaign_name
-- below is approved. Then (docs/aisensy-template-spec.md, "How to go live"):
--   UPDATE notification_events SET whatsapp_enabled = true, updated_at = now()
--    WHERE event_key IN ('PRODUCT_DOWNLOAD_READY', 'PRODUCT_SOLD_VENDOR');
--
-- Code before this is applied: the engine treats a missing event row as email ON,
-- WhatsApp OFF. The buyer send passes no email, so nothing changes for buyers; the
-- host alert email goes out without a template row (the engine's fallback) — apply
-- with or before the deploy.
--
-- Idempotent: ON CONFLICT DO NOTHING / NOT EXISTS guards. Additive, no grants.
-- Rollback:
--   DELETE FROM email_templates WHERE event_key = 'PRODUCT_SOLD_VENDOR';
--   DELETE FROM notification_events WHERE event_key IN ('PRODUCT_DOWNLOAD_READY', 'PRODUCT_SOLD_VENDOR');

INSERT INTO public.notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, campaign_name, email_subject)
VALUES
  ('PRODUCT_DOWNLOAD_READY', 'Product — download link (buyer)', false, false, false, true, 'Product Download Ready - Guest', ''),
  ('PRODUCT_SOLD_VENDOR',    'Product — new sale (host)',        true,  false, true,  true, 'Product Sold - Vendor', '')
ON CONFLICT (event_key) DO NOTHING;

-- uq_email_template_active is a PARTIAL unique index (event_key, audience) WHERE
-- status='active', so ON CONFLICT can't target it — guard with NOT EXISTS.
INSERT INTO public.email_templates
  (event_key, audience, name, category, subject, preview_text, html_content, cta_label, cta_url,
   status, email_category, email_reason, sender_key)
SELECT 'PRODUCT_SOLD_VENDOR', 'all', 'Product — New Sale (host)', 'Products',
  '{{buyer_name}} got {{product_title}}',
  'A new sale on Meeticulous.',
  '<h1 class="mt-h mt-h1" style="margin:0;font-family:''Bricolage Grotesque'',''Arial Black'',''Helvetica Neue'',Arial,sans-serif;font-weight:800;font-size:32px;line-height:1.1;letter-spacing:-0.03em;color:#960D32;">A new sale, {{host_first_name}}</h1>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">{{buyer_name}} just got <b>{{product_title}}</b> ({{amount}}).</p>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">The download link is already in their inbox. Every sale is listed in your dashboard.</p>',
  'See your sales', '{{dashboard_url}}',
  'active', 'New Sale',
  'You are receiving this email because someone bought your product on Meeticulous.', 'payments'
WHERE NOT EXISTS (SELECT 1 FROM public.email_templates WHERE event_key = 'PRODUCT_SOLD_VENDOR' AND audience = 'all' AND status = 'active');
