// Read-only checks; no fake accounts or public posts.
import assert from 'node:assert/strict'
const base = process.argv[2] || 'http://127.0.0.1:3420'
const site = 'https://guildeline.com'
async function get(path, status = 200) {
  const res = await fetch(base + path, {
    signal: AbortSignal.timeout(20000),
    headers: { 'user-agent': 'Guildeline-Release-Check/1.0' },
    redirect: 'manual',
  })
  assert.equal(res.status, status, path)
  const body = await res.text()
  if (path.startsWith('/api/board')) assert.match(res.headers.get('cache-control'), /private/)
  return body.replace(/<script[\s\S]*?<\/script>/g, '').replaceAll('<!-- -->', '')
}
const xml = await get('/sitemap.xml')
for (const lang of ['', '/en']) {
  const path = lang + '/community/friends'
  for (const p of [
    path,
    ...['one-hour', 'no-mic', 'six-player-survival'].map((slug) => lang + '/recommend/' + slug),
  ]) {
    const s = await get(p)
    assert.ok(
      s.includes('<h1') && s.includes('rel="canonical" href="' + site + p + '"') && !s.includes('noindex'),
      p,
    )
    assert.ok(xml.includes('<loc>' + site + p + '</loc>'), p)
    assert.ok(s.includes(path + '?game='), p)
  }
  const filter = await get(path + '?day=fri&mic=quiet')
  assert.ok(filter.includes('noindex') && filter.includes('href="' + site + path + '"'))
  const entry = await get(lang + '/community')
  assert.ok(entry.includes(path) && entry.includes(lang + '/community/board') && entry.includes('<h1'))
  assert.ok((await get(lang + '/games/620')).includes(path + '?game=620'))
  assert.ok((await get(lang || '/')).includes(path))
  const rss = await get(lang + '/rss')
  const articles = [...rss.matchAll(/<description>([\s\S]*?)<\/description>/g)].slice(1)
  assert.ok(articles.length > 15 && articles.every((m) => m[1].length > 200), lang + ' RSS article text')
  console.log(
    'PASS',
    lang || 'ko',
    'friend finder, game links, filters, canonical, sitemap, 3 guides and',
    articles.length,
    'full articles',
  )
}
await get('/api/board?category=friend&sort=matches', 401)
const data = JSON.parse(await get('/api/board?category=friend&day=fri'))
assert.ok(Array.isArray(data.items) && !data.admin && !data.blocks?.length && !data.queue)
assert.ok(data.items.every((p) => p.schedule?.days?.includes('fri') && !p.schedule.closed && !p.mine))
console.log('PASS public schedule filter and private match isolation')
