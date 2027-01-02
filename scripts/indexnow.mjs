// Run against production only. Keep the last successful public URL inventory
// outside the website. Never include filters, user IDs, chat or search terms.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const host = 'guildeline.com',
  base = 'https://' + host
const allowed =
  /^\/(?:en(?:\/|$))?(?:community(?:\/(?:friends|board(?:\/[a-f0-9-]{36})?))?|tonight|squad|games(?:\/(?:\d+|page\/\d+))?|genre(?:\/[a-z0-9-]+)?|blog(?:\/[a-z0-9-]+)?|recommend\/[a-z0-9-]+|about|privacy|terms)?$/
const editorial = /^\/(?:en\/)?recommend\//
const launch =
  /^\/(?:en(?:\/|$))?(?:community(?:\/(?:friends|board))?|recommend\/[a-z0-9-]+|games\/(?:105600|108600|252490|1966720|620))?$/
export function inventory(xml) {
  const map = {}
  for (const [, url, modified] of xml.matchAll(
    /<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g,
  )) {
    if (!url.startsWith(base + '/')) continue
    const path = url.slice(base.length)
    if (allowed.test(path)) map[path] = modified || ''
  }
  return map
}
export function delta(prev, next) {
  const changes = new Set()
  for (const [path, stamp] of Object.entries(next)) {
    if (!allowed.test(path)) continue
    if (prev ? prev[path] !== stamp : launch.test(path) || path.includes('/community/board/'))
      changes.add(path)
  }
  if (prev) for (const path of Object.keys(prev)) if (allowed.test(path) && !(path in next)) changes.add(path)
  for (const path of [...changes]) {
    if (path.includes('/community/board/')) {
      const stem = path.split('/board/')[0]
      for (const dest of [stem + '/board', stem + '/friends']) if (dest in next) changes.add(dest)
    }
  }
  return [...changes]
}
async function get(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
    cache: 'no-store',
  })
  assert.equal(response.status, 200, url)
  return response
}
async function main() {
  const publish = process.argv.includes('--submit')
  const state = process.env.INDEXNOW_STATE
  const prev = state && existsSync(state) ? JSON.parse(readFileSync(state, 'utf8')) : null
  const response = await get(base + '/sitemap.xml')
  assert.equal(response.headers.get('x-search-catalog'), 'daily', 'Skip partial or backup catalogs')
  assert.equal(response.headers.get('x-board-sitemap'), 'ok', 'Forum snapshot is not available')
  const next = inventory(await response.text())
  for (const p of [
    '/community/friends',
    '/en/community/friends',
    '/games/620',
    '/recommend/no-mic',
    '/en/recommend/one-hour',
  ])
    assert.ok(p in next, 'Missing ' + p)
  const count = Object.keys(next).length
  assert.ok(count > 1000 && (!prev || count > Object.keys(prev).length * 0.9), 'Incomplete sitemap')
  // Compare visible guide copy instead of time stamps, script chunks, or build ids.
  for (const p of Object.keys(next).filter((k) => editorial.test(k))) {
    const html = await (await get(base + p)).text()
    const content = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1]
    assert.ok(content && content.includes('<h1'), p)
    const copy = content
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    next[p] = createHash('sha256').update(copy).digest('hex')
  }
  const changed = delta(prev, next)
  assert.ok(changed.length <= 2500, 'Unexpected churn. Inspect inventory before publishing.')
  const folder = new URL('../public/', import.meta.url)
  const files = readdirSync(folder).filter((p) => /^[a-f0-9]{32}\.txt$/.test(p))
  assert.equal(files.length, 1)
  const key = readFileSync(new URL(files[0], folder), 'utf8').trim()
  assert.equal(key + '.txt', files[0])
  const keyLocation = base + '/' + files[0]
  assert.equal((await (await get(keyLocation)).text()).trim(), key)
  console.log(
    'Verified',
    count,
    'public URLs;',
    changed.length,
    'changed',
    publish ? '(submit)' : '(dry run)',
  )
  if (!publish) return
  if (changed.length) {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation, urlList: changed.map((p) => base + p) }),
      signal: AbortSignal.timeout(30000),
    })
    console.log('IndexNow status', r.status)
    assert.ok(r.status === 200 || r.status === 202)
  }
  if (state) writeFileSync(state, JSON.stringify(next))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
