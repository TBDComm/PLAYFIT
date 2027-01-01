-- Run only on an isolated test DB after installing the catalog migration.
begin;
do $$
begin
  if has_function_privilege('anon','public.refresh_search_catalog()','execute')
    or has_function_privilege('authenticated','public.refresh_search_catalog()','execute')
    or has_table_privilege('anon','public.search_catalog_parts','select')
    or has_table_privilege('authenticated','public.search_catalog_parts','update') then
    raise exception 'Unexpected public catalog privileges';
  end if;
end $$;
insert into public.games_cache(appid,name,tags,genres)
select n::text,'Sample '||n,
  '{"Multiplayer":100,"Sandbox":70,"Co-op":60,"Online":50,"Craft":44,"World":30,"Puzzle":20,"Sample":18}'::jsonb,
  array['Action','Free To Play'] from generate_series(1,31) n;
insert into public.tonight_games(id) select n from generate_series(1,30) n;
set local role service_role;
select public.refresh_search_catalog();
do $$
begin
  if (select jsonb_array_length(payload) from public.search_catalog_parts where part='ids') <> 30 or
     (select jsonb_array_length(payload) from public.search_catalog_parts where part='tag:Sample') <> 18 or
     (select jsonb_array_length(payload->'Action'->'games') from public.search_catalog_parts where part='genres') <> 20 then
    raise exception 'Pick limits or Steam intersection failed';
  end if;
end $$;
reset role;
delete from public.tonight_games where id=1;
insert into public.tonight_games(id) values (31);
update public.games_cache set tags=(tags-'Sample')||'{"New":18}'::jsonb;
select public.refresh_search_catalog();
do $$
declare old_ids jsonb; old_stamp timestamptz;
begin
  select payload,refreshed_at into old_ids,old_stamp from public.search_catalog_parts where part='ids';
  if old_ids ? '1' or not old_ids ? '31'
    or exists(select from public.search_catalog_parts where part='tag:Sample')
    or not exists(select from public.search_catalog_parts where part='tag:New') then
    raise exception 'Catalog updates not reflected';
  end if;
  delete from public.tonight_games where id>5;
  begin
    perform public.refresh_search_catalog();
    raise exception 'Incomplete input published';
  exception when raise_exception then
    if sqlerrm<>'Incomplete search catalog' then raise; end if;
  end;
  if not exists(select from public.search_catalog_parts where part='ids' and payload=old_ids and refreshed_at=old_stamp)
     or exists(select from public.search_catalog_parts where refreshed_at<>old_stamp) then
    raise exception 'Lost last complete snapshot';
  end if;
end $$;
rollback;
