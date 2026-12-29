import { serviceSupabase as db } from '@/lib/supabase'
import { browseSteam, steamTags, usable, gameTags } from '@/lib/steam-browse'

import { indexGame, type IndexedGame } from '@/lib/party-finder'
import { picks } from '@/lib/tonight'

const guides = new Map(picks.map((g) => [g.id, g]))
const batchSize = 100
type Lane = 'changed' | 'rotation'
type Entry = { appid: number; name: string; last_modified?: number }

async function page(after: number, since: number) {
  const key = process.env.STEAM_API_KEY
  if (!key) throw Error('Steam key unavailable')
  const url = new URL('https://api.steampowered.com/IStoreService/GetAppList/v1/')
  url.searchParams.set('key', key)
  url.searchParams.set(
    'input_json',
    JSON.stringify({
      include_games: true,
      include_dlc: false,
      include_software: false,
      include_videos: false,
      include_hardware: false,
      last_appid: after,
      max_results: batchSize,
      ...(since ? { if_modified_since: since } : {}),
    }),
  )
  const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8500), redirect: 'manual' })
  if (!res.ok) throw Error('Steam list unavailable ' + res.status)
  const result = (await res.json()).response
  if (!result || typeof result !== 'object') throw Error('Invalid Steam list')
  const apps: Entry[] = result.apps ?? []
  if (
    !Array.isArray(apps) ||
    apps.length > batchSize ||
    apps.some((g, i) => !Number.isSafeInteger(g.appid) || g.appid <= (i ? apps[i - 1].appid : after))
  )
    throw Error('Invalid page')
  if (!apps.length && (!after || result.have_more_results)) throw Error('Unexpected empty Steam page')
  return { apps, more: !!result.have_more_results || apps.length === batchSize }
}

// The workflow serializes these calls. Persist the cursor only after upsert,
// so retrying an interrupted page cannot skip games or erase missing fields.
export async function syncPage(lane: Lane, checkOnly = false) {
  const { data: state, error } = await db.from('steam_catalog_cursor').select('*').eq('lane', lane).single()
  if (error || !state) throw Error('Missing catalog state')
  const now = Math.floor(Date.now() / 1000)
  const start = state.scan_start || now
  const since = lane === 'changed' ? state.since_time || start - 36 * 3600 : 0
  const { apps, more } = await page(state.after_id, since)
  const [items, dict] = await Promise.all([
    browseSteam(
      apps.map((g) => g.appid),
      true,
    ),
    steamTags(),
  ])
  if (items.length && !items.some((g) => g.success === 1)) throw Error('No Steam details')
  const timestamp = new Date().toISOString()
  const records = items
    .filter(usable)
    .map((g) => ({
      appid: String(g.id),
      name: g.name!.trim().slice(0, 500),
      tags: gameTags(g, dict),
      updated_at: timestamp,
    }))
    .filter((g) => Object.keys(g.tags).length > 0)
  // Use the same validated Steam response for both indexes. Tag-only
  // "multiplayer" on single-player games must not qualify them for a draw.
  const multiplayer = items
    .filter(usable)
    .map((g) => indexGame(g, '', guides.get(g.id)))
    .filter((g): g is IndexedGame => !!g)
  const names = await browseSteam(
    multiplayer.map((g) => g.id),
    false,
    'korean',
  )
  for (const game of multiplayer) {
    const title = names.find((item) => item.id === game.id && usable(item))?.name?.trim()
    if (title && title !== game.title) {
      game.alias = game.title
      game.title = title.slice(0, 500)
    }
  }
  const summary = {
    lane,
    scanned: apps.length,
    tagged: records.length,
    multiplayer: multiplayer.length,
    more,
    checkOnly,
  }
  if (checkOnly) return summary
  if (records.length) {
    // Keep genre lists, Metacritic and regional price timestamps independent.
    const { error } = await db
      .from('games_cache')
      .upsert(records, { onConflict: 'appid', defaultToNull: false })
    if (error) throw Error('Catalog write failed')
  }
  // Only advance after both writes succeed. A failed page can be replayed.
  const seen = items.filter((g) => g.success === 1).map((g) => g.id)
  if (seen.length) {
    const { error } = await db.rpc('refresh_tonight_games', { p_seen: seen, p_games: multiplayer })
    if (error) throw Error('Catalog write failed')
  }
  const { data: updated, error: progressError } = await db
    .from('steam_catalog_cursor')
    .update({
      after_id: more ? apps[apps.length - 1].appid : 0,
      since_time: lane === 'changed' && !more ? start - 300 : since,
      scan_start: more ? start : 0,
      processed: state.processed + apps.length,
      written: state.written + records.length,
      updated_at: timestamp,
      ...(!more ? { completed_at: timestamp } : {}),
    })
    .eq('lane', lane)
    .eq('processed', state.processed)
    .select('lane')
    .single()
  if (progressError || !updated) throw Error('Catalog progress conflict')
  return summary
}
