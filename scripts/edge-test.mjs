// Node 24. Exercise the real cache / renderer without sending load to the live site.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { cachePlan, publicEdge } from './edge-cache.mjs'
import { directoryData, directoryHtml } from './edge-directory.mjs'

const url = 'https://guildeline.com'
const request = (path, init) => new Request(url + path, init)
for (const path of [
  '/settings',
  '/community?room=123',
  '/community?tab=mine',
  '/community/friends?sort=matches',
  '/api/community',
  '/api/board',
  '/api/board/image?id=example',
  '/community/board?sort=mod',
  '/community/board?sort=mine',
  '/en/community/board?category=tip',
  '/community/board/aaa',
  '/api/polls',
  '/api/tonight',
  '/api/saved-games',
  '/api/auth/callback',
  '/users/1',
  '/squad/abc',
  '/games/page/1',
  '/games?signin=1',
  '/games/45?_rsc=1',
  '/games?access_token=a',
  '/api/catalog?q=user',
  '/api/catalog?mode=free&mode=all',
  '/sitemap.xml',
]) {
  assert.equal(cachePlan(request(path)), null, path)
}
for (const headers of [
  { cookie: 'sb-demo-auth-token=abc' },
  { cookie: 'other=x' },
  { authorization: 'Bearer test' },
  { RSC: '1' },
  { 'next-router-prefetch': '1' },
  { range: 'bytes=0-2' },
])
  assert.equal(cachePlan(request('/games', { headers })), null)
assert.equal(cachePlan(request('/games', { method: 'POST' })), null)
assert.equal(cachePlan(new Request('https://www.guildeline.com/games')), null)
assert.equal(cachePlan(request('/en/games', { headers: { Cookie: '_ga=test' } })).kind, 'directory')
assert.equal(
  cachePlan(request('/api/catalog?page=1&lang=en&mode=multi')).path,
  '/api/catalog?mode=multi&page=1&lang=en',
)

for (const path of ['/community', '/community/board', '/en/community/friends']) {
  assert.equal(cachePlan(request(path)).retain, 10)
  assert.equal(cachePlan(request(path, { headers: { cookie: 'sb-auth-token=x' } })), null)
  assert.equal(cachePlan(request(path, { headers: { authorization: 'Bearer x' } })), null)
}
assert.equal(cachePlan(request('/en/community/board', { headers: { cookie: 'sb-auth-token=x' } })), null)
let now = 1000000,
  fills = 0,
  reads = 0,
  writes = 0,
  origins = 0,
  fail = false
const tasks = [],
  cache = new Map(),
  ctx = {
    waitUntil(p) {
      tasks.push(p)
    },
  }
const store = {
  async match(k) {
    const obj = cache.get(k)
    return obj ? new Response(obj.body, { headers: obj.headers }) : undefined
  },
  async put(k, r) {
    writes++
    cache.set(k, { body: await r.text(), headers: [...r.headers] })
  },
}
const settle = async () => {
  while (tasks.length) await Promise.all(tasks.splice(0))
}
const daily = Array.from({ length: 10388 }, (_, i) => String(i + 1))
const data = directoryData({
  featured: new Map([['3', { title: 'featured' }]]),
  now: () => now,
  async get(path, env, index) {
    reads++
    await delay(5)
    if (index) return [{ payload: daily }]
    return path
      .split('in.(')[1]
      .slice(0, -1)
      .split(',')
      .reverse()
      .map((appid) => ({
        appid,
        name: 'Title </script><script>wrong()</script> & #' + appid,
        tags: { 'A<B': 10, Coop: 15 },
      }))
  },
})
const render = async (plan) => {
  fills++
  if (fail) throw Error('unavailable')
  const listing = await data(plan.page)
  const html = directoryHtml(plan, listing, { css: '', ads: '', analytics: '' }, (id, name) => name)
  return new Response(html, { headers: { 'content-type': 'text/html' } })
}
const origin = async (req) => {
  origins++
  return new Response('<html><body><h1>Game</h1></body></html>', { headers: { 'content-type': 'text/html' } })
}
const edge = publicEdge({ origin, revision: 'one', render, now: () => now })
const run = async (path, init) => edge(request(path, init), {}, ctx, store)
const burst = await Promise.all(Array.from({ length: 200 }, () => run('/games')))
await settle()
assert.equal(fills, 1)
assert.equal(reads, 2)
assert.equal(writes, 1)
assert.equal(burst.filter((r) => r.headers.get('x-guildeline-cache') === 'JOIN').length, 199)
for (const response of burst) {
  assert.equal(response.status, 200)
  const text = await response.text()
  assert.ok(!text.includes('<script>wrong()'))
  assert.ok(text.includes('Title &lt;/script&gt;'))
  assert.equal(text.match(/<a href="\/games\/\d+"/g).length, 72)
  assert.ok(text.includes('href="/games/3"'))
  JSON.parse(text.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])
}
assert.equal((await run('/en/games')).headers.get('x-guildeline-cache'), 'MISS')
assert.equal(reads, 2)
await settle()
now += 10000
assert.equal((await run('/games')).headers.get('x-guildeline-cache'), 'HIT')
now += 301000
fail = true
assert.equal((await run('/games')).headers.get('x-guildeline-cache'), 'STALE')
await settle()
assert.equal(writes, 2)
assert.equal(origins, 0)
fail = false
assert.equal((await run('/games')).headers.get('x-guildeline-cache'), 'STALE')
await settle()
assert.equal(writes, 3)
assert.equal(
  (await run('/games', { headers: { cookie: 'sb-id-auth-token=secret' } })).headers.get('x-guildeline-cache'),
  null,
)
assert.equal(origins, 1)
assert.equal((await run('/games/620')).headers.get('x-guildeline-cache'), 'MISS')
await settle()
assert.equal((await run('/games/620')).headers.get('x-guildeline-cache'), 'HIT')
const baseline = writes
for (const header of [
  { 'set-cookie': 'value=1' },
  { 'cache-control': 'private' },
  { 'cache-control': 'no-store' },
  { vary: 'Cookie' },
]) {
  const skip = publicEdge({
    revision: 'two',
    render,
    origin: async () =>
      new Response('<html><body><h1>private</h1></body></html>', {
        headers: { ...header, 'content-type': 'text/html' },
      }),
  })
  for (let i = 0; i < 2; i++) {
    const response = await skip(request('/games/620'), {}, ctx, store)
    assert.equal(response.headers.get('x-guildeline-cache'), null)
  }
}
await settle()
assert.equal(writes, baseline)
console.log(
  'PASS 200 simultaneous cold requests -> 1 render, 2 catalog reads, 199 joins; locale, cookies, redirects, source outage, refresh, escaping, private-response isolation',
)
