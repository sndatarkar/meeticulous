-- v3.279_host_page_closed.sql: a host's public page can be closed.
-- true = the page, its services, products, courses and memberships are not public and take no
-- new bookings or orders; people who already bought or joined keep their access.
-- Separate from is_indexable (hidden from search, page still open).
-- Additive and safe to run twice. Without it the server treats every page as open.
-- Rollback: ALTER TABLE public.profiles DROP COLUMN page_closed;  -- reopens every closed page

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS page_closed BOOLEAN NOT NULL DEFAULT false;
