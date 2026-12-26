-- ============================================================
-- v3.291: our own team accounts no longer count as hosts
-- ------------------------------------------------------------
-- Founder decision 2026-12-26. Team accounts are the ones on the internal Supreme plan
-- (planService COMPED_SLUGS, also used by utils/nudgeRecipients.js). Until now is_internal only
-- knew test accounts, by name and email ending, so the team counted as customers.
--
--   * is_internal     = a test account OR on the Supreme plan. Read by the Host Activation page,
--                       the KYC report, the stalled-host reminders and Tithi's nudges.
--   * is_test_account = the old rule, unchanged (new last column). lib/professionIndexing.js reads
--                       it, so which /services/:profession pages Google may list does not change.
--
-- ORDER: APPLY ONLY AFTER the server release that reads is_test_account is live. The older
-- server reads is_internal for that list, so team hosts would drop out of it.
--
-- Everything else is v3.288 word for word. host_activation_funnel reads is_internal and needs no
-- change. CREATE OR REPLACE keeps the service-role-only grants. Safe to run twice.
-- Rollback: put is_internal back to the test-account rule by replacing the line
--   (hb.is_test_account OR ... = 'supreme') AS is_internal   with   hb.is_test_account AS is_internal
-- and running this file again.
-- ============================================================

CREATE OR REPLACE VIEW public.host_activation WITH (security_invoker = true) AS
WITH real_bookings AS (
  SELECT b.host_id, b.status, b.payment_status, b.customer_total, b.paid_at,
    coalesce(b.transfer_released_at, b.transfer_settled_at) AS payout_at,
    (b.payment_status = 'paid' AND coalesce(b.customer_total, 0) > 0) AS is_paid
  FROM bookings b
  WHERE NOT starts_with(coalesce(b.razorpay_payment_id, ''), 'pay_demo')
    AND right(lower(coalesce(b.guest_email, '')), 22) <> '@demo.meeticulous.test'
), hb AS (
  SELECT p.id AS host_id, p.name, p.email,
    coalesce(p.whatsapp_number, p.phone) AS phone,
    p.profession, p.plan, p.created_at AS signed_up_at,
    coalesce(p.onboarding_completed, false) AS onboarded,
    p.first_shared_at,
    EXISTS (SELECT 1 FROM services s WHERE s.host_id = p.id AND s.is_active AND coalesce(s.price, 0) > 0) AS has_priced_service,
    (SELECT count(*) FROM services s WHERE s.host_id = p.id AND s.is_active AND coalesce(s.price, 0) > 0) AS priced_services,
    EXISTS (SELECT 1 FROM real_bookings r WHERE r.host_id = p.id AND (r.is_paid OR r.status NOT IN ('pending', 'cancelled'))) AS has_booking,
    (SELECT count(*) FROM real_bookings r WHERE r.host_id = p.id AND r.is_paid) AS paid_bookings,
    (SELECT coalesce(sum(r.customer_total), 0) FROM real_bookings r WHERE r.host_id = p.id AND r.is_paid) AS gmv,
    (SELECT min(r.paid_at) FROM real_bookings r WHERE r.host_id = p.id AND r.is_paid) AS first_paid_at,
    (SELECT min(r.payout_at) FROM real_bookings r WHERE r.host_id = p.id AND r.is_paid) AS first_payout_at,
    (lower(coalesce(p.email, '')) LIKE '%@bookasloth%' OR lower(coalesce(p.email, '')) LIKE '%@timewheel%' OR lower(coalesce(p.email, '')) LIKE '%greyhawks%' OR lower(coalesce(p.email, '')) LIKE '%demo.bookasloth%' OR lower(coalesce(p.name, '')) IN ('sloth', 'bolt 958', 'bolt the sloth', 'timewheel team')) AS is_test_account,
    (SELECT count(*) FROM services s WHERE s.host_id = p.id AND s.is_active) AS live_services
  FROM profiles p
  WHERE p.is_host = true AND coalesce(p.is_banned, false) = false
)
SELECT hb.host_id, hb.name, hb.email, hb.phone, hb.profession, hb.plan, hb.signed_up_at, hb.onboarded,
  hb.first_shared_at, hb.has_priced_service, hb.priced_services, hb.has_booking, hb.paid_bookings,
  hb.gmv, hb.first_paid_at, hb.first_payout_at,
  (hb.is_test_account OR lower(coalesce(hb.plan, '')) = 'supreme') AS is_internal,
  (hb.paid_bookings >= 2) AS retained,
  greatest(0, extract(day FROM now() - hb.signed_up_at))::int AS days_since_signup,
  CASE
    WHEN hb.first_payout_at IS NOT NULL AND hb.paid_bookings >= 2 THEN '7_activated'
    WHEN hb.first_payout_at IS NOT NULL THEN '6_payout'
    WHEN hb.paid_bookings > 0 THEN '5_paid'
    WHEN hb.has_booking THEN '4_booked'
    WHEN hb.live_services > 0 AND hb.first_shared_at IS NOT NULL THEN '3b_shared'
    WHEN hb.live_services > 0 THEN '3_listed'
    WHEN hb.onboarded THEN '2_onboarded'
    ELSE '1_signed_up'
  END AS stage,
  hb.live_services,
  hb.is_test_account
FROM hb;

-- Already true since v3.186; restated so this file is safe on a fresh database.
REVOKE ALL ON public.host_activation, public.host_activation_funnel FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
