-- v3.258 — remove the old "BAS" name from badge data.
-- v3.180 renamed the badge names and descriptions; the admin category and three
-- slugs (visible in /dashboard/grow/badges/:slug and the public badge URL) still say BAS.
-- No code looks these slugs up by name. Idempotent.
--
-- Rollback:
--   UPDATE badge_categories SET name = 'BAS Team' WHERE name = 'Meeticulous Team';
--   UPDATE badges SET slug = 'top-pick-by-bas-team' WHERE slug = 'top-pick-by-meeticulous-team';
--   UPDATE badges SET slug = 'verified-sessions-by-bas-team' WHERE slug = 'verified-sessions-by-meeticulous-team';
--   UPDATE badges SET slug = 'bas-certified' WHERE slug = 'meeticulous-certified';

UPDATE badge_categories SET name = 'Meeticulous Team' WHERE name = 'BAS Team';
UPDATE badges SET slug = 'top-pick-by-meeticulous-team' WHERE slug = 'top-pick-by-bas-team';
UPDATE badges SET slug = 'verified-sessions-by-meeticulous-team' WHERE slug = 'verified-sessions-by-bas-team';
UPDATE badges SET slug = 'meeticulous-certified' WHERE slug = 'bas-certified';
