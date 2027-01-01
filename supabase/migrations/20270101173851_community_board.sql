set local lock_timeout = '3s';
create extension if not exists pg_trgm with schema extensions;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('board-images','board-images',false,1048576,array['image/webp']);

-- All access goes through the Edge handler, which verifies the bearer token.
-- No identities, reports or block lists are exposed through the client Data API.
create table public.board_mods (
  user_id uuid primary key references auth.users on delete cascade
);
create table public.board_entries (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users on delete cascade,
  thread uuid references public.board_entries on delete cascade,
  parent uuid references public.board_entries on delete set null,
  category text check(category in ('chat','question','pick','tip','fun')),
  title text check(length(title) between 1 and 100),
  body text not null check(length(body) between 1 and 5000),
  games jsonb not null default '[]' check(jsonb_typeof(games)='array' and jsonb_array_length(games)<=5),
  image uuid, poll uuid,
  hidden boolean not null default false,
  views integer not null default 0, likes integer not null default 0,
  created timestamptz not null default clock_timestamp(), edited timestamptz,
  check((thread is null and parent is null and title is not null and category is not null)
    or (thread is not null and title is null and category is null and length(body)<=800
       and jsonb_array_length(games)<=1 and image is null and poll is null))
);
create index board_recent on public.board_entries(created desc,id) where thread is null and not hidden;
create index board_popular on public.board_entries(likes desc,created desc,id) where thread is null and not hidden;
create index board_by_topic on public.board_entries(category,created desc) where thread is null and not hidden;
create index board_search on public.board_entries using gin ((title || ' ' || body) extensions.gin_trgm_ops)
  where thread is null and not hidden;
create index board_games on public.board_entries using gin (games jsonb_path_ops) where thread is null and not hidden;
create index board_thread on public.board_entries(thread,created,id);
create index board_parent on public.board_entries(parent) where parent is not null;
create index board_by_user on public.board_entries(author,created desc);
create index board_hidden on public.board_entries(created desc) where hidden;
create table public.board_likes (
  entry uuid references public.board_entries on delete cascade,
  member uuid references auth.users on delete cascade, primary key(entry,member)
);
create index board_like_member on public.board_likes(member);
create table public.board_blocks (
  id uuid primary key default gen_random_uuid(),
  member uuid not null references auth.users on delete cascade,
  muted uuid not null references auth.users on delete cascade,
  unique(member,muted),check(member<>muted)
);
create index board_muted on public.board_blocks(muted);
create table public.board_flags (
  entry uuid references public.board_entries on delete cascade,
  reporter uuid references auth.users on delete cascade,
  reason text not null check(reason in ('spam','abuse','other')),
  created timestamptz not null default now(), resolved boolean not null default false,
  primary key(entry,reporter)
);
create index board_flag_user on public.board_flags(reporter,created desc);
create index board_flag_queue on public.board_flags(created desc) where not resolved;
-- A short per-member write budget also covers edits and quickly deleted posts.
create table public.board_limits (
  member uuid references auth.users on delete cascade, kind text, last_at timestamptz not null,
  started timestamptz not null, hits int not null, primary key(member,kind)
);
do $$
declare t text;
begin
  foreach t in array array['board_entries','board_mods','board_likes','board_flags','board_blocks','board_limits'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
  end loop;
end $$;

create function public.board_feed(p_uid uuid, p_filter jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare
  post uuid := (p_filter->>'id')::uuid;
  sort text := coalesce(p_filter->>'sort','latest');
  topic text := p_filter->>'category';
  search text := nullif(btrim(p_filter->>'q'),'');
  app bigint := (p_filter->>'game')::bigint;
  skip int := greatest(0,least(10000,coalesce((p_filter->>'page')::int,1))-1);
  admin boolean := exists(select 1 from public.board_mods where user_id=p_uid);
  result jsonb;
  more boolean;
  replies jsonb := '[]';
begin
  if search is not null then
    search := '%'||replace(replace(replace(search,'!','!!'),'%','!%'),'_','!_')||'%';
  end if;
  if sort = 'mod' then
    if not admin then raise exception 'forbidden'; end if;
    with queue as (
      select e.id,e.title,left(e.body,500) as body,e.thread,e.hidden,e.created,
        (select jsonb_agg(f.reason) from public.board_flags f where f.entry=e.id and not f.resolved) as flags
      from public.board_entries e
      where e.hidden or exists(select 1 from public.board_flags f where f.entry=e.id and not f.resolved)
      order by e.hidden,e.created desc,e.id limit 16 offset 15*skip
    ) select coalesce(jsonb_agg(to_jsonb(q) order by q.hidden,q.created desc,q.id),'[]') into result from queue q;
    return jsonb_build_object('admin',true,'queue',result-15,'more',jsonb_array_length(result)>15,'items','[]'::jsonb);
  end if;
  with shortlist as (
    select e.id,e.title,e.created,e.edited,e.views,e.likes,e.category,e.games,e.image is not null as image,
      e.poll,upper(left(md5(e.author::text),6)) as author,coalesce(e.author=p_uid,false) as mine,
      case when post is not null then e.body end as body
    from public.board_entries e
    where e.thread is null and not e.hidden and
      not exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=e.author)
      and (post is null or e.id=post)
      and (topic is null or topic=e.category)
      and (sort<>'mine' or e.author=p_uid)
      and (sort<>'hot' or (e.likes>0 and e.created>now()-interval '30 days'))
      and (app is null or e.games @> jsonb_build_array(jsonb_build_object('id',app)))
      and (search is null or (e.title||' '||e.body) ilike search escape '!' or exists(
        select 1 from jsonb_array_elements(e.games) g where (g->>'title') ilike search escape '!'))
    order by case when sort='hot' then e.likes end desc,e.created desc,e.id
    limit 16 offset case when post is null then skip*15 else 0 end
  )
  select coalesce(jsonb_agg(to_jsonb(s)||jsonb_build_object(
    'liked',exists(select 1 from public.board_likes where entry=s.id and member=p_uid),
    'comments',(select count(*) from public.board_entries c where c.thread=s.id and not c.hidden
      and not exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=c.author)))
    order by case when sort='hot' then s.likes end desc,s.created desc,s.id),'[]')
  into result from shortlist s;
  more := jsonb_array_length(result)>15;
  if post is not null and jsonb_array_length(result)>0 then
    with messages as (
      select c.id,c.body,c.created,c.edited,c.games,c.parent,coalesce(c.author=p_uid,false) as mine,
        upper(left(md5(c.author::text),6)) as author,
        case when not t.hidden and not exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=t.author)
          then upper(left(md5(t.author::text),6)) end as replying
      from public.board_entries c left join public.board_entries t on t.id=c.parent
      where c.thread=post and not c.hidden
        and not exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=c.author)
      order by c.created,c.id limit 41 offset 40*skip
    ) select coalesce(jsonb_agg(to_jsonb(m) order by m.created,m.id),'[]') into replies from messages m;
    more := jsonb_array_length(replies)>40;
  end if;
  return jsonb_build_object('items',result-15,'more',more,'replies',replies-40,'admin',admin,
    'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'author',upper(left(md5(b.muted::text),6))))
      from public.board_blocks b where member=p_uid),'[]'));
end $$;

create function public.board_action(p_uid uuid,p_body jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  op text := p_body->>'action';
  target uuid := (p_body->>'id')::uuid;
  reply uuid := (p_body->>'parent')::uuid;
  msg text := btrim(p_body->>'body');
  heading text := btrim(p_body->>'title');
  chosen jsonb := coalesce(p_body->'games','[]');
  image_key uuid := (p_body->>'image')::uuid;
  discard uuid;
  poll_id uuid;
  e public.board_entries%rowtype;
  kind text;
  budget int;
  delay interval;
  approved bool;
begin
  if op='view' then
    update public.board_entries set views=views+1 where id=target and thread is null and not hidden;
    return '{}'::jsonb;
  end if;
  if p_uid is null then raise exception 'login'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_uid::text, 584));
  if op='unblock' then
    delete from public.board_blocks where id=target and member=p_uid;
    return '{}'::jsonb;
  end if;
  if op<>'post' then
    select * into e from public.board_entries where id=target for update;
    if not found then raise exception 'missing'; end if;
    if op in ('hide','restore','dismiss') then
      if not exists(select 1 from public.board_mods where user_id=p_uid) then raise exception 'forbidden'; end if;
      if op<>'dismiss' then update public.board_entries set hidden=(op='hide') where id=target; end if;
      update public.board_flags set resolved=true where entry=target;
      return '{}'::jsonb;
    end if;
    if op='delete' then
      if e.author<>p_uid then raise exception 'forbidden'; end if;
      delete from public.board_entries where id=target;
      if e.poll is not null then delete from public.party_polls where id=e.poll; end if;
      return jsonb_build_object('discard',e.image);
    end if;
    if e.hidden or exists(select 1 from public.board_entries t where t.id=e.thread and t.hidden)
      or exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=e.author)
      then raise exception 'missing'; end if;
    if op='block' and e.author<>p_uid then
      if (select count(*) from public.board_blocks where member=p_uid)>=200 then raise exception 'limit'; end if;
      insert into public.board_blocks(member,muted) values(p_uid,e.author) on conflict do nothing;
      return '{}'::jsonb;
    end if;
    if op='like' and e.thread is null and e.author<>p_uid then
      if (p_body->>'on')::boolean then
        insert into public.board_likes(entry,member) values(target,p_uid) on conflict do nothing;
      else
        delete from public.board_likes where entry=target and member=p_uid;
      end if;
      update public.board_entries set likes=(select count(*) from public.board_likes where entry=target) where id=target;
      return '{}'::jsonb;
    end if;
  end if;
  if op not in ('post','edit','reply','flag') then raise exception 'invalid'; end if;
  kind := op;
  budget := case op when 'post' then 10 when 'reply' then 60 when 'flag' then 15 else 30 end;
  delay := case op when 'post' then interval '20 seconds' when 'reply' then interval '3 seconds' else interval '1 second' end;
  insert into public.board_limits as l(member,kind,started,last_at,hits)
    values(p_uid,kind,now(),now(),1)
    on conflict on constraint board_limits_pkey do update set
      started=case when l.started<now()-interval '1 hour' then now() else l.started end,
      hits=case when l.started<now()-interval '1 hour' then 1 else l.hits+1 end,last_at=now()
    where l.last_at<=now()-delay and (l.hits<budget or l.started<now()-interval '1 hour')
    returning true into approved;
  if approved is not true then raise exception 'limit'; end if;
  if op='flag' and e.author<>p_uid then
    insert into public.board_flags(entry,reporter,reason) values(target,p_uid,p_body->>'reason') on conflict do nothing;
    return '{}'::jsonb;
  end if;
  if coalesce(msg,'')='' then raise exception 'invalid'; end if;
  if op='post' then
    if (p_body->>'poll')::boolean then
      poll_id := (public.party_poll(null,p_uid,chosen,null)->>'id')::uuid;
    end if;
    insert into public.board_entries(author,category,title,body,games,image,poll)
      values(p_uid,p_body->>'category',heading,msg,chosen,image_key,poll_id) returning id into target;
  elsif op='edit' and e.author=p_uid and e.thread is null then
    if image_key is not null or (p_body->>'removeImage')::boolean then discard:=e.image;
    else image_key:=e.image; end if;
    update public.board_entries set title=heading,body=msg,category=p_body->>'category',
      games=case when e.poll is not null then e.games else chosen end,
      image=image_key,edited=now() where id=target;
  elsif op='reply' and e.thread is null then
    if reply is not null and not exists(
      select 1 from public.board_entries r where r.id=reply and r.thread=target and r.parent is null and not r.hidden
        and not exists(select 1 from public.board_blocks b where b.member=p_uid and b.muted=r.author)
    ) then raise exception 'missing'; end if;
    insert into public.board_entries(author,body,games,thread,parent)
      values(p_uid,msg,chosen,target,reply);
  else raise exception 'forbidden';
  end if;
  return jsonb_build_object('id',target,'discard',discard);
end $$;

revoke execute on function public.board_feed(uuid,jsonb),public.board_action(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.board_feed(uuid,jsonb),public.board_action(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
