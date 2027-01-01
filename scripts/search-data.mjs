// Build-time safety copy only. Ranking and publication happen in the daily
// Steam sync. Never scan Steam tables here or publish an index during a build.
import { brotliDecompressSync } from 'node:zlib'
import { createClient } from '@supabase/supabase-js'
import env from '@next/env'
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

env.loadEnvConfig(process.cwd())
const output = 'lib/search-index.generated.json'
if (process.argv.includes('--dev')) {
  try {
    await readFile(output)
    process.exit(0)
  } catch {
    /* first local run */
  }
}
async function readParts() {
  if (process.argv[2] === '--offline') return null
  if (process.argv[2] === '--fixture') return JSON.parse(await readFile(process.argv[3], 'utf8'))
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { data, count, error } = await db
      .from('search_catalog_parts')
      .select('part,payload,refreshed_at', { count: 'exact' })
      .abortSignal(AbortSignal.timeout(12000))
    if (!error && data?.length && data.length === count) return data
    if (attempt < 2) await delay(1000 * attempt)
  }
  return null
}
const rows = await readParts()
// A temporary database outage must not block deploying its recovery.
if (!rows) {
  const fallback = JSON.parse(
    brotliDecompressSync(await readFile('scripts/search-recovery.json.br')).toString(),
  )
  if (
    !fallback.ids?.length ||
    !fallback.genres?.Action ||
    !fallback.pool ||
    !fallback.lists ||
    !fallback.stamp
  )
    throw Error('Missing recovery copy')
  await writeFile(output, JSON.stringify(fallback))
  console.warn(
    'Database unavailable. Using last verified public search snapshot',
    fallback.stamp,
    fallback.ids.length,
  )
  process.exit(0)
}
const stamp = rows[0]?.refreshed_at
if (!stamp || !rows.every((row) => row.refreshed_at === stamp)) throw Error('Mixed search backup')
const ids = rows.find((r) => r.part === 'ids')?.payload
const boards = rows.find((r) => r.part === 'genres')?.payload
const pool = {},
  lists = Object.create(null),
  genres = {}
function add(games) {
  return games.map((game) => {
    pool[game.appid] = game
    return game.appid
  })
}
for (const [genre, board] of Object.entries(boards || {}))
  genres[genre] = { count: board.count, ids: add(board.games) }
for (const row of rows) if (row.part.startsWith('tag:')) lists[row.part.slice(4)] = add(row.payload)
if (!ids?.length || !genres.Action || !Object.keys(lists).length) throw Error('Incomplete search backup')
await writeFile(output, JSON.stringify({ ids, genres, lists, pool, stamp }))
console.log('Saved search backup', stamp, ids.length, 'games')
