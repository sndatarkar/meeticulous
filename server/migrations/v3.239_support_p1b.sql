-- v3.239 — support P1b (admin side): AI brief columns + private attachment bucket.
-- 1. support_threads.ai_brief / ai_brief_at — the 4-line agent brief written on
--    assign and reopen (services/supportBrief.js, audit M11). Without them the
--    brief write fails quietly and the inbox shows the intake line.
-- 2. Private `support` storage bucket (audit B11). Uploads go here and messages store
--    support://<threadId>/<key>, served as 1-hour signed URLs by the service role.
--    No RLS policies are added: only the server (service role) reads or writes it.
--    Without the bucket, support uploads fail ("Upload failed") by design — there is
--    no fallback to the public `images` bucket.
-- Safe to re-run.

ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS ai_brief TEXT;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS ai_brief_at TIMESTAMPTZ;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('support', 'support', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
