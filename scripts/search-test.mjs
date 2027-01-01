// Read-only smoke test against Next or a deployed Pages project.
import assert from 'node:assert/strict'
const origin = process.argv[2] || 'http://127.0.0.1:3000'
async function get(path) {
  const res = await fetch(new URL(path, origin), {
    signal: AbortSignal.timeout(20000),
    headers: { 'user-agent': 'Googlebot' },
  })
  assert.equal(res.status, 200, path)
  return (await res.text()).replace(/<!--.*?-->/gs, '')
}
const sm = await get('/sitemap.xml')
const paths = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
const urls = new Set(paths)
assert.equal(urls.size, paths.length, 'Duplicate sitemap URLs')
const guides = paths.filter((p) => p.startsWith('/recommend/'))
const genres = paths.filter((p) => p.startsWith('/genre/'))
assert.ok(guides.length >= 7 && genres.length >= 10)
const games = paths.filter((p) => /^\/games\/\d+$/.test(p))
assert.ok(games.length > 1000)
const test = new Set([
  ...guides,
  ...genres,
  '/',
  '/tonight',
  '/community',
  '/blog/free-steam-games',
  '/blog/four-player-coop',
])
const links = (h) => [...h.matchAll(/<a [^>]*href="(\/games\/\d+)"/g)].map((m) => m[1])
const titles = new Set()
async function inspect(path) {
  const html = await get(path)
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  assert.ok(title && !titles.has(title), path + ' missing or duplicate title')
  titles.add(title)
  assert.ok(
    html.includes('name="description"') &&
      html.includes('<h1') &&
      !/name="robots" content="[^"]*noindex/.test(html),
    path,
  )
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  assert.equal(new URL(canonical).pathname, path)
  const ids = links(html)
  assert.ok(ids.length, path + ' has no initial HTML game links')
  if (genres.includes(path)) assert.equal(Number(title.match(/(\d+)선/)?.[1]), ids.length, path)
  if (guides.includes(path)) {
    assert.ok(html.includes('/tonight?games=') && html.includes('/community?game='), path)
    ids.forEach((url) => {
      assert.ok(urls.has(url), url + ' missing from sitemap')
      test.add(url)
    })
  }
  if (path.startsWith('/games/')) {
    assert.ok(!ids.includes(path) && ids.length === new Set(ids).size, path)
    assert.ok(html.includes('tab=reviews') && html.includes('/tonight?games='), path)
    if (['/games/108600', '/games/252490', '/games/105600'].includes(path)) assert.equal(ids.length, 10, path)
  }
  return path
}
for (const id of [
  620, 413150, 1966720, 550, 945360, 548430, 1509960, 892970, 1426210, 291550, 582500, 1568590, 1217060,
  1782210, 632360, 252490, 105600, 108600,
]) {
  assert.ok(urls.has('/games/' + id), 'missing ' + id)
  test.add('/games/' + id)
}
console.log({ urls: urls.size, games: games.length, guides: guides.length, genres: genres.length })
const pending = test.values()
async function worker() {
  for (let value = pending.next(); !value.done; value = pending.next()) {
    try {
      await inspect(value.value)
    } catch (e) {
      console.error(value.value, e.message.slice(0, 180))
      process.exitCode = 1
    }
  }
}
await Promise.all([worker(), worker(), worker()])
console.log('Inspected', test.size, 'pages, unique titles', titles.size)
