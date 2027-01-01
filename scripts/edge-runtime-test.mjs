// Run on Node 24 after npm ci and node scripts/prepare-edge.mjs.
// Run the bundled entrypoint in workerd with the Next handler and all outbound I/O mocked.
import { Miniflare, Response } from 'miniflare'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
const result = await build({
  entryPoints: ['scripts/edge-entry.mjs'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  write: false,
  plugins: [
    {
      name: 'mock-origin',
      setup(build) {
        build.onResolve({ filter: /next-on-pages\/fetch-handler/ }, (args) => ({
          path: args.path,
          namespace: 'mock',
        }))
        build.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
          contents: "export default {fetch(){return new Response('ORIGIN')}}",
        }))
      },
    },
  ],
})
let count = 0,
  outage = false
const mf = new Miniflare({
  modules: true,
  script: result.outputFiles[0].text,
  cachePersist: resolve('.next', 'edge-test-' + randomUUID()),
  compatibilityDate: '2025-01-01',
  bindings: {
    NEXT_PUBLIC_SUPABASE_URL: 'https://local.invalid',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'PUBLIC_TEST',
    SUPABASE_SERVICE_ROLE_KEY: 'SERVICE_TEST',
  },
  serviceBindings: {
    ASSETS: async (request) => {
      const path = new URL(request.url).pathname
      if (path !== '/steam-index/recovery/105.json') return new Response('Missing', { status: 404 })
      return Response.json({
        start: 7488,
        count: 10388,
        games: [{ id: '620', name: 'Portal 2', tags: 'Co-op' }],
      })
    },
  },
  outboundService: async (r) => {
    if (outage) return new Response('Down', { status: 503 })
    count++
    const u = new URL(r.url)
    assert.equal(
      r.headers.get('apikey'),
      u.pathname.endsWith('search_catalog_parts') ? 'SERVICE_TEST' : 'PUBLIC_TEST',
    )
    await new Promise((resolve) => setTimeout(resolve, 55))
    if (u.pathname.endsWith('search_catalog_parts'))
      return Response.json([{ payload: Array.from({ length: 10387 }, (_, i) => String(200000 + i)) }])
    if (u.pathname.endsWith('games_cache'))
      return Response.json(
        u.searchParams
          .get('appid')
          .slice(4, -1)
          .split(',')
          .map((appid) => ({ appid, tags: { Casual: 12, Coop: 44 }, name: 'Game' + appid })),
      )
    return new Response('BAD', { status: 404 })
  },
})
try {
  const check = async (p) => {
    const r = await mf.dispatchFetch('https://guildeline.com' + p)
    const body = await r.text()
    if (!body.includes('rel="canonical"') || r.status !== 200) throw Error([p, r.status, body.slice(0, 80)])
    return r.headers.get('x-guildeline-cache')
  }
  const start = performance.now()
  const results = await Promise.all(Array.from({ length: 80 }, () => check('/games')))
  console.log(
    'workerd cold 80',
    results.reduce((a, b) => {
      a[b] = (a[b] || 0) + 1
      return a
    }, {}),
    Math.round(performance.now() - start),
    'ms',
    count,
    'DB requests',
  )
  assert.equal(count, 2)
  assert.equal(await check('/en/games'), 'MISS')
  assert.equal(count, 2)
  await new Promise((resolve) => setTimeout(resolve, 5150))
  assert.equal(await check('/games'), 'HIT')
  assert.equal(count, 2)
  for (let i = 0; i < 10; i++)
    await Promise.all(Array.from({ length: 10 }, (_, j) => check('/games/page/' + (i * 10 + j + 2))))
  console.log('workerd 100 more distinct pages', count, 'total DB requests')
  assert.equal(count, 102)
  outage = true
  const fallback = await mf.dispatchFetch('https://guildeline.com/games/page/105')
  assert.equal(fallback.headers.get('x-guildeline-source'), 'backup')
  assert.ok((await fallback.text()).includes('Portal 2'))
  console.log('PASS static directory response during DB outage')
} finally {
  await mf.dispose()
}
