-- ============================================================
-- v3.288: host_activation counts real bookings and any live service
-- ------------------------------------------------------------
-- The Host Activation page, the KYC report and the stalled-host reminders all read this
-- view. Until now it:
--   * counted seeded demo bookings;
--   * counted free bookings as "paid", because a free booking is stored payment_status = 'paid';
--   * called a host "listed" only with a PRICED service, so hosts who offer free
--     bookings looked as if they had nothing live;
--   * counted unfinished and cancelled bookings as "got a booking".
--
-- Now:
--   * demo rows are left out, by the same rule as server/lib/demoPayment.js (keep in step);
--   * has_booking   = a real booking that was not cancelled or left unfinished, or a paid one;
--   * paid_bookings, gmv, first_paid_at, first_payout_at = real bookings above 0 rupees;
--   * stages 3_listed and 3b_shared = any live service, free or priced (live_services, new).
-- Unchanged: is_internal, the stage names, and has_priced_service / priced_services
-- (still "above 0 rupees").
--
-- SIDE EFFECT: services/activationNudges.js is ON in production and picks who to email by
-- stage. Hosts who move to 3_listed or 3b_shared become due for those reminders on the next
-- run. Read the pull request before applying.
--
-- CREATE OR REPLACE keeps the columns in order (the new one is last), so the service-role-only
-- grants of v3.186 stay. security_invoker is restated because a replace without it drops it.
-- Safe to run twice. Apply before or after the deploy: the server falls back to priced_services.
-- Rollback: run the two views in v3.162 again (DROP both first: this adds a column), then
-- v3.186 lines 46-49 to close them to the browser again.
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
    (lower(coalesce(p.email, '')) LIKE '%@bookasloth%' OR lower(coalesce(p.email, '')) LIKE '%@timewheel%' OR lower(coalesce(p.email, '')) LIKE '%greyhawks%' OR lower(coalesce(p.email, '')) LIKE '%demo.bookasloth%' OR lower(coalesce(p.name, '')) IN ('sloth', 'bolt 958', 'bolt the sloth', 'timewheel team')) AS is_internal,
    (SELECT count(*) FROM services s WHERE s.host_id = p.id AND s.is_active) AS live_services
  FROM profiles p
  WHERE p.is_host = true AND coalesce(p.is_banned, false) = false
)
SELECT hb.host_id, hb.name, hb.email, hb.phone, hb.profession, hb.plan, hb.signed_up_at, hb.onboarded,
  hb.first_shared_at, hb.has_priced_service, hb.priced_services, hb.has_booking, hb.paid_bookings,
  hb.gmv, hb.first_paid_at, hb.first_payout_at, hb.is_internal,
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
  hb.live_services
FROM hb;

CREATE OR REPLACE VIEW public.host_activation_funnel WITH (security_invoker = true) AS
SELECT f.real_only,
  count(h.host_id) AS total,
  count(h.host_id) FILTER (WHERE h.onboarded) AS onboarded,
  count(h.host_id) FILTER (WHERE h.live_services > 0) AS listed,
  count(h.host_id) FILTER (WHERE h.live_services > 0 AND h.first_shared_at IS NOT NULL) AS shared,
  count(h.host_id) FILTER (WHERE h.has_booking) AS booked,
  count(h.host_id) FILTER (WHERE h.paid_bookings > 0) AS paid,
  count(h.host_id) FILTER (WHERE h.first_payout_at IS NOT NULL) AS payout,
  count(h.host_id) FILTER (WHERE h.retained) AS activated,
  coalesce(sum(h.gmv), 0) AS total_gmv
FROM (VALUES (false), (true)) AS f(real_only)
LEFT JOIN host_activation h ON (NOT f.real_only OR NOT h.is_internal)
GROUP BY f.real_only;

-- Already true since v3.186; restated so this file is safe on a fresh database.
REVOKE ALL ON public.host_activation, public.host_activation_funnel FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
