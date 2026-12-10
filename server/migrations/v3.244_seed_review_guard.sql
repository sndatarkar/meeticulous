-- v3.244 Seed-review guard (search readiness P0, 2026-12-10).
-- Seed guest accounts (@demo.meeticulous.test) left 15 guest_to_host reviews that fed
-- host/service star ratings and schema.org aggregateRating. Google and Bing treat
-- ratings that are not real reviews as misleading structured data. Those rows were
-- set to status 'hidden' by hand on 2026-12-10; this trigger keeps any future one
-- (re-seed, API, script) hidden on insert. Every public read already skips 'hidden'.
-- Idempotent. Apply on BOTH DBs.
-- Rollback: DROP TRIGGER IF EXISTS trg_hide_seed_reviews ON reviews; DROP FUNCTION IF EXISTS hide_seed_reviews();
create or replace function hide_seed_reviews() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.reviewer_id is not null and exists (
    select 1 from profiles p where p.id = new.reviewer_id and p.email ilike '%@demo.meeticulous.test'
  ) then
    new.status := 'hidden';
    new.admin_note := coalesce(new.admin_note, 'seed reviewer: auto-hidden (v3.244)');
  end if;
  return new;
end $$;

revoke all on function hide_seed_reviews() from public, anon, authenticated;

drop trigger if exists trg_hide_seed_reviews on reviews;
create trigger trg_hide_seed_reviews before insert on reviews
  for each row execute function hide_seed_reviews();
