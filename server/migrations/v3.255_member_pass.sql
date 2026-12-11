-- ============================================================
-- v3.255 — Member Pass (founder decisions 2026-12-11)
-- ------------------------------------------------------------
--  * Program: pass_family — ONE pass family per host (groovy | mascot | stamp).
--  * Tier:    pass_colourway (a colourway in that family), badge (host label,
--             ≤ 24 chars), max_members (optional seat cap; soft — checked at
--             join/subscribe, a member who has already paid is never refused).
--  * Member No.: per host, assigned at first join, kept forever with that host
--             (tier changes and rejoins keep it) → community_membership_numbers.
--  * Seat:    subscriptions.seat_no / seat_tier_id — join order inside a capped
--             tier, never reused; re-seated when the member moves tier.
--  * subscriptions.cancel_at_period_end — paid cancel keeps access to period end;
--             the pass shows "Cancels on …".
-- Colour names live in server/lib/passStyles.js (values in design-system/tokens/pass.css).
-- Code ships first: writes retry without these columns and the numbering calls
-- are best-effort until this is applied.
-- APPLY TO the Meeticulous DB (spquowzrefozmrzoszkf) and every other DB. Idempotent.
-- Rollback: DROP FUNCTION assign_membership_seat(uuid), assign_membership_no(uuid,uuid);
--           DROP TABLE community_membership_numbers; ALTER TABLE ... DROP COLUMN each below.
-- ============================================================

ALTER TABLE community_membership_programs
  ADD COLUMN IF NOT EXISTS pass_family text
    CHECK (pass_family IS NULL OR pass_family IN ('groovy','mascot','stamp'));

ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS pass_colourway text
    CHECK (pass_colourway IS NULL OR pass_colourway IN (
      'bubblegum','volt','heat','ultraviolet','ankur','pal','rupy','tara','emerald','mustard','cobalt','vip'));
ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS badge text CHECK (badge IS NULL OR char_length(badge) <= 24);
ALTER TABLE community_membership_tiers
  ADD COLUMN IF NOT EXISTS max_members int CHECK (max_members IS NULL OR max_members > 0);

ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS seat_no int;
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS seat_tier_id uuid REFERENCES community_membership_tiers(id) ON DELETE SET NULL;
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean NOT NULL DEFAULT false;

-- One number per (host, member), unique per host. RLS on, no policy (service role only).
CREATE TABLE IF NOT EXISTS community_membership_numbers (
  host_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  member_id  uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  member_no  int  NOT NULL CHECK (member_no > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (host_id, member_id),
  UNIQUE (host_id, member_no)
);
ALTER TABLE community_membership_numbers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON community_membership_numbers FROM anon, authenticated;

-- Member No.: return the existing number, or take the host's next one. A per-host
-- advisory lock serialises the max+1 so two joins can never get the same number.
CREATE OR REPLACE FUNCTION public.assign_membership_no(p_host uuid, p_member uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE n int;
BEGIN
  SELECT member_no INTO n FROM community_membership_numbers WHERE host_id = p_host AND member_id = p_member;
  IF n IS NOT NULL THEN RETURN n; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('membership_no:' || p_host::text));
  SELECT member_no INTO n FROM community_membership_numbers WHERE host_id = p_host AND member_id = p_member;
  IF n IS NOT NULL THEN RETURN n; END IF;
  SELECT COALESCE(MAX(member_no), 0) + 1 INTO n FROM community_membership_numbers WHERE host_id = p_host;
  INSERT INTO community_membership_numbers (host_id, member_id, member_no) VALUES (p_host, p_member, n);
  RETURN n;
END $$;

-- Seat: on a capped tier, the next seat in join order (never reused); kept while the
-- member stays on that tier, re-taken when they move; cleared on an uncapped tier.
CREATE OR REPLACE FUNCTION public.assign_membership_seat(p_sub uuid)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE s record; cap int; n int;
BEGIN
  SELECT id, tier_id, seat_no, seat_tier_id INTO s FROM community_membership_subscriptions WHERE id = p_sub;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT max_members INTO cap FROM community_membership_tiers WHERE id = s.tier_id;
  IF cap IS NULL THEN
    UPDATE community_membership_subscriptions SET seat_no = NULL, seat_tier_id = NULL WHERE id = p_sub;
    RETURN NULL;
  END IF;
  IF s.seat_no IS NOT NULL AND s.seat_tier_id = s.tier_id THEN RETURN s.seat_no; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('membership_seat:' || s.tier_id::text));
  SELECT COALESCE(MAX(seat_no), 0) + 1 INTO n FROM community_membership_subscriptions WHERE seat_tier_id = s.tier_id;
  UPDATE community_membership_subscriptions SET seat_no = n, seat_tier_id = s.tier_id WHERE id = p_sub;
  RETURN n;
END $$;

-- Server-only (service role). Never callable through the public anon key.
REVOKE EXECUTE ON FUNCTION public.assign_membership_no(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_membership_seat(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_membership_no(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.assign_membership_seat(uuid) TO service_role;
