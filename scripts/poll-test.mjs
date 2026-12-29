// Run from the repo root with @electric-sql/pglite installed locally.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
try {
  await db.exec(
    'create role anon;create role authenticated;create role service_role bypassrls;create table public.squad_sessions(share_token text);grant all on public.squad_sessions to anon,authenticated,service_role;',
  )
  await db.exec(
    'begin;' +
      readFileSync('supabase/migrations/20261229091707_squad_picks_and_party_poll.sql', 'utf8') +
      'commit;',
  )
  const a = crypto.randomUUID(),
    b = crypto.randomUUID()
  const rpc = async (p, v, games = null, choice = null) =>
    (
      await db.query('select public.party_poll($1,$2,$3::jsonb,$4) as poll', [
        p,
        v,
        games ? JSON.stringify(games) : null,
        choice,
      ])
    ).rows[0].poll
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    for (const table of ['party_polls', 'party_ballots', 'squad_sessions'])
      await assert.rejects(db.query('select * from ' + table), /permission denied/)
    await assert.rejects(rpc(null, a, []), /permission denied/)
    await db.exec('reset role')
  }
  await db.exec('set role service_role')
  const games = [
    { id: 1, title: 'First' },
    { id: 2, title: 'Second' },
  ]
  const { id } = await rpc(null, a, games)
  await rpc(id, a, null, 1)
  await rpc(id, a, null, 1)
  await rpc(id, b, null, 2)
  assert.deepEqual((await rpc(id, null)).counts, { 1: 1, 2: 1 })
  assert.equal((await rpc(id, null)).mine, null)
  assert.equal((await rpc(id, a)).mine, 1)
  assert.ok(!JSON.stringify(await rpc(id, null)).includes(a))
  assert.deepEqual((await rpc(id, a, null, 2)).counts, { 2: 2 })
  await assert.rejects(rpc(id, b, null, 9))
  await db.exec("update public.party_polls set expires_at=now()-interval '1 hour'")
  assert.equal(await rpc(id, b, null, 1), null)
  await rpc(null, b, games)
  assert.equal((await db.query('select * from party_ballots')).rows.length, 0)
  console.log('PASS anonymous poll read, two voters, changed vote, duplicate, expiry, no direct DB access')
} finally {
  await db.close()
}
