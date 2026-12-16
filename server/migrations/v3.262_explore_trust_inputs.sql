-- v3.262_explore_trust_inputs.sql
-- The facts behind the trust part of the new Explore ranking (lib/exploreTrust.js).
--
-- One row per service, product and course that has any history. Points are worked out
-- in the API, so changing a weight never needs a migration. Read when an Explore list
-- is rebuilt (at most every 120 seconds), never per search.
--
--   reviews, rating_avg   visible reviews written by guests (same rule as v3.259)
--   paid_buyers           different people who completed at least one paid order
--   free_buyers           different people whose completed orders were all free
--   completed             completed orders
--   host_cancelled        cancelled BY THE HOST. A guest or timeout cancellation, or one
--                         with nobody recorded, is not held against them.
--   open_days             weekdays with hours set (services only)
--   outside_sites         other websites that sent the host a visitor in 90 days
--
-- Returns counts only: no names, contacts or amounts. Service role only.
-- Apply by hand to the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent. Additive:
-- without it every listing gets neutral trust.
-- Undo: DROP FUNCTION public.explore_trust_inputs();

BEGIN;

CREATE OR REPLACE FUNCTION public.explore_trust_inputs()
RETURNS TABLE (
  item_type text, item_id uuid, reviews int, rating_avg numeric, paid_buyers int,
  free_buyers int, completed int, host_cancelled int, open_days int, outside_sites int
)
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  WITH items AS (
    SELECT 'service' AS kind, id, host_id FROM services WHERE is_active
    UNION ALL SELECT 'product', id, host_id FROM products WHERE is_active
    UNION ALL SELECT 'course', id, host_id FROM courses WHERE is_active
  ),
  -- The same person without an account is recognised by email, then phone.
  orders AS (
    SELECT 'service' AS kind, service_id AS id, coalesce(customer_total, service_price, 0) > 0 AS paid,
           coalesce(guest_id::text, lower(nullif(guest_email, '')), guest_phone, id::text) AS buyer
      FROM bookings WHERE status = 'completed'
    UNION ALL
    SELECT 'product', product_id, coalesce(amount_paid, 0) > 0,
           coalesce(buyer_id::text, lower(nullif(buyer_email, '')), buyer_phone, id::text)
      FROM product_purchases WHERE payment_status = 'paid'
    UNION ALL
    SELECT 'course', course_id, coalesce(amount_paid, 0) > 0,
           coalesce(buyer_id::text, lower(nullif(buyer_email, '')), buyer_phone, id::text)
      FROM course_purchases WHERE payment_status = 'paid'
  ),
  buyers AS (
    SELECT kind, id, buyer, bool_or(paid) AS paid, count(*) AS n FROM orders GROUP BY 1, 2, 3
  ),
  sales AS (
    SELECT kind, id, count(*) FILTER (WHERE paid) AS paid, count(*) FILTER (WHERE NOT paid) AS free, sum(n) AS completed
      FROM buyers GROUP BY 1, 2
  ),
  cancels AS (
    SELECT service_id AS id, count(*) AS n FROM bookings
     WHERE status = 'cancelled' AND cancelled_by = 'host' GROUP BY 1
  ),
  rated AS (
    SELECT CASE WHEN product_id IS NOT NULL THEN 'product' ELSE 'service' END AS kind,
           coalesce(product_id, service_id) AS id, count(*) AS n, avg(rating) AS average
      FROM reviews WHERE status = 'visible' AND direction = 'guest_to_host' GROUP BY 1, 2
  ),
  hours AS (
    SELECT a.host_id, max((SELECT count(*) FROM jsonb_each(a.weekly_schedule) d
                            WHERE jsonb_typeof(d.value) = 'array' AND jsonb_array_length(d.value) > 0)) AS days
      FROM availability a WHERE jsonb_typeof(a.weekly_schedule) = 'object' GROUP BY 1
  ),
  sites AS (
    SELECT host_id, count(DISTINCT regexp_replace(lower(referrer_host), '^(www|m|l|lm)\.', '')) AS n
      FROM analytics_events
     WHERE occurred_at > now() - interval '90 days' AND referrer_host <> ''
       AND referrer_host !~* '(^|\.)meeticulous\.(com|in)$|localhost|^[0-9.:]+$'
     GROUP BY 1
  )
  SELECT i.kind, i.id, coalesce(r.n, 0)::int, round(r.average, 2), coalesce(s.paid, 0)::int,
         coalesce(s.free, 0)::int, coalesce(s.completed, 0)::int,
         CASE WHEN i.kind = 'service' THEN coalesce(c.n, 0) ELSE 0 END::int,
         CASE WHEN i.kind = 'service' THEN coalesce(h.days, 0) END::int,
         coalesce(v.n, 0)::int
    FROM items i
    LEFT JOIN sales s ON s.kind = i.kind AND s.id = i.id
    LEFT JOIN rated r ON r.kind = i.kind AND r.id = i.id
    LEFT JOIN cancels c ON c.id = i.id
    LEFT JOIN hours h ON h.host_id = i.host_id
    LEFT JOIN sites v ON v.host_id = i.host_id
$$;

REVOKE ALL ON FUNCTION public.explore_trust_inputs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.explore_trust_inputs() TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
