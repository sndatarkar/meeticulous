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

-- What a receipt shows beyond the money. collected_by is stored per charge because the company
-- that collects changes when the Razorpay account does.
ALTER TABLE membership_charges ADD COLUMN IF NOT EXISTS billing_cadence text;
ALTER TABLE membership_charges ADD COLUMN IF NOT EXISTS period_start timestamptz;
ALTER TABLE membership_charges ADD COLUMN IF NOT EXISTS period_end timestamptz;
ALTER TABLE membership_charges ADD COLUMN IF NOT EXISTS collected_by text;

-- The member's emails. Transactional: they follow a payment or a choice the member made.
INSERT INTO notification_events
  (event_key, display_name, email_enabled, whatsapp_enabled, in_app_enabled, is_active, email_subject)
VALUES
  ('MEMBERSHIP_WELCOME',          'Membership — welcome',          TRUE, FALSE, TRUE, TRUE, 'Welcome to your membership'),
  ('MEMBERSHIP_CONFIRMED',        'Membership — confirmed',        TRUE, FALSE, TRUE, TRUE, 'Your membership is confirmed'),
  ('MEMBERSHIP_RENEWAL_REMINDER', 'Membership — renewal reminder', TRUE, FALSE, TRUE, TRUE, 'Your membership renews soon'),
  ('MEMBERSHIP_PLAN_CHANGED',     'Membership — plan changed',     TRUE, FALSE, TRUE, TRUE, 'Your membership plan changed'),
  ('MEMBERSHIP_CANCELLED',        'Membership — cancelled',        TRUE, FALSE, TRUE, TRUE, 'Your membership is cancelled'),
  ('MEMBERSHIP_ENDED',            'Membership — ended',            TRUE, FALSE, TRUE, TRUE, 'Your membership has ended')
-- The server may have added these rows on boot already, with the bell off.
ON CONFLICT (event_key) DO UPDATE SET in_app_enabled = EXCLUDED.in_app_enabled;

INSERT INTO feature_flags (key, label, description, category, scope, enabled)
VALUES ('membership_storefront_v2', 'Membership Storefront v2',
  'New membership page: comparison table, page-wide billing switch, FAQ and terms. Ships OFF. Off = the current membership page.',
  'Community', 'both', false)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
