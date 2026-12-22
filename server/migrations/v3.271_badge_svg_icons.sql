-- v3.271 — switch host badge icons to universal 400x400 square SVGs (/brand/badges/*.svg).
--
-- Replaces the low-res (~310–390px), non-square raster PNGs in Supabase Storage
-- (which had trapped black/checkerboard backgrounds and stretched in 500x500 Story Share)
-- with clean, 100% transparent, 400x400 geometric SVGs served from client/public/brand/badges/.
--
-- Updates both:
--   1) Any badge row whose current image_url already references one of the 15 icon names
--      (covers manual/team badges configured via Admin -> Badges, including *-v2.png variants).
--   2) Known badge slugs directly, in case image_url was blank or pointed elsewhere.
--
-- Idempotent; safe to run on staging and production before or after client deploy once
-- /brand/badges/*.svg is live on the frontend origin.
--
-- Rollback (revert to Supabase Storage PNGs):
--   UPDATE badges b
--      SET image_url = 'https://spquowzrefozmrzoszkf.supabase.co/storage/v1/object/public/images/badges/' || m.png || '.png',
--          updated_at = now()
--     FROM (VALUES
--       ('email-verified', 'email-verified'),
--       ('first-year-medal', 'first-year-medal'),
--       ('five-stars-ring', 'five-stars-ring'),
--       ('google-verified', 'google-verified-v2'),
--       ('heart-chat', 'heart-chat'),
--       ('hundred-bookings-club', 'hundred-bookings-club'),
--       ('linkedin-verified', 'linkedin-verified-v2'),
--       ('loved-by-regulars', 'loved-by-regulars'),
--       ('needs-improvement', 'needs-improvement'),
--       ('reliable-host', 'reliable-host'),
--       ('second-anniversary-cake', 'second-anniversary-cake'),
--       ('star-rosette', 'star-rosette'),
--       ('team-member', 'team-member'),
--       ('verified-seal', 'verified-seal'),
--       ('winged-star', 'winged-star')
--     ) AS m(svg, png)
--    WHERE b.image_url = '/brand/badges/' || m.svg || '.svg';

-- 1) Upgrade any badge currently pointing at one of the 15 raster PNGs (including -v2 variants).
UPDATE badges b
   SET image_url  = '/brand/badges/' || m.icon || '.svg',
       updated_at = now()
  FROM (VALUES
    ('email-verified'),
    ('first-year-medal'),
    ('five-stars-ring'),
    ('google-verified'),
    ('heart-chat'),
    ('hundred-bookings-club'),
    ('linkedin-verified'),
    ('loved-by-regulars'),
    ('needs-improvement'),
    ('reliable-host'),
    ('second-anniversary-cake'),
    ('star-rosette'),
    ('team-member'),
    ('verified-seal'),
    ('winged-star')
  ) AS m(icon)
 WHERE b.image_url LIKE '%/' || m.icon || '.png%'
    OR b.image_url LIKE '%/' || m.icon || '-v2.png%';

-- 2) Ensure canonical slugs point to their universal square SVG.
UPDATE badges b
   SET image_url  = '/brand/badges/' || s.icon || '.svg',
       updated_at = now()
  FROM (VALUES
    ('custom-domain-email',          'email-verified'),
    ('one-year-host',                'first-year-medal'),
    ('two-year-host',                'second-anniversary-cake'),
    ('featured-testimonial',         'heart-chat'),
    ('five-star-host',               'five-stars-ring'),
    ('hundred-bookings-club',        'hundred-bookings-club'),
    ('reliable-host',                'reliable-host'),
    ('loved-by-regulars',            'loved-by-regulars'),
    ('needs-improvement',            'needs-improvement'),
    ('google-verified',              'google-verified'),
    ('linkedin-verified',            'linkedin-verified'),
    ('vendor-of-the-month',          'winged-star'),
    ('team-member-of-meeticulous',   'team-member'),
    ('team-member-of-book-a-sloth',  'team-member'),
    ('top-pick-by-meeticulous-team', 'star-rosette'),
    ('founding-member',              'verified-seal')
  ) AS s(slug, icon)
 WHERE b.slug = s.slug
   AND b.image_url IS DISTINCT FROM ('/brand/badges/' || s.icon || '.svg');
