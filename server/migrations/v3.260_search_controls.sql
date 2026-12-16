-- v3.260_search_controls.sql
-- Super admin search console, step 1: hide listings from search, and pin them.
-- Plan: docs/superpowers/specs/2026-12-16-search-console-design.md
--
--   search_hidden  a service, or a host and everything they sell, kept out of
--                  Explore search, suggestions and Popular picks. Their own pages
--                  still work. This is not an account ban. The other item types are
--                  allowed for when those become searchable; the API takes only
--                  'service' and 'host' until then.
--   search_pins    a service held at place 1 to 3 for one search, or for browsing
--                  (query = ''). Every pin ends. The two EXCLUDE constraints stop
--                  two pins sharing a place, or one service being pinned twice for
--                  the same search, at any moment in time.
--
-- Additive. Until it runs, search works as before and the console shows no hidden
-- items or pins. Written by the server only (service role).
-- Apply by hand to the Meeticulous DB (spquowzrefozmrzoszkf). Idempotent.
-- Undo: DROP TABLE public.search_pins, public.search_hidden;

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;  -- already present since v2.5

CREATE TABLE IF NOT EXISTS public.search_hidden (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_type        text NOT NULL CHECK (item_type IN ('service', 'host', 'course', 'product', 'membership')),
  item_id          uuid NOT NULL,
  reason           text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 300),
  created_by_email text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_type, item_id)
);

CREATE TABLE IF NOT EXISTS public.search_pins (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query            text NOT NULL DEFAULT '',   -- normalised words; '' = browsing
  service_id       uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  position         smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  starts_at        timestamptz NOT NULL DEFAULT now(),
  ends_at          timestamptz NOT NULL,
  created_by_email text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT search_pins_period CHECK (ends_at > starts_at),
  CONSTRAINT search_pins_one_per_place
    EXCLUDE USING gist (query WITH =, position WITH =, tstzrange(starts_at, ends_at) WITH &&),
  CONSTRAINT search_pins_one_per_service
    EXCLUDE USING gist (query WITH =, service_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
);
CREATE INDEX IF NOT EXISTS idx_search_pins_ends ON public.search_pins (ends_at);

ALTER TABLE public.search_hidden ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.search_pins   ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.search_hidden, public.search_pins FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.search_hidden, public.search_pins TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
