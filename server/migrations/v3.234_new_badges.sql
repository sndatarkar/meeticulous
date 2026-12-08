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
--     'two-year-host','featured-testimonial','five-star-host','hundred-bookings-club',
--     'reliable-host','loved-by-regulars','needs-improvement');   -- cascades rules/awards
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
    ('Five-Star Host',          'five-star-host',      'At least 10 reviews, every one of them five stars.',      'five-stars-ring'),
    ('100 Bookings Club',       'hundred-bookings-club','Has completed 100 bookings.',                          'hundred-bookings-club'),
    ('Reliable Host',           'reliable-host',       '25+ completed bookings and no host cancellations in the last 90 days.', 'reliable-host'),
    ('Loved by Regulars',       'loved-by-regulars',   '10 or more guests have come back to book again.',      'loved-by-regulars'),
    -- Public on purpose (is_negative stays false: negative badges are admin-only).
    -- Self-clearing: both conditions look only at recent data.
    ('Needs Improvement',       'needs-improvement',   'Recent reviews or cancellations need attention. Clears automatically as they improve.', 'needs-improvement')
  ) AS v(name, slug, description, icon)
 WHERE NOT EXISTS (SELECT 1 FROM badges b WHERE b.slug = v.slug);

-- Rules: replace any existing set for these badges (idempotent).
DELETE FROM badge_rules WHERE badge_id IN (SELECT id FROM badges WHERE slug IN
  ('custom-domain-email','one-year-host','two-year-host','featured-testimonial','five-star-host',
    'hundred-bookings-club','reliable-host','loved-by-regulars','needs-improvement'));

INSERT INTO badge_rules (badge_id, field, operator, value, group_id)
SELECT b.id, r.field, r.op, r.val::numeric, r.grp
  FROM (VALUES
    ('custom-domain-email',  'has_custom_domain_email', '=',  '1', 0),
    -- 1-year badge hands over to the 2-year one at day 730.
    ('one-year-host',        'account_age_days',        '>=', '365', 0),
    ('one-year-host',        'account_age_days',        '<',  '730', 0),
    ('two-year-host',        'account_age_days',        '>=', '730', 0),
    ('featured-testimonial', 'featured_testimonial',    '=',  '1', 0),
    -- Perfect record: 10+ five-star guest reviews and an average of exactly 5.
    -- guest_* fields come from badgeEngine (guest_to_host, visible reviews only).
    ('five-star-host',       'guest_five_star_reviews', '>=', '10', 0),
    ('five-star-host',       'guest_avg_rating',        '>=', '5', 0),
    ('hundred-bookings-club','completed_bookings',      '>=', '100', 0),
    -- host_cancellations_90d needs v3.235 (bookings.cancelled_by) + engine; missing = rule fails.
    ('reliable-host',        'completed_bookings',      '>=', '25', 0),
    ('reliable-host',        'host_cancellations_90d',  '=',  '0', 0),
    ('loved-by-regulars',    'repeat_customers',        '>=', '10', 0),
    -- Needs Improvement: group 0 OR group 1 (rule_logic = 'OR' below).
    --   0: last 10 guest reviews average below 3 (at least 5 of them)
    --   1: host cancelled 3+ bookings in the last 90 days
    ('needs-improvement',    'recent_review_count',     '>=', '5', 0),
    ('needs-improvement',    'recent_avg_rating',       '<',  '3', 0),
    ('needs-improvement',    'host_cancellations_90d',  '>=', '3', 1)
  ) AS r(slug, field, op, val, grp)
  JOIN badges b ON b.slug = r.slug;

UPDATE badges SET rule_logic = 'OR' WHERE slug = 'needs-improvement';

-- Rename to "Host of the Month" (slug kept: existing awards + links stay valid).
UPDATE badges
   SET name = 'Host of the Month',
       image_url = CASE WHEN COALESCE(image_url, '') = ''
         THEN 'https://spquowzrefozmrzoszkf.supabase.co/storage/v1/object/public/images/badges/winged-star.png'
         ELSE image_url END
 WHERE slug = 'vendor-of-the-month';
