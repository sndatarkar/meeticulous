-- v3.235: optional creative card theme for short text-only community posts (<= 140 chars).
ALTER TABLE community_posts
  ADD COLUMN IF NOT EXISTS card_theme text
  CHECK (card_theme IN ('blush', 'maroon', 'cream', 'ink'));
