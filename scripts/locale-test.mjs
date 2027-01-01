// Read-only assertions against a Next production build or Cloudflare Pages.
import assert from 'node:assert/strict'
import { localPath, isEnglish, optionLabel } from '../lib/locale.ts'
import { card } from '../lib/party-finder.ts'
const base = process.argv[2] || 'http://127.0.0.1:3222'
const get = async (path) => {
  const res = await fetch(new URL(path, base), {
    headers: { 'User-Agent': 'Googlebot' },
    signal: AbortSignal.timeout(25000),
  })
  assert.equal(res.status, 200, path)
  return (await res.text()).replace(/<!--.*?-->/gs, '')
}
for (const path of [
  '/',
  '/#explore',
  '/community?tab=reviews&game=620',
  '/tonight?players=4&games=620,550#shortlist',
]) {
  const english = localPath(path, true)
  assert.ok(isEnglish(english.split(/[?#]/)[0]))
  assert.equal(localPath(english, true), english)
  assert.equal(localPath(english, false), path)
}
assert.equal(optionLabel('협동', true), 'Co-op')
assert.equal(optionLabel('필수', false), '필수')
const game = {
  id: 620,
  title: '포탈 2',
  alias: 'Portal 2',
  channel: '온라인',
  minimum: 2,
  maximum: 2,
  source: 'guide',
  minutes: 60,
  free: false,
  coop: true,
  pvp: false,
  relax: false,
}
const picked = card(game, undefined, undefined, true)
assert.equal(picked.mode, 'Online Co-op')
assert.equal(picked.title, 'Portal 2')
assert.deepEqual(picked.range, card(game).range)
assert.equal(card(game).title, '포탈 2')
const sitemap = await get('/sitemap.xml')
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
const all = new Set(paths)
assert.equal(all.size, paths.length)
for (const path of paths) assert.ok(all.has(localPath(path, !isEnglish(path))), path + ' missing alternate')
const ko = paths.filter((p) => !isEnglish(p))
const titles = new Set()
async function check(path) {
  const s = await get(path)
  assert.ok(s.includes('<html lang="en"'), path + ' html lang')
  const title = s.match(/<title>([^<]+)<\/title>/)?.[1]
  assert.ok(title && !titles.has(title), path + ' duplicate or missing title')
  titles.add(title)
  assert.ok(s.includes('<h1'), path + ' missing heading')
  assert.equal(new URL(s.match(/<link rel="canonical" href="([^"]+)"/)?.[1]).pathname, path)
  for (const lang of ['en', 'ko']) {
    const href = s.match(new RegExp('<link rel="alternate" hreflang="' + lang + '" href="([^"]+)"', 'i'))?.[1]
    assert.equal(new URL(href).pathname, localPath(path, lang === 'en'), path + ' ' + lang)
  }
  const markup = s.replace(/<script[\s\S]*?<\/script>/g, '')
  const visible = markup.replace(/<[^>]+>/g, ' ').replaceAll('한국어', '')
  assert.ok(!/[가-힣]/.test(visible), path + ' untranslated ' + visible.match(/.{0,16}[가-힣].{0,28}/)?.[0])
  for (const [, url] of markup.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
    const target = new URL(url, base).pathname
    assert.ok(isEnglish(target) || target === localPath(path, false), path + ' → ' + url)
  }
}
const selected = ko.filter(
  (path) => !path.startsWith('/games/') || ['/games/620', '/games/108600', '/games/413150'].includes(path),
)
for (let i = 0; i < selected.length; i += 3)
  await Promise.all(selected.slice(i, i + 3).map((p) => check(localPath(p, true))))
assert.ok(titles.size >= 50)
console.log('PASS', titles.size, 'English pages, language alternates and', ko.length, 'sitemap pairs')
if (base.startsWith('https://')) {
  const draw = async (lang) =>
    JSON.parse(await get('/api/tonight?players=4&mood=' + encodeURIComponent('협동') + '&lang=' + lang))
  const [k, e] = await Promise.all([draw('ko'), draw('en')])
  assert.ok(e.total > 8 && e.catalog >= e.total && e.games.length === 8)
  assert.equal(e.total, k.total)
  assert.equal(e.catalog, k.catalog)
  const rest = JSON.parse(
    await get(
      '/api/tonight?lang=en&players=4&mood=' +
        encodeURIComponent('협동') +
        '&exclude=' +
        e.games.map((g) => g.id).join(','),
    ),
  )
  assert.ok(
    rest.games.length === 20 && rest.games.every((g) => !e.games.some((original) => original.id === g.id)),
  )
  for (const g of [...e.games, ...rest.games]) {
    assert.ok(!/[가-힣]/.test([g.mode, g.plan, g.tip, g.price].join(' ')), g.id)
  }
  console.log('PASS live draw and next page', e.total, 'matches from', e.catalog)
}
