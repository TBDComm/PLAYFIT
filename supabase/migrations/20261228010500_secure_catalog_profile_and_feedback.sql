-- The website reads the Steam catalog with a public client. Only trusted jobs
-- and the verified server routes can change it, feedback, weights or profiles.
set local lock_timeout = '2s';

alter table public.feedback enable row level security;
alter table public.user_tag_weights enable row level security;
alter table public.user_profiles enable row level security;
alter table public.games_cache enable row level security;

revoke all privileges on public.feedback, public.user_tag_weights,
  public.user_profiles, public.games_cache from public, anon, authenticated;
grant select on public.games_cache to anon, authenticated;
grant select on public.user_profiles to authenticated;

create policy catalog_public_read on public.games_cache
  for select to anon, authenticated using (true);
create policy profiles_read_self on public.user_profiles
  for select to authenticated using ((select auth.uid()) = id);

-- No client policies on feedback or weights. The existing server role keeps
-- its grants. Preserve linked Steam IDs and the user's original visibility.
-- The settings/profile API already selects both fields; older DBs lack them.
alter table public.user_profiles
  add column if not exists display_name varchar(50),
  add column if not exists bio varchar(160);

-- Same signature, score, exclusions and ordering as the deployed function.
-- Bind the only application relation explicitly and forbid path inheritance.
create or replace function public.score_candidates(
  p_tag_profile jsonb,
  p_user_tag_weights jsonb,
  p_owned_appids text[],
  p_limit integer default 50
) returns table(appid text, name text, tags jsonb, score double precision)
language sql stable security invoker set search_path = ''
as $function$
  select g.appid, g.name, g.tags, (
    select coalesce(sum(
      t.value::float8
      * coalesce((p_user_tag_weights->>t.key)::float8, 1.0)
      * coalesce((p_tag_profile->>t.key)::float8, 0.0)
    ), 0.0)
    from jsonb_each_text(g.tags) as t(key, value)
    where p_tag_profile ? t.key
  ) as score
  from public.games_cache g
  where not (g.appid = any(p_owned_appids))
    and g.tags is not null and g.tags != '{}'::jsonb
  order by score desc
  limit p_limit
$function$;

revoke execute on function public.score_candidates(jsonb,jsonb,text[],integer) from public;
grant execute on function public.score_candidates(jsonb,jsonb,text[],integer)
  to anon, authenticated, service_role;
notify pgrst, 'reload schema';
