-- A small checkpoint per stream. No API tokens or user data.
create table public.steam_catalog_cursor(
  lane text primary key check(lane in ('changed','rotation')),
  after_id bigint not null default 0 check(after_id between 0 and 4294967295),
  since_time bigint not null default 0,
  scan_start bigint not null default 0,
  processed bigint not null default 0,
  written bigint not null default 0,
  updated_at timestamptz,
  completed_at timestamptz
);
alter table public.steam_catalog_cursor enable row level security;
revoke all on table public.steam_catalog_cursor from public,anon,authenticated;
grant select, update on table public.steam_catalog_cursor to service_role;
insert into public.steam_catalog_cursor (lane) values ('changed'),('rotation');
notify pgrst,'reload schema';
