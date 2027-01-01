// The runner has no Supabase write key or Steam key. Each request processes
// one server-selected page. The two cursors advance only after a successful write.
const endpoint = 'https://guildeline.com/api/catalog/import'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let bearer = '',
  renewAt = 0
async function identity() {
  if (bearer && Date.now() < renewAt) return bearer
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
  url.searchParams.set('audience', endpoint)
  const token = await fetch(url, {
    headers: { Authorization: 'Bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN },
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
  })
  if (!token.ok) throw Error('Identity request failed: ' + token.status)
  const { value } = await token.json()
  if (!value) throw Error('GitHub identity missing')
  bearer = value
  renewAt = Date.now() + 120000
  return bearer
}
async function page(sync, check) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const token = await identity()
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sync, check }),
      signal: AbortSignal.timeout(32000),
      redirect: 'error',
    })
    if (res.ok) {
      const data = await res.json()
      if (
        data.lane !== sync ||
        data.checkOnly !== check ||
        !Number.isInteger(data.scanned) ||
        data.scanned > 100
      )
        throw Error('Invalid response')
      // An earlier Pages deployment only refreshed tags. Wait until the
      // server also acknowledges the full-list multiplayer index.
      if (!Number.isInteger(data.multiplayer) || data.multiplayer < 0 || data.multiplayer > data.scanned)
        throw Error('Multiplayer index not deployed')
      return data
    }
    const reason = (await res.json().catch(() => ({}))).error ?? 'catalog unavailable'
    if (attempt === 3 || res.status < 500) throw Error('Sync failed (' + res.status + '): ' + reason)
    console.warn('Temporary sync error, retrying:', reason)
    await delay((/\b429\b/.test(reason) ? 65000 : 6000) * 2 ** attempt)
  }
}
// Publish only after both Steam lanes have succeeded. Preflight never mutates data.
async function searchCatalog(check, waitForDeploy = false) {
  const attempts = waitForDeploy ? 22 : 3
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const token = await identity()
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync: 'search', check }),
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
      })
      const data = res.status === 200 ? await res.json() : null
      if (
        !data?.search ||
        data.checkOnly !== check ||
        !Number.isFinite(Date.parse(data.refreshedAt)) ||
        (!check && !(Number.isInteger(data.games) && data.games > 0))
      )
        throw Error('Search unavailable')
      return data
    } catch {
      if (attempt === attempts) throw Error('Search catalog ' + (check ? 'check' : 'refresh') + ' failed')
      bearer = ''
      console.log(waitForDeploy ? 'Waiting for Pages search endpoint' : 'Retrying search catalog')
      await delay(waitForDeploy ? 30000 : 8000 * attempt)
    }
  }
}
async function verifyPublished(data) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch('https://guildeline.com/sitemap.xml', {
        signal: AbortSignal.timeout(18000),
        redirect: 'error',
        cache: 'no-store',
      })
      const version = Date.parse(res.headers.get('x-search-updated-at'))
      const xml = await res.text()
      const gameCount = (xml.match(/<loc>https:\/\/guildeline\.com\/games\/[0-9]+<\/loc>/g) || []).length
      if (
        res.ok &&
        res.headers.get('x-search-catalog') === 'daily' &&
        version === Date.parse(data.refreshedAt) &&
        gameCount > 0 &&
        gameCount >= (data.games ?? 0)
      ) {
        console.log('Verified live sitemap:', gameCount, 'game URLs at', data.refreshedAt)
        return
      }
    } catch {
      /* Retry the public read, not the database write. */
    }
    if (attempt < 3) await delay(5000)
  }
  throw Error('Live sitemap did not match the published search version')
}
const event = process.env.GITHUB_EVENT_NAME
if (!['push', 'schedule', 'workflow_dispatch'].includes(event))
  throw Error('Run this script via Build Games DB')
const check = event === 'workflow_dispatch' && process.env.CHECK_ONLY !== 'false'
const bootstrap = event === 'push'
if (bootstrap) {
  await searchCatalog(true, true)
  // Cloudflare builds the server independently of the job. Wait for the
  // authenticated probe rather than writing with an older API.
  for (let i = 0; i < 22; i++) {
    try {
      await page('rotation', true)
      break
    } catch (e) {
      if (i === 21 || !/^(Sync failed \(40[03]\)|Multiplayer index not deployed)/.test(e.message)) throw e
      console.log('Waiting for Pages')
      bearer = ''
      await delay(30000)
    }
  }
}
let failed = false
for (const lane of ['changed', 'rotation']) {
  const limit = check ? 1 : bootstrap ? 2 : lane === 'changed' ? 120 : 80
  let scanned = 0,
    written = 0,
    multiplayer = 0
  try {
    for (let i = 0; i < limit; i++) {
      const batch = await page(lane, check)
      scanned += batch.scanned
      written += batch.tagged
      multiplayer += batch.multiplayer
      if (check || !batch.more || i === limit - 1 || (i + 1) % 10 === 0)
        console.log(
          lane,
          'scanned',
          scanned,
          check ? 'preview' : 'stored',
          written,
          'multiplayer',
          multiplayer,
          'more',
          batch.more,
        )
      if (check || !batch.more) break
      await delay(1200)
    }
  } catch (e) {
    failed = true
    console.error(lane, e.message)
  }
}
if (failed) {
  console.error('Skipping search publication after an incomplete Steam sync')
  process.exitCode = 1
} else {
  const catalog = await searchCatalog(check)
  if (!check)
    console.log('Published search:', catalog.games, 'games,', catalog.genres, 'genres,', catalog.tags, 'tags')
  await verifyPublished(catalog)
}
