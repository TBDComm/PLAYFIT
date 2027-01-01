// Run with Node 22.18+ against a local production build or the live domain.
import assert from 'node:assert/strict'
import { perPage, pagesFor, catalogPath, pageWindow } from '../lib/catalog-pages.ts'
const origin = process.argv[2] || 'http://127.0.0.1:3000'
const canonical = 'https://guildeline.com'
const request = (path) =>
  fetch(new URL(path, origin), { redirect: 'manual', signal: AbortSignal.timeout(20000) })
async function get(path) {
  const r = await request(path)
  assert.equal(r.status, 200, path)
  return (await r.text()).replace(/<!--.*?-->/gs, '')
}
const htmlLinks = (h) => [...h.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1])
const gameLinks = (h) => htmlLinks(h).filter((p) => /^(\/en)?\/games\/\d+$/.test(p))
async function page(path) {
  const h = await get(path)
  assert.ok(h.includes('<link rel="canonical" href="' + canonical + path + '"'), path + ' canonical')
  assert.ok(!/name="robots" content="[^"]*noindex/.test(h), path)
  for (const lang of ['ko', 'en']) {
    const alt = (lang === 'en' ? '/en' : '') + path.replace(/^\/en\//, '/')
    assert.ok(
      h.toLowerCase().includes('hreflang="' + lang + '" href="' + canonical + alt + '"'),
      path + ' translated URL',
    )
  }
  return h
}
const sitemap = await get('/sitemap.xml')
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
assert.equal(new Set(paths).size, paths.length)
const games = paths.filter((p) => /^\/games\/\d+$/.test(p))
const count = pagesFor(games.length)
assert.ok(count > 2)
const dirs = Array.from({ length: count }, (_, i) => catalogPath(i + 1))
for (let n = 1; n <= count; n++) {
  const window = pageWindow(n, count)
  assert.ok(window.includes(n) && window.every((x) => x >= 1 && x <= count))
}
for (const lang of ['', '/en']) {
  const urls = dirs.map((path) => lang + path)
  assert.deepEqual(
    paths.filter((p) => p === lang + '/games' || p.startsWith(lang + '/games/page/')),
    urls,
  )
  const redirect = await request(lang + '/games/page/1?ref=test')
  assert.equal(redirect.status, 308, 'duplicate first page')
  assert.equal(new URL(redirect.headers.get('location'), origin).pathname, lang + '/games')
  assert.equal(new URL(redirect.headers.get('location'), origin).search, '?ref=test')
  const missing = await request(lang + '/games/page/' + (count + 1))
  assert.ok(
    missing.status === 404 ||
      (missing.status === 200 && /name="robots" content="[^"]*noindex/.test(await missing.text())),
  )
  for (const n of new Set([1, 2, Math.ceil(count / 2), count])) {
    const path = urls[n - 1]
    const html = await page(path)
    const links = new Set(htmlLinks(html))
    const wanted = games.slice((n - 1) * perPage, n * perPage).map((p) => lang + p)
    assert.deepEqual(gameLinks(html), wanted, path + ' game order')
    assert.ok(
      urls.every((p) => links.has(p)),
      path + ' links to archive pages',
    )
    assert.ok(html.includes('"@type":"CollectionPage"'), path + ' structured data')
  }
  for (const id of ['252490', '108600', '105600']) {
    const path = lang + '/games/' + id
    const html = await page(path)
    const alternate = (lang ? '' : '/en') + '/games/' + id
    assert.ok(gameLinks(html).includes(alternate), path + ' language selector')
    const ids = gameLinks(html).filter((p) => p !== alternate)
    assert.ok(ids.every((p) => p.startsWith(lang + '/games/')), path + ' language of recommendations')
    assert.ok(html.includes('id="shortlist-heading"') && html.includes('/tonight?games='), path)
    assert.ok(ids.length === 10 && new Set(ids).size === 10 && !ids.includes(path), path + ' links')
    assert.ok(
      ids.slice(0, 3).every((p) => paths.includes(p)),
      path + ' picks',
    )
    assert.ok(html.includes(lang ? 'Distinct' : '차이'), path + ' tag differences')
  }
  const rss = await get(lang + '/rss')
  const posts = paths.filter((p) => p.startsWith(lang + '/blog/'))
  assert.ok(
    posts.length > 0 && posts.every((p) => rss.includes('<link>' + canonical + p + '</link>')),
    lang + ' RSS',
  )
  assert.ok(rss.includes('<language>' + (lang ? 'en' : 'ko') + '</language>'))
  console.log(
    'PASS',
    lang || 'ko',
    count,
    'catalog pages in sitemap, 4 sampled, 3 comparisons,',
    posts.length,
    'guides',
  )
}
if (origin === canonical) {
  for (const path of ['/', '/en/games/page/2', '/games/620?ref=steam']) {
    const r = await request('https://www.guildeline.com' + path)
    assert.equal(r.status, 308)
    assert.equal(r.headers.get('location'), canonical + path)
  }
  console.log('PASS www redirect')
}
