// Generate a public, game-only title index at deploy time. Never ship the key
// or rely on third-party tags to decide which games can be discovered.
import { mkdir, writeFile } from 'node:fs/promises'

async function catalogue() {
  const key = process.env.STEAM_API_KEY
  if (!key) return console.warn('Steam title index unavailable. Store search remains active.')
  const titles = new Map()
  let after = 0
  for (let n = 0; n < 40; n++) {
    const url = new URL('https://api.steampowered.com/IStoreService/GetAppList/v1/')
    url.searchParams.set('key', key)
    url.searchParams.set('input_json', JSON.stringify({
      include_games: true, include_dlc: false, include_software: false,
      include_videos: false, include_hardware: false, last_appid: after, max_results: 50000,
    }))
    const res = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
    if (!res.ok) throw Error()
    const {response} = await res.json()
    if (!Array.isArray(response?.apps)) throw Error()
    for (const {appid, name} of response.apps) {
      if (Number.isSafeInteger(appid) && appid > 0 && name?.trim()) titles.set(appid, name.trim())
    }
    if (!response.have_more_results && response.apps.length < 50000) {
      if (!titles.size) throw Error()
      const rows = [...titles.entries()]
      const target = 'public/steam-index'
      await mkdir(target, { recursive: true })
      let chunks = 0
      for (let i = 0; i < rows.length; i += 25000) {
        await writeFile(target + '/' + chunks++ + '.json', JSON.stringify(rows.slice(i, i + 25000)))
      }
      await writeFile(target + '/index.json', JSON.stringify({
        count: rows.length, chunks, date: new Date().toISOString().slice(0, 10),
      }))
      console.log('Indexed', rows.length, 'Steam games')
      return
    }
    const last = response.last_appid || response.apps.at(-1)?.appid
    if (!Number.isSafeInteger(last) || last <= after) throw Error()
    after = last
  }
  throw Error()
}

// Neither the failure details nor the request URL should enter Cloudflare logs.
await catalogue().catch(() => console.warn('Steam title index refresh failed. Store search remains active.'))
