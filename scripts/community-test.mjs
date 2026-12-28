// Offline regression test only. Run from the repo root with Node 22+:
// npm install --no-save --package-lock=false @electric-sql/pglite@0.6.4
// node scripts/community-test.mjs
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(
  'create role anon; create role authenticated; create role service_role bypassrls; create schema auth;create table auth.users(id uuid primary key)',
)
await db.exec(fs.readFileSync('supabase/migrations/20261228003000_multiplayer_community.sql', 'utf8'))
const [a, b, c] = Array.from({ length: 3 }, () => crypto.randomUUID())
for (const id of [a, b, c]) await db.query('insert into auth.users values($1)', [id])
const act = async (u, action, args = {}) =>
  (await db.query('select public.community_action($1,$2) as data', [u, { action, ...args }])).rows[0].data
const feed = async (u = null, game = null, room = null, mine = false) =>
  (await db.query('select public.community_feed($1,$2,$3,$4) as data', [u, game, room, mine])).rows[0].data
for (const role of ['anon', 'authenticated']) {
  await db.exec('set role ' + role)
  await assert.rejects(act(a, 'join'), /permission denied/)
  await assert.rejects(feed(a), /permission denied/)
  for (const tab of ['reviews', 'rooms', 'messages', 'members'])
    await assert.rejects(db.query('select * from community_' + tab), /permission denied/)
  await db.exec('reset role')
}
await db.exec('set role service_role')
const data = {
  appid: 413150,
  name: 'Stardew Valley',
  title: '초보 농장주 구해요',
  note: '첫해 봄부터 같이 해요',
  mic: '자유',
  style: '초보 환영',
  capacity: 2,
  delay: 0,
}
const { room } = await act(a, 'create', data)
assert.equal((await feed()).rooms[0].members, 1)
assert.equal((await feed(b, null, null, true)).rooms.length, 0)
const result = await Promise.allSettled([act(b, 'join', { room }), act(c, 'join', { room })])
assert.equal(result.filter((x) => x.status === 'fulfilled').length, 1)
const [m, n] = result[0].status === 'fulfilled' ? [b, c] : [c, b]
await act(m, 'join', { room })
assert.equal((await feed()).rooms[0].members, 2)
await assert.rejects(act(n, 'message', { room, body: 'no' }))
await assert.rejects(act(m, 'close', { room }))
await act(a, 'message', { room, body: 'hello' })
assert.equal((await feed(m, null, room)).messages.length, 1)
assert.equal((await feed(null, null, room)).messages.length, 0)
assert.equal((await feed(n, null, room)).messages.length, 0)
assert.ok(!JSON.stringify(await feed(m, null, room)).includes(a))
await act(m, 'leave', { room })
assert.equal((await feed(m, null, room)).messages.length, 0)
await act(n, 'join', { room })
await act(a, 'close', { room })
assert.equal((await feed()).rooms.length, 0)
for (const [uid, rating] of [
  [a, 5],
  [b, 4],
  [a, 3],
])
  await act(uid, 'rate', { ...data, rating, body: '재밌어요', team: '둘이서' })
assert.deepEqual((await feed(a, data.appid)).stats, { average: 3.5, count: 2 })
assert.equal((await feed(b, data.appid)).reviews[0].mine, true)
await assert.rejects(act(c, 'rate', { ...data, rating: 6, body: '', team: '둘이서' }))
for (const u of [c, a, b]) await act(u, 'remove_review', { appid: data.appid })
assert.equal((await feed()).reviews.length, 0)
await db.exec('reset role')
console.log('PASS service role, RLS, admission, chat privacy, removal, ratings, aggregation')
await db.close()
