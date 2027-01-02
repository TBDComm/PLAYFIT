-- Disposable database only.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
set local role service_role;
do $$
declare
  a uuid:='00000000-0000-4000-8000-000000000001';
  b uuid:='00000000-0000-4000-8000-000000000002';
  m uuid:='00000000-0000-4000-8000-000000000003';
  f jsonb:='{"category":"friend","sort":"matches"}';
  p jsonb:='{"action":"post","title":"Friday run","body":"Join us","category":"friend","games":[{"id":620,"title":"Portal 2"}],"schedule":{"days":["fri"],"slot":"eve","mic":"quiet","style":"casual","rookie":true,"closed":false}}';
  t jsonb;
begin
  assert not has_function_privilege('anon','public.community_picks()','execute');
  perform public.community_picks();
  insert into public.board_mods values(m);
  perform public.board_action(a,p);
  t:=public.board_action(b,jsonb_set(p,'{schedule,mic}','"either"'));
  assert public.board_feed(null,f)->'items'='[]'::jsonb;
  assert public.board_feed(a,f)->'items'->0->>'id'=t->>'id';
  assert public.board_feed(null,'{"category":"friend","day":"mon"}')->'items'='[]'::jsonb;
  assert jsonb_array_length(public.board_feed(null,'{"category":"friend","day":"fri","slot":"eve","style":"casual","rookie":true,"game":620}')->'items')=2;
  assert jsonb_array_length(public.board_feed(null,'{"category":"friend","mic":"voice"}')->'items')=1;
  update public.board_entries set created=now()-interval '31 days' where author=b;
  assert public.board_feed(a,f)->'items'='[]'::jsonb;
  perform public.board_action(b,p||t||'{"action":"edit"}');
  perform public.board_action(m,t||'{"action":"hide"}');
  assert public.board_feed(a,f)->'items'='[]'::jsonb;
  perform public.board_action(m,t||'{"action":"restore"}');
  assert jsonb_array_length(public.board_feed(a,f)->'items')=1;
  update public.board_entries set schedule=jsonb_set(schedule,'{closed}','true') where author=b;
  assert public.board_feed(a,f)->'items'='[]'::jsonb;
  update public.board_entries set schedule=p->'schedule',games='[{"id":550}]' where author=b;
  assert public.board_feed(a,f)->'items'='[]'::jsonb;
  update public.board_entries set games=p->'games' where author=b;
  perform public.board_action(a,t||'{"action":"block"}');
  assert public.board_feed(a,f)->'items'='[]'::jsonb;
  assert public.board_feed(b,f)->'items'='[]'::jsonb;
  perform public.board_action(b,t||'{"action":"delete"}');
  assert public.board_feed(null,t)->'items'='[]'::jsonb;
end $$;
rollback;
