-- v3.240 — support Phase 3a ("measure"): lifecycle timestamps behind the KPI cards (audit M2).
-- support_threads: first_waiting_at (first handoff, set once), first_human_response_at (first
--   non-intro admin message, set once), resolved_at, reopened_at, reopen_count, auto_closed_at
--   (written by a later phase's auto-close job; only the column is added here).
-- bot_escalations: first_reply_at (first non-note reply), closed_at.
-- Backfills are idempotent (only fill NULLs). Safe to re-run.

ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS first_waiting_at TIMESTAMPTZ;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS first_human_response_at TIMESTAMPTZ;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS reopen_count INT NOT NULL DEFAULT 0;
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS auto_closed_at TIMESTAMPTZ;

ALTER TABLE bot_escalations ADD COLUMN IF NOT EXISTS first_reply_at TIMESTAMPTZ;
ALTER TABLE bot_escalations ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;

-- first_human_response_at: earliest admin message that is not the auto-intro.
-- Mirrors config/supportAgents.isIntroMessage: body ENDS WITH the intro tail
-- "Give me a moment to read your messages and I'll help you right away."
UPDATE support_threads t SET first_human_response_at = m.first_at
FROM (
  SELECT thread_id, MIN(created_at) AS first_at
  FROM support_messages
  WHERE sender = 'admin'
    AND NOT (body LIKE '%Give me a moment to read your messages and I''ll help you right away.')
  GROUP BY thread_id
) m
WHERE m.thread_id = t.id AND t.first_human_response_at IS NULL;

-- first_waiting_at: threads that ever left the bot phase. Earliest HANDOFF system note, else
-- sla_waiting_since, else created_at. Welcome notes (also sender='system') are NOT handoffs.
-- Matched texts mirror controllers/supportController.js (escalate: 'Thanks — connecting you to
-- the Meeticulous team' / 'Thanks — our team is offline right now') and
-- services/supportHandoff.js (HANDOFF_NOTE = 'Handed over from the website chat.').
UPDATE support_threads t SET first_waiting_at = COALESCE(
  (SELECT MIN(m.created_at) FROM support_messages m
    WHERE m.thread_id = t.id AND m.sender = 'system'
      AND (m.body LIKE 'Thanks — connecting you to the Meeticulous team%'
        OR m.body LIKE 'Thanks — our team is offline right now%'
        OR m.body = 'Handed over from the website chat.')),
  t.sla_waiting_since, t.created_at)
WHERE t.first_waiting_at IS NULL AND t.status <> 'bot';

-- resolved_at: best available proxy for already-resolved threads.
UPDATE support_threads SET resolved_at = updated_at
WHERE status = 'resolved' AND resolved_at IS NULL;

-- bot_escalations.first_reply_at: earliest non-note reply.
UPDATE bot_escalations e SET first_reply_at = r.first_at
FROM (
  SELECT escalation_id, MIN(created_at) AS first_at
  FROM bot_escalation_replies WHERE channel <> 'note' GROUP BY escalation_id
) r
WHERE r.escalation_id = e.id AND e.first_reply_at IS NULL;
