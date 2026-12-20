-- v3.269_onboarding_goal.sql
--
-- Host signup v2 (founder decision 2026-12-20): the host builds their page
-- BEFORE Google sign-in, then signs in to keep it. Three new profile fields:
--
--   onboarding_goal        what they want first; picks the suggested service,
--                          writes their plan and the dashboard headline.
--   monthly_client_target  the "Clients this month" dial (1–30); dashboard progress.
--   onboarding_draft       the answers they gave before sign-in (profession,
--                          service, length, price). Written once by the Google
--                          callback for a host whose onboarding is not complete,
--                          applied by the client, then cleared. Never read by
--                          the browser directly.
--
-- Browser roles hold no table-level SELECT on profiles (checked 2026-12-20:
-- has_table_privilege anon/authenticated = false), so these columns are only
-- reachable through the Express API with the service role.
--
-- Roll back:
--   ALTER TABLE public.profiles DROP COLUMN IF EXISTS onboarding_goal,
--     DROP COLUMN IF EXISTS monthly_client_target, DROP COLUMN IF EXISTS onboarding_draft;
--
-- Status: APPLIED 2026-12-20 on the live Meeticulous DB (founder approved). Verified:
-- 3 columns present; anon/authenticated cannot SELECT onboarding_draft.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_goal text
    CHECK (onboarding_goal IN ('first_clients', 'no_back_and_forth', 'paid_upfront', 'fuller_week')),
  ADD COLUMN IF NOT EXISTS monthly_client_target smallint
    CHECK (monthly_client_target BETWEEN 1 AND 30),
  ADD COLUMN IF NOT EXISTS onboarding_draft jsonb;
