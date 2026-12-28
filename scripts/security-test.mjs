// Offline test with an in-memory Postgres. No network, credentials or live data.
// npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
// node scripts/security-test.mjs
import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const db = new PGlite()
const a = crypto.randomUUID(),
  b = crypto.randomUUID()
try {
  await db.exec(`
create role authenticated;
create role anon;
create role service_role bypassrls;
create schema auth;
grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.games_cache(appid text primary key,name text,tags jsonb);
create table public.user_profiles(id uuid primary key,steam_id text,is_public boolean default false);
create table public.feedback(game_id text, game_name text, rating text, user_id uuid);
create table public.user_tag_weights(user_id uuid,tag text,weight float8,unique(user_id,tag));
grant all on all tables in schema public to anon,authenticated,service_role;
insert into public.games_cache values ('1','A','{"Multiplayer":5}'),('2','B','{"Multiplayer":3}'),('3','C','{}');
insert into public.user_profiles (id, steam_id,is_public) values ('${a}','one',false),('${b}','two',true);
`)
  const migration = readFileSync(
    'supabase/migrations/20261228010500_secure_catalog_profile_and_feedback.sql',
    'utf8',
  )
  await db.exec('begin;' + migration + 'commit;')
  const rows = async (q) => (await db.query(q)).rows
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    assert.equal((await rows('select * from public.games_cache')).length, 3)
    assert.deepEqual(
      await rows(
        `select appid,score from public.score_candidates('{"Multiplayer":2}','{"Multiplayer":1.5}',array['1'],1)`,
      ),
      [{ appid: '2', score: 9 }],
    )
    for (const table of ['feedback', 'user_profiles', 'games_cache', 'user_tag_weights']) {
      for (const query of [
        'delete from ' + table,
        'insert into ' + table + ' default values',
        'truncate ' + table,
      ]) {
        await assert.rejects(db.query(query), /permission denied/)
      }
      if (table !== 'games_cache' && (role === 'anon' || table !== 'user_profiles'))
        await assert.rejects(db.query('select * from ' + table), /permission denied/)
    }
    await assert.rejects(db.query('update public.user_profiles set is_public=true'), /permission denied/)
    if (role === 'authenticated') {
      assert.equal((await rows('select * from public.user_profiles')).length, 0)
      for (const id of [a, b]) {
        await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id])
        assert.deepEqual(await rows('select id from public.user_profiles'), [{ id }])
      }
    }
    await db.exec('reset role')
  }
  await db.exec(`set role service_role;
update public.user_profiles set display_name='대원',bio='협동' where id='${a}';
insert into public.feedback values ('1','A','positive','${a}');
insert into public.user_tag_weights values ('${a}','coop',1);
insert into public.user_tag_weights values ('${a}','coop',1.5) on conflict(user_id,tag) do update set weight=excluded.weight;
insert into public.games_cache values ('4','D','{}');
`)
  assert.equal(
    (await rows("select display_name from public.user_profiles where id='" + a + "'"))[0].display_name,
    '대원',
  )
  assert.equal((await rows('select weight from public.user_tag_weights'))[0].weight, 1.5)
  assert.equal((await rows('select game_id from public.feedback')).length, 1)
  console.log(
    'PASS catalog, scores, blocked writes, two isolated profiles, server writes for all four tables',
  )
} finally {
  await db.close()
}
