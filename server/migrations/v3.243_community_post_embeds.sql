-- v3.243 Community post embeds — the table #577 (community v2 redesign) reads and writes,
-- shipped 2026-12-10 without a migration. Until this is applied, reads skip embeds (hotfix
-- #585) and creating a 'service' / 'slot_drop' post fails and is rolled back to deleted.
-- Shape is taken from store.insertEmbeds / loadEmbedsByPost and communityController
-- (one 'service' row at position 0, or up to 6 'slot' rows at positions 0-5).
-- Idempotent. Apply on BOTH DBs.
create table if not exists community_post_embeds (
  post_id     uuid not null references community_posts(id) on delete cascade,
  kind        text not null check (kind in ('service', 'slot')),
  position    smallint not null default 0 check (position >= 0),
  service_id  uuid not null references services(id) on delete cascade,
  slot_start  timestamptz,
  created_at  timestamptz not null default now(),
  primary key (post_id, position),
  check ((kind = 'slot') = (slot_start is not null))
);
create index if not exists idx_community_post_embeds_service on community_post_embeds (service_id);

alter table community_post_embeds enable row level security; -- no policies: service role only
