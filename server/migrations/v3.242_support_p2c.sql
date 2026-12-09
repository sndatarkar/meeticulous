-- v3.242 Support P2c: admin-editable holidays (audit M7) + idle-nudge idempotency.
-- Idempotent. Apply on BOTH DBs.
create table if not exists support_holidays (
  date date primary key,
  label text not null default '',
  created_at timestamptz not null default now()
);
alter table support_holidays enable row level security; -- no policies: service role only

alter table support_threads add column if not exists nudged_at timestamptz;

-- Seed: the founder verifies and edits these from the admin page.
insert into support_holidays (date, label) values
  ('2027-01-26', 'Republic Day'),
  ('2027-03-22', 'Holi'),
  ('2027-08-15', 'Independence Day'),
  ('2027-10-02', 'Gandhi Jayanti'),
  ('2027-10-29', 'Diwali')
on conflict do nothing;
