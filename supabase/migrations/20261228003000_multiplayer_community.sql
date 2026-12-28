-- All access goes through the authenticated server route. Never expose raw auth IDs.
create table public.community_rooms (
  id uuid primary key default gen_random_uuid(),
  appid bigint not null check (appid between 1 and 4294967295),
  game_name text not null check (length(game_name) between 1 and 300),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 60),
  note text not null default '' check (length(note) <= 300),
  mic text not null check (mic in ('자유','필수','사용 안 함')),
  style text not null check (style in ('즐겜','진지하게','초보 환영','도전 과제')),
  capacity smallint not null check (capacity between 2 and 16),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index community_room_expiry on public.community_rooms(expires_at);
create index community_room_game on public.community_rooms(appid,created_at desc);
create index community_room_host on public.community_rooms(host_id);
create table public.community_members (
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create index community_member_user on public.community_members(user_id);
create table public.community_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.community_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 240),
  created_at timestamptz not null default now()
);
create index community_message_room on public.community_messages(room_id, created_at desc);
create index community_message_user on public.community_messages(user_id, created_at desc);
create table public.community_reviews (
  appid bigint not null check (appid between 1 and 4294967295),
  game_name text not null check (length(game_name) between 1 and 300),
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  team text not null check (team in ('둘이서','3~4명','5명 이상')),
  body text not null default '' check (length(body) <= 400),
  updated_at timestamptz not null default now(),
  primary key(appid,user_id)
);
create index community_review_user on public.community_reviews(user_id,updated_at desc);
create index community_review_time on public.community_reviews(updated_at desc);

alter table public.community_rooms enable row level security;
alter table public.community_messages enable row level security;
alter table public.community_members enable row level security;
alter table public.community_reviews enable row level security;
revoke all on public.community_rooms, public.community_members, public.community_messages,
  public.community_reviews from public, anon, authenticated;
grant select,insert,update,delete on public.community_rooms, public.community_members,
  public.community_messages, public.community_reviews to service_role;

create function public.community_feed(p_uid uuid, p_game bigint, p_room uuid, p_mine boolean)
returns jsonb language sql stable security invoker set search_path='' as $$
  with rooms as (
    select r.id,r.appid,r.game_name,r.title,r.note,r.mic,r.style,r.capacity,
      r.starts_at,r.expires_at,r.created_at,
      coalesce(r.host_id=p_uid,false) as host,
      exists(select 1 from public.community_members m where m.room_id=r.id and m.user_id=p_uid) as joined,
      (select count(*) from public.community_members m where m.room_id=r.id) as members
    from public.community_rooms r
    where r.expires_at>now() and (p_room is null or r.id=p_room)
      and (p_game is null or r.appid=p_game)
      and (not p_mine or exists(select 1 from public.community_members m where m.room_id=r.id and m.user_id=p_uid))
    order by r.created_at desc limit 100
  ), posts as (
    select v.appid,v.game_name,v.rating,v.team,v.body,v.updated_at,
      '대원 '||upper(left(md5(v.user_id::text),6)) as author, coalesce(v.user_id=p_uid,false) as mine
    from public.community_reviews v where p_game is null or v.appid=p_game
    order by (p_game is not null and v.user_id=p_uid) desc,v.updated_at desc limit 50
  ), chat as (
    select c.id,c.body,c.created_at,c.user_id=p_uid as mine,
      '대원 '||upper(left(md5(c.user_id::text),6)) as author, c.user_id=h.host_id as host
    from public.community_messages c join public.community_rooms h on h.id=c.room_id
    where c.room_id=p_room and exists(select 1 from rooms r where r.id=p_room and r.joined)
    order by c.created_at desc limit 50
  )
  select jsonb_build_object(
    'rooms', coalesce((select jsonb_agg(r order by r.created_at desc) from rooms r),'[]'),
    'reviews', coalesce((select jsonb_agg(v order by (p_game is not null and v.mine) desc,v.updated_at desc) from posts v),'[]'),
    'messages', coalesce((select jsonb_agg(c order by c.created_at) from chat c),'[]'),
    'stats', (select jsonb_build_object('average',round(avg(rating),1),'count',count(*))
      from public.community_reviews where appid=p_game)
  )
$$;

create function public.community_action(p_uid uuid,p_body jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  op text := p_body->>'action';
  rid uuid := (p_body->>'room')::uuid;
  game bigint := (p_body->>'appid')::bigint;
  r public.community_rooms%rowtype;
  start_time timestamptz;
begin
  if p_uid is null then raise exception '로그인이 필요합니다.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_uid::text,0));
  if op='create' then
    delete from public.community_rooms where expires_at<=now();
    if (select count(*) from public.community_rooms where host_id=p_uid)>=3 then
      raise exception '한 번에 방을 3개까지 열 수 있어요.';
    end if;
    start_time := now()+make_interval(mins=>(p_body->>'delay')::int);
    if start_time<now() or start_time>now()+interval '1 day' then raise exception '시작 시간을 확인해 주세요.'; end if;
    insert into public.community_rooms(appid,game_name,host_id,title,note,mic,style,capacity,starts_at,expires_at)
    values (game,p_body->>'name',p_uid,p_body->>'title',p_body->>'note',p_body->>'mic',
      p_body->>'style',(p_body->>'capacity')::int,start_time,start_time+interval '3 hours')
    returning id into rid;
    insert into public.community_members(room_id,user_id) values(rid,p_uid);
    return jsonb_build_object('room',rid);
  elsif op='rate' then
    if exists(select 1 from public.community_reviews where user_id=p_uid and appid<>game and updated_at>now()-interval '5 seconds') then
      raise exception '잠시 후 다시 평가해 주세요.';
    end if;
    insert into public.community_reviews(appid,game_name,user_id,rating,team,body)
    values(game,p_body->>'name',p_uid,(p_body->>'rating')::int,p_body->>'team',p_body->>'body')
    on conflict(appid,user_id) do update set rating=excluded.rating,team=excluded.team,
      body=excluded.body,game_name=excluded.game_name,updated_at=now();
  elsif op='remove_review' then
    delete from public.community_reviews where appid=game and user_id=p_uid;
  else
    -- Serialize admission and departures per room so the last seat cannot be double booked.
    select * into r from public.community_rooms where id=rid and expires_at>now() for update;
    if not found then raise exception '모집이 끝났거나 삭제된 방이에요.'; end if;
    if op='close' then
      if r.host_id<>p_uid then raise exception '방장만 방을 닫을 수 있어요.'; end if;
      delete from public.community_rooms where id=rid;
    elsif op='join' then
      if exists(select 1 from public.community_members where room_id=rid and user_id=p_uid) then return '{}'::jsonb; end if;
      if (select count(*) from public.community_members where room_id=rid)>=r.capacity then
        raise exception '이미 정원이 찼어요.';
      end if;
      insert into public.community_members(room_id,user_id) values(rid,p_uid);
    elsif op='leave' then
      if r.host_id=p_uid then raise exception '방장은 방을 닫아 주세요.'; end if;
      delete from public.community_members where room_id=rid and user_id=p_uid;
    elsif op='message' then
      if not exists(select 1 from public.community_members where room_id=rid and user_id=p_uid) then
        raise exception '방에 참여한 후 대화할 수 있어요.';
      end if;
      if exists(select 1 from public.community_messages where user_id=p_uid and created_at>now()-interval '2 seconds') then
        raise exception '메시지를 너무 빨리 보내고 있어요.';
      end if;
      insert into public.community_messages(room_id,user_id,body) values(rid,p_uid,p_body->>'body');
    else raise exception '지원하지 않는 요청이에요.';
    end if;
  end if;
  return '{}'::jsonb;
end
$$;
revoke execute on function public.community_feed(uuid,bigint,uuid,boolean), public.community_action(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.community_feed(uuid,bigint,uuid,boolean), public.community_action(uuid,jsonb) to service_role;
