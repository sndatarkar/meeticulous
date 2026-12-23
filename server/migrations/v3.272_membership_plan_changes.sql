-- v3.272 — membership plan changes, safe tier removal, private images for gated posts.
-- Additive and re-runnable. Apply BEFORE the server that uses it ships: until then a plan
-- change stops before any payment opens, and gated posts with photos are refused.

-- 1. The change waiting on a subscription: a new Razorpay subscription the member is
--    approving (pending_approved_at NULL) or has approved for the next period.
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS pending_subscription_id text;
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS pending_tier_id uuid;
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS pending_cadence text
    CHECK (pending_cadence IS NULL OR pending_cadence IN ('monthly','annual'));
ALTER TABLE community_membership_subscriptions
  ADD COLUMN IF NOT EXISTS pending_approved_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_membership_sub_pending
  ON community_membership_subscriptions (pending_subscription_id)
  WHERE pending_subscription_id IS NOT NULL;

-- pending_tier_id has no foreign key on purpose: a third key from subscriptions to tiers
-- adds nothing here and every PostgREST embed between them would have to be re-checked
-- (v3.255 broke them once). The server validates the tier before it writes.

-- 2. Removing a tier must never erase the subscriptions on it: Razorpay would keep
--    charging people we no longer know. NO ACTION (checked at the end of the statement),
--    not RESTRICT, so deleting a whole host account still cascades cleanly.
ALTER TABLE community_membership_subscriptions
  DROP CONSTRAINT IF EXISTS community_membership_subscriptions_tier_id_fkey;
ALTER TABLE community_membership_subscriptions
  ADD CONSTRAINT community_membership_subscriptions_tier_id_fkey
  FOREIGN KEY (tier_id) REFERENCES community_membership_tiers(id) ON DELETE NO ACTION;

-- 3. 'archived': closed to new members, unchanged for the people on it.
ALTER TABLE community_membership_tiers
  DROP CONSTRAINT IF EXISTS community_membership_tiers_status_check;
ALTER TABLE community_membership_tiers
  ADD CONSTRAINT community_membership_tiers_status_check
  CHECK (status IN ('draft','live','archived'));

-- 4. Photos on members-only posts. Private: read only through short signed links the
--    server mints after the entitlement check.
INSERT INTO storage.buckets (id, name, public)
VALUES ('community-private', 'community-private', false)
ON CONFLICT (id) DO UPDATE SET public = false;

NOTIFY pgrst, 'reload schema';
