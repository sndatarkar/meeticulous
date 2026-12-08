-- v3.234 — five new automatic badges + icon for Vendor of the Month.
--
-- Icons live in Supabase Storage images/badges/*.png (uploaded 2026-12-08).
-- Rule fields:
--   account_age_days          — existing vendor_metrics column
--   avg_rating / review_count — existing vendor_metrics columns
--   has_custom_domain_email   — computed in services/badgeEngine.js (enrichSnapshots)
--   featured_testimonial      — computed in services/badgeEngine.js (enrichSnapshots)
-- Apply only AFTER the engine code that computes the two new fields is deployed:
-- before that, rules on an unknown field evaluate false (badge simply not awarded),
-- so applying early is harmless, just inert.
--
-- Idempotent. Rollback:
--   DELETE FROM badges WHERE slug IN ('custom-domain-email','one-year-host',
--     'two-year-host','featured-testimonial','five-star-host');   -- cascades rules/awards
--   UPDATE badges SET name = 'Vendor of the Month', image_url = '' WHERE slug = 'vendor-of-the-month';

INSERT INTO badges (name, slug, description, image_url, category_id, badge_type, is_negative, is_bas_team, status, rule_logic)
SELECT v.name, v.slug, v.description,
       'https://spquowzrefozmrzoszkf.supabase.co/storage/v1/object/public/images/badges/' || v.icon || '.png',
       (SELECT category_id FROM badges WHERE slug = 'google-verified'),
       'automatic', false, false, 'active', 'AND'
  FROM (VALUES
    ('Business Email Verified', 'custom-domain-email', 'Signs in with an email on their own business domain.', 'email-verified'),
    ('1 Year on Meeticulous',   'one-year-host',       'Has been hosting on Meeticulous for a year.',          'first-year-medal'),
    ('2 Years on Meeticulous',  'two-year-host',       'Has been hosting on Meeticulous for two years.',       'second-anniversary-cake'),
    ('Featured Testimonial',    'featured-testimonial','Their review of Meeticulous is on our testimonials page.', 'heart-chat'),
    ('Five-Star Host',          'five-star-host',      'At least 10 reviews, every one of them five stars.',      'five-stars-ring')
  ) AS v(name, slug, description, icon)
 WHERE NOT EXISTS (SELECT 1 FROM badges b WHERE b.slug = v.slug);

-- Rules: replace any existing set for these badges (idempotent).
DELETE FROM badge_rules WHERE badge_id IN (SELECT id FROM badges WHERE slug IN
  ('custom-domain-email','one-year-host','two-year-host','featured-testimonial','five-star-host'));

INSERT INTO badge_rules (badge_id, field, operator, value, group_id)
SELECT b.id, r.field, r.op, r.val, 0
  FROM (VALUES
    ('custom-domain-email',  'has_custom_domain_email', '=',  '1'),
    -- 1-year badge hands over to the 2-year one at day 730.
    ('one-year-host',        'account_age_days',        '>=', '365'),
    ('one-year-host',        'account_age_days',        '<',  '730'),
    ('two-year-host',        'account_age_days',        '>=', '730'),
    ('featured-testimonial', 'featured_testimonial',    '=',  '1'),
    -- Perfect record: 10+ five-star guest reviews and an average of exactly 5.
    -- guest_* fields come from badgeEngine (guest_to_host, visible reviews only).
    ('five-star-host',       'guest_five_star_reviews', '>=', '10'),
    ('five-star-host',       'guest_avg_rating',        '>=', '5')
  ) AS r(slug, field, op, val)
  JOIN badges b ON b.slug = r.slug;

-- Rename to "Host of the Month" (slug kept: existing awards + links stay valid).
UPDATE badges
   SET name = 'Host of the Month',
       image_url = CASE WHEN COALESCE(image_url, '') = ''
         THEN 'https://spquowzrefozmrzoszkf.supabase.co/storage/v1/object/public/images/badges/winged-star.png'
         ELSE image_url END
 WHERE slug = 'vendor-of-the-month';
