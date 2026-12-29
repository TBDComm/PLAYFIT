set local lock_timeout = '3s';

-- These fields have been part of the squad share contract since ENH-2.
alter table public.squad_sessions
  add column if not exists member_picks jsonb,
  add column if not exists analysis_reason text;

-- Share pages already use the server client with a specific unexpired token.
-- A browser should not be able to list everyone's squads or write custom results.
revoke all on public.squad_sessions from public, anon, authenticated;
drop policy if exists "Public read non-expired" on public.squad_sessions;
drop policy if exists "Host or anon insert" on public.squad_sessions;

create table public.party_polls (
  id uuid primary key default gen_random_uuid(),
  creator uuid not null,
  games jsonb not null check(jsonb_typeof(games)='array' and jsonb_array_length(games) between 2 and 8),
  expires_at timestamptz not null default now()+interval '24 hours'
);
create index party_polls_expiry on public.party_polls(expires_at);
create index party_polls_owner on public.party_polls(creator);
create table public.party_ballots (
  poll_id uuid references public.party_polls(id) on delete cascade,
  voter uuid not null,
  appid bigint not null,
  primary key(poll_id,voter)
);
alter table public.party_polls enable row level security;
alter table public.party_ballots enable row level security;
revoke all on public.party_polls,public.party_ballots from public,anon,authenticated;
grant select,insert,update,delete on public.party_polls,public.party_ballots to service_role;

-- Only the server has access. The voter cookie and individual votes are private.
create function public.party_poll(p_id uuid, p_viewer uuid, p_games jsonb, p_choice bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  poll public.party_polls%rowtype;
begin
  if p_id is null then
    if p_viewer is null or p_games is null or p_choice is not null then raise exception 'Invalid poll'; end if;
    perform pg_advisory_xact_lock(hashtextextended(p_viewer::text,3));
    delete from public.party_polls where expires_at <= now();
    if (select count(*) from public.party_polls where creator=p_viewer) >= 12 then
      raise exception '하루에 투표를 12개까지 만들 수 있어요.';
    end if;
    insert into public.party_polls(creator,games) values(p_viewer,p_games) returning * into poll;
  else
    select * into poll from public.party_polls where id=p_id and expires_at>now();
    if not found then return null; end if;
    if p_choice is not null then
      if p_viewer is null or not exists (
        select 1 from jsonb_array_elements(poll.games) item where (item->>'id')::bigint=p_choice
      ) then raise exception '투표 후보를 확인해 주세요.'; end if;
      insert into public.party_ballots(poll_id,voter,appid) values(p_id,p_viewer,p_choice)
      on conflict(poll_id,voter) do update set appid=excluded.appid;
    end if;
  end if;
  return jsonb_build_object(
    'id',poll.id, 'games',poll.games, 'expires',poll.expires_at,
    'mine',(select appid from public.party_ballots where poll_id=poll.id and voter=p_viewer),
    'counts',coalesce((select jsonb_object_agg(appid,n) from (
      select appid,count(*) as n from public.party_ballots where poll_id=poll.id group by appid
    ) totals),'{}')
  );
end
$$;
revoke execute on function public.party_poll(uuid,uuid,jsonb,bigint) from public,anon,authenticated;
grant execute on function public.party_poll(uuid,uuid,jsonb,bigint) to service_role;
notify pgrst, 'reload schema';
