-- Run on an isolated disposable Postgres fixture with auth.users(id uuid).
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
set local role service_role;
do $$
declare
  a uuid:='00000000-0000-4000-8000-000000000001';
  b uuid:='00000000-0000-4000-8000-000000000002';
  m uuid:='00000000-0000-4000-8000-000000000003';
  t uuid; c uuid; f jsonb; r jsonb;
begin
  assert not has_function_privilege('anon','public.board_feed(uuid,jsonb)','execute');
  assert not has_function_privilege('authenticated','public.board_action(uuid,jsonb)','execute');
  assert not has_table_privilege('authenticated','public.board_entries','select');
  insert into public.board_mods values(m);
  t:=(public.board_action(a,'{"action":"post","title":"What should we play?","category":"question","body":"한글 테스트","poll":true,"games":[{"id":620,"title":"Portal 2"},{"id":550,"title":"Left 4 Dead 2"}]}')->>'id')::uuid;
  f:=jsonb_build_object('id',t);
  assert (public.board_feed(null,'{"q":"테스트"}')->'items'->0->>'id')::uuid=t;
  assert public.board_feed(b,'{"q":"Portal"}')->'items'->0->>'poll' is not null;
  assert public.board_feed(null,'{"q":"%"}')->'items'='[]'::jsonb;
  assert public.board_feed(null,'{"game":550}')->'items'->0->>'title'='What should we play?';
  begin perform public.board_action(b,f||'{"action":"delete"}'::jsonb);raise exception 'unauthorized';exception when others then assert sqlerrm='forbidden';end;
  begin perform public.board_action(b,f||'{"action":"hide"}'::jsonb);raise exception 'unauthorized';exception when others then assert sqlerrm='forbidden';end;
  perform public.board_action(a,f||'{"action":"edit","body":"ok","category":"chat","title":"edited"}'::jsonb);
  perform public.board_action(null,f||'{"action":"view"}'::jsonb);
  perform public.board_action(b,f||'{"action":"like","on":true}'::jsonb);
  perform public.board_action(b,f||'{"action":"like","on":true}'::jsonb);
  assert public.board_feed(b,'{"sort":"hot"}')->'items'->0->>'likes'='1';
  perform public.board_action(b,f||'{"action":"reply","body":"nice"}'::jsonb);
  c:=(public.board_feed(b,f)->'replies'->0->>'id')::uuid;
  perform public.board_action(a,f||jsonb_build_object('action','reply','body','thanks','parent',c));
  r:=public.board_feed(a,f);
  assert r->'replies'->1->>'replying' is not null and r->'items'->0->>'views'='1';
  assert jsonb_array_length(r->'items'->0->'games')=2;
  begin perform public.board_action(b,f||'{"action":"reply","body":"spam"}'::jsonb);raise exception 'flood';exception when others then assert sqlerrm='limit';end;
  perform public.board_action(b,f||'{"action":"flag","reason":"abuse"}'::jsonb);
  assert public.board_feed(m,'{"sort":"mod"}')->'queue'->0->'flags'->>0='abuse';
  perform public.board_action(m,f||'{"action":"hide"}'::jsonb);
  assert public.board_feed(null,f)->'items'='[]'::jsonb;
  perform public.board_action(m,f||'{"action":"restore"}'::jsonb);
  perform public.board_action(b,f||'{"action":"block"}'::jsonb);
  assert public.board_feed(b,f)->'items'='[]'::jsonb;
  perform public.board_action(b,jsonb_build_object('action','unblock','id',public.board_feed(b,'{}')->'blocks'->0->>'id'));
  assert public.board_feed(b,f)->'items'->0->>'title'='edited';
  perform public.board_action(a,f||'{"action":"delete"}'::jsonb);
  assert not exists(select 1 from public.board_entries where id=t or thread=t);
end $$;
rollback;
