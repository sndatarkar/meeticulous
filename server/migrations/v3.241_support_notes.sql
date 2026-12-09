-- v3.241: internal notes on support chat threads (audit M3).
-- Adds 'note' to the allowed support_messages.sender values. Idempotent.
ALTER TABLE support_messages DROP CONSTRAINT IF EXISTS support_messages_sender_check;
ALTER TABLE support_messages
  ADD CONSTRAINT support_messages_sender_check
  CHECK (sender IN ('user','bot','admin','system','note'));
