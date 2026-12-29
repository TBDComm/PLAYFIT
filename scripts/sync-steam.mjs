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
const event = process.env.GITHUB_EVENT_NAME
if (!['push', 'schedule', 'workflow_dispatch'].includes(event))
  throw Error('Run this script via Build Games DB')
const check = event === 'workflow_dispatch' && process.env.CHECK_ONLY !== 'false'
const bootstrap = event === 'push'
if (bootstrap) {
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
if (failed) process.exitCode = 1
