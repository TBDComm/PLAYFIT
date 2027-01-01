// One-off notification for the new public directory and comparison guides.
// Preview by default. Run with --submit only once these pages are live.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
const host = 'guildeline.com'
const base = 'https://' + host
const publish = process.argv.includes('--submit')
const folder = new URL('../public/', import.meta.url)
const files = readdirSync(folder).filter((p) => /^[a-f0-9]{32}\.txt$/.test(p))
assert.equal(files.length, 1)
const key = readFileSync(new URL(files[0], folder), 'utf8').trim()
assert.equal(key + '.txt', files[0])
const keyLocation = base + '/' + files[0]
async function get(url) {
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20000) })
  assert.equal(r.status, 200, url)
  return r.text()
}
const xml = await get(base + '/sitemap.xml')
const urlList = Array.from(
  new Set(
    [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map((m) => m[1])
      .filter((url) => {
        const { origin, pathname } = new URL(url)
        return (
          origin === base &&
          url === base + pathname &&
          /^(?:\/|\/en|(?:\/en)?\/(?:games(?:\/page\/[1-9]\d*|\/(?:105600|108600|252490))?|genre|tonight))$/.test(
            pathname,
          )
        )
      }),
  ),
)
for (const lang of ['', '/en']) {
  for (const path of ['/games', '/games/page/2', '/games/252490', '/games/105600', '/games/108600']) {
    assert.ok(urlList.includes(base + lang + path), 'New sitemap is not live yet: ' + lang + path)
  }
}
assert.ok(urlList.length <= 10000)
assert.equal((await get(keyLocation)).trim(), key)
console.log('Verified public key and', urlList.length, 'updated URLs', urlList.slice(0, 6))
if (publish) {
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host, key, keyLocation, urlList }),
    signal: AbortSignal.timeout(30000),
  })
  console.log('IndexNow status', res.status, (await res.text()).slice(0, 250))
  assert.ok(res.status === 200 || res.status === 202)
}
