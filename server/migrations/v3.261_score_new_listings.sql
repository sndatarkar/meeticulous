-- v3.261_score_new_listings.sql
-- Give a service its Explore score when it is created or edited.
--
-- Until now only a booking or a review rescored a service (v3.73), plus the Friday
-- full pass. A new listing therefore had no score, and ranked last, for up to a week.
-- An edited listing kept its old score just as long. A host who set their hours after
-- creating a service kept the "no open days" penalty (x 0.3) until Friday too.
--
-- Now: creating a service, or editing a field the score reads, rescores it. Changing
-- weekly hours rescores that host's active services. Like v3.73, a scoring error is
-- swallowed: it must never block a host from saving.
--
-- Apply by hand to the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent. Additive.
-- Undo: DROP TRIGGER recompute_score_on_service ON public.services;
--       DROP TRIGGER recompute_score_on_hours ON public.availability;
--       DROP FUNCTION public.trg_rescore_service(), public.trg_rescore_host_services();

BEGIN;

CREATE OR REPLACE FUNCTION public.trg_rescore_service()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    PERFORM public.compute_service_score(NEW.id);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_rescore_host_services()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  BEGIN
    PERFORM public.compute_service_score(id) FROM public.services
     WHERE host_id = NEW.host_id AND is_active;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_rescore_service()       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.trg_rescore_host_services() FROM PUBLIC, anon, authenticated;

-- Only the columns compute_service_score reads, so counters and OG-image updates
-- do not rescore. The score is written to service_scores, so this cannot loop.
DROP TRIGGER IF EXISTS recompute_score_on_service ON public.services;
CREATE TRIGGER recompute_score_on_service
  AFTER INSERT OR UPDATE OF title, description, long_description, seo_description,
    thumbnail_url, price, category, faqs, is_active, host_id
  ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.trg_rescore_service();

DROP TRIGGER IF EXISTS recompute_score_on_hours ON public.availability;
CREATE TRIGGER recompute_score_on_hours
  AFTER INSERT OR UPDATE OF weekly_schedule ON public.availability
  FOR EACH ROW EXECUTE FUNCTION public.trg_rescore_host_services();

COMMIT;
