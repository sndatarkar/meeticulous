-- v3.241 — Badges v2: verified business email + per-badge earn action.
--
-- 1) profiles.business_email / business_email_verified_at
--    A host proves they own an address on their own domain with a 6-character
--    code (POST /api/vendor/badges/business-email/send + /verify). It is NOT a
--    login and never creates an account. badgeEngine.enrichSnapshots reads it:
--    has_custom_domain_email = custom login email OR verified business email.
--    Privacy: profiles has no table-level SELECT for anon/authenticated
--    (column grants, v3.205), so these new columns are not readable through the
--    public API; the public host profile selects an explicit column list.
--
-- 2) badges.earn_action — which flow the badge page's Earn button runs.
--    The client maps the key to a screen; NULL = no button (time-based, or
--    awarded by the team).
--
-- Idempotent. Code reads both with a missing-column fallback, so applying
-- before or after deploy is safe. Rollback:
--   DROP INDEX IF EXISTS profiles_business_email_verified_uniq;
--   ALTER TABLE profiles DROP COLUMN IF EXISTS business_email, DROP COLUMN IF EXISTS business_email_verified_at;
--   ALTER TABLE badges DROP COLUMN IF EXISTS earn_action;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS business_email text,
  ADD COLUMN IF NOT EXISTS business_email_verified_at timestamptz;

-- One verified owner per address (stored lower-cased by the controller).
CREATE UNIQUE INDEX IF NOT EXISTS profiles_business_email_verified_uniq
  ON profiles (lower(business_email))
  WHERE business_email_verified_at IS NOT NULL;

ALTER TABLE badges ADD COLUMN IF NOT EXISTS earn_action text;

UPDATE badges b SET earn_action = v.action
  FROM (VALUES
    ('custom-domain-email',   'business_email'),
    ('linkedin-verified',     'linkedin'),
    ('featured-testimonial',  'platform_review'),
    ('founding-member',       'go_pro'),
    ('hundred-bookings-club', 'share_page'),
    ('reliable-host',         'share_page'),
    ('five-star-host',        'ask_reviews'),
    ('loved-by-regulars',     'reward_regulars')
  ) AS v(slug, action)
 WHERE b.slug = v.slug;
