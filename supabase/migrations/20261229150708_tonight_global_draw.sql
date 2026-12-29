-- One row per released Steam multiplayer game visible in KR. The import
-- batch size never enters the draw. Only the server can access this data.
create table public.tonight_games (
  id bigint primary key check (id between 1 and 4294967295),
  title text not null check (length(title) between 1 and 500),
  alias text,
  minimum smallint,
  maximum smallint,
  source text check (source in ('guide', 'store', 'local')),
  minutes smallint not null check (minutes in (30,60,120)),
  free boolean not null,
  coop boolean not null,
  pvp boolean not null,
  relax boolean not null,
  channel text not null check (channel in ('', '온라인', '로컬')),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(minimum, maximum, source) = 0 or
         (num_nonnulls(minimum, maximum, source) = 3 and minimum >= 2 and maximum >= minimum))
);
alter table public.tonight_games enable row level security;
revoke all on public.tonight_games from public, anon, authenticated;
grant select, insert, update, delete on public.tonight_games to service_role;
create policy tonight_server on public.tonight_games for all to service_role using (true) with check (true);

-- Refresh only the IDs from a complete Steam response. All other rows stay
-- eligible throughout an incremental scan, including after an interrupted run.
create function public.refresh_tonight_games(p_seen bigint[], p_games jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if cardinality(p_seen) not between 1 and 100 or jsonb_typeof(p_games) <> 'array'
     or exists (select 1 from jsonb_array_elements(p_games) g where
                ((g->>'id')::bigint = any(p_seen)) is not true) then
    raise exception 'invalid Steam page';
  end if;
  delete from public.tonight_games t where t.id = any(p_seen)
    and not exists (select 1 from jsonb_array_elements(p_games) g where (g->>'id')::bigint = t.id);
  insert into public.tonight_games
    (id,title,alias,minimum,maximum,source,minutes,free,coop,pvp,relax,channel)
  select id,title,alias,minimum,maximum,source,minutes,free,coop,pvp,relax,channel
    from jsonb_populate_recordset(null::public.tonight_games,p_games)
  on conflict (id) do update set title=excluded.title, alias=excluded.alias,
    minimum=excluded.minimum, maximum=excluded.maximum, source=excluded.source,
    minutes=excluded.minutes, free=excluded.free, coop=excluded.coop, pvp=excluded.pvp,
    relax=excluded.relax, channel=excluded.channel, updated_at=now();
end;
$$;

create function public.draw_tonight_games(
  p_players integer, p_minutes integer, p_mood text, p_free boolean, p_strict boolean, p_query text
) returns jsonb language sql volatile security invoker set search_path = '' as $$
  -- Sort narrow IDs only, then read the eight corresponding records.
  with sample as materialized (
    select id, count(*) over () as matches, random() as draw
    from public.tonight_games
    where (p_players = 0 or p_players between minimum and maximum
           or (not p_strict and minimum is null))
      and minutes <= p_minutes
      and (not p_free or free)
      and case p_mood when '' then true when '협동' then coop when '대결' then pvp
                      when '느긋하게' then relax else false end
      and (p_query = '' or strpos(lower(title),lower(p_query)) > 0
           or strpos(lower(alias),lower(p_query)) > 0 or id::text = p_query)
    order by draw
    limit 8
  )
  select jsonb_build_object(
    'catalog', (select count(*) from public.tonight_games),
    'total', coalesce(max(s.matches),0),
    'games', coalesce(jsonb_agg(to_jsonb(g) - 'updated_at' order by s.draw),'[]'::jsonb)
  )
  from sample s join public.tonight_games g on g.id = s.id;
$$;

revoke all on function public.draw_tonight_games(integer,integer,text,boolean,boolean,text),
  public.refresh_tonight_games(bigint[],jsonb) from public, anon, authenticated;
grant execute on function public.draw_tonight_games(integer,integer,text,boolean,boolean,text),
  public.refresh_tonight_games(bigint[],jsonb) to service_role;
