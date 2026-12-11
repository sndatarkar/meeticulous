-- v3.247 — Karma ledger, guest conduct tag, badge rarity, leaderboard opt-out.
-- Spec: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md (agreed table = Appendix A).
--
-- karma_events is an append-only ledger written ONLY by the server (service role):
-- services/karma/karmaReconcile.js derives every rule-based row from source tables
-- (idempotent via karma_events_active_once), and admin adjust / conduct tags write
-- immediately. A row is never edited except to stamp reversed_by when a later
-- reversal row cancels it, which frees the key so the same source can earn again.
--
-- Additive + idempotent. Code degrades without it: the reconcile job and every
-- karma read treat a missing table as "no karma yet".

CREATE TABLE IF NOT EXISTS karma_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject      text NOT NULL CHECK (subject IN ('host', 'guest')),
  rule         text NOT NULL,                 -- Appendix A id: 'H1'..'H42', 'G1'..'G16'
  points       int  NOT NULL,                 -- 0 when capped
  capped       boolean NOT NULL DEFAULT false,
  ref          text NOT NULL,                 -- source key, e.g. 'booking:<uuid>', 'month:2026-11'
  reason       text,                          -- human sentence shown in history
  created_by   uuid,                          -- admin id for manual rows, NULL for derived
  reverses     uuid REFERENCES karma_events(id),
  reversed_by  uuid REFERENCES karma_events(id),
  occurred_at  timestamptz NOT NULL,          -- when the source happened (drives season windows)
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- One live award per (person, side, rule, source). Reversed rows and reversal rows
-- drop out, so a source that is undone and later re-earned can award again.
CREATE UNIQUE INDEX IF NOT EXISTS karma_events_active_once
  ON karma_events (profile_id, subject, rule, ref)
  WHERE reverses IS NULL AND reversed_by IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS karma_events_reverses_once
  ON karma_events (reverses) WHERE reverses IS NOT NULL;
CREATE INDEX IF NOT EXISTS karma_events_profile_time
  ON karma_events (profile_id, subject, occurred_at DESC);

-- Service role only. No policies = no anon/authenticated access even via RLS;
-- the REVOKE also strips Supabase's default table grants.
ALTER TABLE karma_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON karma_events FROM anon, authenticated;

-- Totals per person. Lifetime / last 90 days / calendar month to date (IST).
CREATE OR REPLACE VIEW karma_totals WITH (security_invoker = true) AS
SELECT
  profile_id,
  subject,
  COALESCE(SUM(points), 0)::int AS lifetime,
  COALESCE(SUM(points) FILTER (WHERE occurred_at >= now() - interval '90 days'), 0)::int AS season_90d,
  COALESCE(SUM(points) FILTER (
    WHERE occurred_at >= date_trunc('month', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'
  ), 0)::int AS month
FROM karma_events
GROUP BY profile_id, subject;
REVOKE ALL ON karma_totals FROM anon, authenticated;

-- Guest conduct, judged by an admin on a support thread (rules G11-G13).
-- A thread on its own never costs karma; only this tag does.
ALTER TABLE support_threads ADD COLUMN IF NOT EXISTS conduct text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'support_threads_conduct_check') THEN
    ALTER TABLE support_threads ADD CONSTRAINT support_threads_conduct_check
      CHECK (conduct IS NULL OR conduct IN ('abusive', 'frivolous', 'fraud'));
  END IF;
END $$;

-- Badge rarity drives the badge karma bonus (H29-H33).
ALTER TABLE badges ADD COLUMN IF NOT EXISTS rarity text NOT NULL DEFAULT 'common';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'badges_rarity_check') THEN
    ALTER TABLE badges ADD CONSTRAINT badges_rarity_check
      CHECK (rarity IN ('common', 'uncommon', 'rare', 'very_rare', 'legendary'));
  END IF;
END $$;
-- Starting rarities for the shipped badges (admin can change them in /admin/badges).
UPDATE badges SET rarity = 'uncommon'  WHERE slug IN ('google-verified', 'linkedin-verified', 'custom-domain-email', 'one-year-host', 'reliable-host') AND rarity = 'common';
UPDATE badges SET rarity = 'rare'      WHERE slug IN ('five-star-host', 'featured-testimonial', 'loved-by-regulars', 'two-year-host') AND rarity = 'common';
UPDATE badges SET rarity = 'very_rare' WHERE slug IN ('hundred-bookings-club', 'founding-member') AND rarity = 'common';
UPDATE badges SET rarity = 'legendary' WHERE slug IN ('vendor-of-the-month') AND rarity = 'common';

-- Hosts may hide themselves from public leaderboards (privacy). Default: listed.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS leaderboard_opt_out boolean NOT NULL DEFAULT false;

-- Flags ship OFF. isFeatureEnabled() is fail-open for unknown keys, so the rows
-- MUST exist disabled before the code that reads them is deployed.
INSERT INTO feature_flags (key, label, description, category, scope, enabled) VALUES
  ('karma', 'Karma', 'Host + guest karma: host Grow > Karma tab, karma on profiles, admin guest standing, karma notifications. The ledger fills in the background either way. Ships OFF.', 'Operations', 'vendor', false),
  ('leaderboard', 'Public leaderboards', 'Public /leaderboard pages (all, by profession, by profession + city). Ships OFF; needs karma.', 'Operations', 'both', false)
ON CONFLICT (key) DO NOTHING;
