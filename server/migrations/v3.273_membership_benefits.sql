-- v3.273 — membership benefits, programme page text, and terms acceptance.
-- Additive and re-runnable. Every reader treats a missing column as "not set".

-- [{ text, status: active|coming, note?, key? }], validated by lib/membershipBenefits.js.
-- The old text list (perks) stays: hosts who only use that see no change.
ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS benefits jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE community_membership_programs
  ADD COLUMN IF NOT EXISTS tagline text
    CHECK (tagline IS NULL OR char_length(tagline) <= 160);
ALTER TABLE community_membership_programs
  ADD COLUMN IF NOT EXISTS faqs jsonb NOT NULL DEFAULT '[]'::jsonb;  -- [{ question, answer }]

-- Which membership terms the member accepted at checkout, and when.
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS terms_version text;
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;

INSERT INTO feature_flags (key, label, description, category, scope, enabled)
VALUES ('membership_storefront_v2', 'Membership Storefront v2',
  'New membership page: comparison table, page-wide billing switch, FAQ and terms. Ships OFF. Off = the current membership page.',
  'Community', 'both', false)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
