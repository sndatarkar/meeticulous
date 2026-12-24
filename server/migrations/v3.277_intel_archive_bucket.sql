-- v3.277 — create the private `intel-archive` storage bucket.
-- services/intelArchive.js writes each day of raw analytics events here before
-- services/intelPrune.js deletes them. Without the bucket nothing is deleted, by
-- design, so raw events grow past their 30-day window.
-- No storage policies are added: only the server (service role) reads or writes it.
-- Safe to re-run. Rollback: empty the bucket, then delete it in the dashboard.

INSERT INTO storage.buckets (id, name, public)
VALUES ('intel-archive', 'intel-archive', false)
ON CONFLICT (id) DO UPDATE SET public = false;
