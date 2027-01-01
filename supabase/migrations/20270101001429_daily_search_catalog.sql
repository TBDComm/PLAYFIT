-- Keep each read small: sitemap IDs, genre cards and per-tag candidates are separate.
-- POST /api/catalog/import publishes all of them in a single transaction.
create table public.search_catalog_parts (
  part text primary key,
  payload jsonb not null,
  refreshed_at timestamptz not null
);
alter table public.search_catalog_parts enable row level security;
revoke all on public.search_catalog_parts from public, anon, authenticated;
grant select, insert, update, delete on public.search_catalog_parts to service_role;
create policy search_catalog_server on public.search_catalog_parts
  for all to service_role using (true) with check (true);

create function public.refresh_search_catalog()
returns jsonb language plpgsql security invoker set search_path = '' set work_mem='32MB' as $$
declare
  stamp timestamptz;
  previous integer;
  games integer;
  leaders integer;
  genres integer;
begin
  if not pg_try_advisory_xact_lock(1748391001, 1) then
    raise exception 'Search catalog already refreshing';
  end if;
  stamp := clock_timestamp();
  select jsonb_array_length(payload) into previous
    from public.search_catalog_parts where part='ids';

  -- Both Steam tables are read from the same snapshot. Match the original
  -- weighted tag rules, including the 12 strongest tags and numeric ID ties.
  with source as materialized (
    select g.appid, g.name, g.genres, g.tags
    from public.tonight_games t join public.games_cache g on g.appid=t.id::text
    where g.tags is not null and btrim(g.name)<>''
  ), tags as (
    select s.appid, x.key, x.value::float8 as weight, x.ord,
      lower(x.key) in ('multiplayer','multi-player','co-op','online co-op','local co-op',
        'split screen co-op','local multiplayer','online pvp','massively multiplayer','mmorpg') as multiplayer
    from source s cross join lateral jsonb_each_text(case when jsonb_typeof(s.tags)='object' then s.tags end) with ordinality as x(key,value,ord)
    where x.value::float8 > 0
  ), ranked as (
    select *, row_number() over (partition by appid order by weight desc, ord) pos from tags
  ), scores as (
    select appid, sum(weight) as votes, max(weight) as peak,
      max(weight) filter(where multiplayer) as multi,
      jsonb_object_agg(key,weight) filter(where pos<=12) as profile,
      array_agg(lower(key)) as labels
    from ranked group by appid
    having count(*)>=8 and sum(weight)>=300
      and max(weight) filter(where multiplayer)>=greatest(10,max(weight)*0.12)
  ), eligible as materialized (
    select s.appid, a.profile, a.peak, ln(1+a.votes) as support,
      ln(1+a.votes)*sqrt(a.multi/a.peak) as relevance,
      coalesce((select array_agg(distinct case when lower(v)='free to play' then 'Free to Play' else v end)
        from unnest(s.genres) v where v=any(array['Action','Adventure','Casual','Indie',
        'Massively Multiplayer','Racing','RPG','Simulation','Sports','Strategy',
        'Free To Play','Free to Play','Early Access'])),array[]::text[]) as genres,
      jsonb_build_object('appid',s.appid,'name',s.name,'tags',a.profile,'genres',s.genres) as game
    from source s join scores a using(appid)
    where not ((a.labels || array(select lower(v) from unnest(s.genres) v)) &&
      array['sexual content','hentai','nsfw','adult only','software','utilities','video production',
        'audio production','animation & modeling','design & illustration','game development',
        'photo editing','web publishing','software training','movie','accounting'])
  ), per_genre as (
    select e.appid, g, row_number() over (partition by g order by relevance desc, appid::bigint) pos
    from eligible e cross join lateral unnest(e.genres) g
  ), grouped as (
    select r.g, jsonb_build_object('count', count(*),
      'games', jsonb_agg(e.game order by r.pos) filter(where r.pos<=20)) as info
    from per_genre r join eligible e using(appid) group by r.g
  ), per_tag as (
    select e.appid, x.key, row_number() over (partition by x.key
      order by (x.value::float8/e.peak)*e.support desc, e.appid::bigint) pos
    from eligible e cross join lateral jsonb_each_text(e.profile) x
  ), parts as (
    select 'ids' as part, jsonb_agg(appid order by relevance desc,appid::bigint) as payload from eligible
    union all select 'genres',jsonb_object_agg(g,info) from grouped
    union all select 'tag:'||t.key, jsonb_agg(e.game order by t.pos)
      from per_tag t join eligible e using(appid) where t.pos<=18 group by t.key
  )
  insert into public.search_catalog_parts(part,payload,refreshed_at)
    select part,payload,stamp from parts
    on conflict(part) do update set payload=excluded.payload,refreshed_at=excluded.refreshed_at;

  delete from public.search_catalog_parts where refreshed_at<>stamp;
  select jsonb_array_length(payload) into games from public.search_catalog_parts where part='ids';
  select count(*) into genres from public.search_catalog_parts p,
    lateral jsonb_object_keys(case when p.part='genres' then p.payload else '{}'::jsonb end) g;
  select count(*) into leaders from public.search_catalog_parts where part like 'tag:%';
  -- Reject broken feeds. An exception rolls back all parts, including obsolete-tag removal.
  if coalesce(games,0)=0 or games < previous*0.7 or genres=0 or leaders=0 then
    raise exception 'Incomplete search catalog';
  end if;
  return jsonb_build_object('games',games,'genres',genres,'tags',leaders,'refreshedAt',stamp);
end
$$;
revoke execute on function public.refresh_search_catalog() from public, anon, authenticated;
grant execute on function public.refresh_search_catalog() to service_role;
