-- v3.237 — Support P0 (host-support audit 2026-12-09, PR feat/support-p0)
--
-- 1. bot_escalations SLA stamps — mirrors v3.191 on support_threads, so the
--    support-sla-nudge job alerts once per breach for Tithi-widget escalations
--    and survives restarts. Code reads these columns but degrades (skips the
--    escalation half, logs) until this is applied.
-- 2. notification_events rows SUPPORT_REPLY / SUPPORT_RESOLVED — email ON,
--    WhatsApp OFF (flip when AiSensy is wired), in_app OFF (supportNotify writes
--    the bell row itself, as its dedupe marker).
-- 3. email_templates for both events. Inserted singly, never via
--    seedEmailTemplates.js (that script overwrites every template).
--
-- Idempotent: IF NOT EXISTS / ON CONFLICT DO NOTHING / NOT EXISTS guards.

ALTER TABLE public.bot_escalations
  ADD COLUMN IF NOT EXISTS sla_alerted_clock TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sla_alerted_level SMALLINT;

INSERT INTO public.notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, campaign_name, email_subject)
VALUES
  ('SUPPORT_REPLY',    'Support — agent replied',    true, false, false, true, '', ''),
  ('SUPPORT_RESOLVED', 'Support — request resolved', true, false, false, true, '', '')
ON CONFLICT (event_key) DO NOTHING;

-- uq_email_template_active is a PARTIAL unique index (event_key, audience) WHERE
-- status='active', so ON CONFLICT can't target it — guard with NOT EXISTS.
INSERT INTO public.email_templates
  (event_key, audience, name, category, subject, preview_text, html_content, cta_label, cta_url,
   status, email_category, email_reason, sender_key)
SELECT 'SUPPORT_REPLY', 'all', 'Support — Agent Replied', 'Support',
  '{{agent_name}} replied to {{reference}}',
  'Your support conversation has a new reply.',
  '<h1 class="mt-h mt-h1" style="margin:0;font-family:''Bricolage Grotesque'',''Arial Black'',''Helvetica Neue'',Arial,sans-serif;font-weight:800;font-size:32px;line-height:1.1;letter-spacing:-0.03em;color:#960D32;">You have a reply, {{first_name}}</h1>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">{{agent_name}} answered your support request {{reference}}:</p>'
  || '<p class="mt-fg2" style="margin:14px 0 0;padding:12px 16px;border-left:3px solid #960D32;border-radius:8px;background:#FBEFF1;font:400 15px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">{{preview}}</p>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">Open Help to read the full reply and continue the conversation.</p>',
  'Open Help', '{{chat_url}}',
  'active', 'Product Feedback',
  'You are receiving this email because you asked Meeticulous support for help.', 'tithi'
WHERE NOT EXISTS (SELECT 1 FROM public.email_templates WHERE event_key = 'SUPPORT_REPLY' AND audience = 'all' AND status = 'active');

INSERT INTO public.email_templates
  (event_key, audience, name, category, subject, preview_text, html_content, cta_label, cta_url,
   status, email_category, email_reason, sender_key)
SELECT 'SUPPORT_RESOLVED', 'all', 'Support — Request Resolved', 'Support',
  'Your request {{reference}} is resolved',
  'Still stuck? Reply and it reopens.',
  '<h1 class="mt-h mt-h1" style="margin:0;font-family:''Bricolage Grotesque'',''Arial Black'',''Helvetica Neue'',Arial,sans-serif;font-weight:800;font-size:32px;line-height:1.1;letter-spacing:-0.03em;color:#960D32;">All sorted, {{first_name}}</h1>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">We marked your support request {{reference}} as resolved.</p>'
  || '<p class="mt-fg1" style="margin:16px 0 0;font:400 16px/1.6 ''Poppins'',''Helvetica Neue'',Arial,sans-serif;color:#2B0A14;">Still stuck? Just reply in the conversation and it reopens. No need to start over.</p>',
  'View conversation', '{{chat_url}}',
  'active', 'Product Feedback',
  'You are receiving this email because you asked Meeticulous support for help.', 'tithi'
WHERE NOT EXISTS (SELECT 1 FROM public.email_templates WHERE event_key = 'SUPPORT_RESOLVED' AND audience = 'all' AND status = 'active');
