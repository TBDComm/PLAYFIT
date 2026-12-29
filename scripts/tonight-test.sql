-- Run after the tonight_global_draw migration in an isolated test database.
begin;
truncate public.tonight_games;
set local role service_role;
insert into public.tonight_games
  (id,title,alias,minimum,maximum,source,minutes,free,coop,pvp,relax,channel)
select i, 'Game ' || i, case when i=301 then '별빛_100%' end,
  case when i<>302 then 2 end, case when i<>302 then 4 end,
  case when i<>302 then 'store' end, case when i=303 then 120 else 30 end,
  i>300, true, false, false, '온라인' from generate_series(1,303) as i;
do $$
declare
  result jsonb;
  distinct_ids int;
begin
  -- The only valid result is beyond three import pages.
  result := public.draw_tonight_games(4,30,'협동',true,true,'');
  assert result->>'catalog'='303' and result->>'total'='1' and result#>>'{games,0,id}'='301';
  assert public.draw_tonight_games(4,30,'협동',true,false,'')->>'total'='2';
  assert public.draw_tonight_games(0,120,'',false,true,'')->>'total'='303';
  assert public.draw_tonight_games(5,120,'',false,true,'')->>'total'='0';
  assert public.draw_tonight_games(4,120,'대결',false,false,'')->'games'='[]'::jsonb;
  assert public.draw_tonight_games(4,30,'',false,true,'_100%')->>'total'='1';
  assert public.draw_tonight_games(4,30,'',false,true,'gaME')->>'total'='301';
  select count(distinct item->>'id') into distinct_ids from jsonb_array_elements(
      public.draw_tonight_games(4,30,'',false,true,'')->'games') item;
  assert distinct_ids=8;
  perform public.refresh_tonight_games(array[301,302], '[{"id":301,"title":"Changed","minutes":60,"free":true,"coop":false,"pvp":true,"relax":true,"channel":""}]');
  assert public.draw_tonight_games(0,60,'느긋하게',true,false,'Changed')->>'total'='1';
  assert public.draw_tonight_games(0,120,'',false,false,'')->>'total'='302';
  assert not has_table_privilege('anon','public.tonight_games','select');
  assert not has_function_privilege('authenticated','public.refresh_tonight_games(bigint[],jsonb)','execute');
end;
$$;
rollback;
