import env from '@next/env'
import { createClient } from '@supabase/supabase-js'
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

env.loadEnvConfig(process.cwd())
// Keyset pagination avoids Supabase's row cap and drifting offsets during a sync.
// Only public game metadata is consumed. Fail a partial build rather than publishing a truncated sitemap.
async function readCatalog(mode = 'tags') {
  const multi = mode === 'multiplayer'
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    multi ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  )
  const rows = []
  let cursor = multi ? '0' : ''
  for (;;) {
    for (let attempt = 1; ; attempt++) {
      const request = multi
        ? db.from('tonight_games').select('id').gt('id', cursor).order('id')
        : db
            .from('games_cache')
            .select('appid,name,tags,genres')
            .gt('appid', cursor)
            .not('tags', 'is', null)
            .neq('tags', '{}')
            .order('appid')
      const { data, error } = await request.limit(1000).abortSignal(AbortSignal.timeout(20000))
      if (error) {
        if (attempt === 3) throw new Error('Could not read complete public Steam catalog: ' + error.code)
        await delay(attempt * 1000)
        continue
      }
      if (!data.length) return rows
      const next = multi ? data.at(-1).id : data.at(-1).appid
      if (!next || cursor === next) throw new Error('Catalog cursor failed to advance')
      rows.push(...data)
      cursor = next
      break
    }
  }
}

// A tag must actually distinguish games. Exclude software, non-game media
// and adult-only categories from public discovery, not from Steam search.
const multiplayer =
  /^(multi-?player|(?:online |local |split screen )?co-op|local multiplayer|online pvp|massively multiplayer|mmorpg)$/i
const excluded =
  /^(sexual content|hentai|nsfw|adult only|software|utilities|video production|audio production|animation & modeling|design & illustration|game development|photo editing|web publishing|software training|movie|accounting)$/i
const genreList = [
  'Action',
  'Adventure',
  'Casual',
  'Indie',
  'Massively Multiplayer',
  'Racing',
  'RPG',
  'Simulation',
  'Sports',
  'Strategy',
  'Free to Play',
  'Early Access',
]
const byGenre = new Map(genreList.map((g) => [g.toLowerCase(), g]))
function buildIndex(rows) {
  const tagLists = new Map(),
    catalog = [],
    genres = {}
  for (const { appid, name, tags, genres: categories } of rows) {
    if (!/^[1-9]\d{0,9}$/.test(appid) || !name?.trim() || !tags) continue
    const entries = Object.entries(tags)
      .filter(([, v]) => Number.isFinite(v) && v > 0)
      .sort((a, b) => b[1] - a[1])
    const labels = categories || []
    if (
      !entries.some(([tag]) => multiplayer.test(tag)) ||
      labels.some((g) => excluded.test(g)) ||
      entries.some(([tag]) => excluded.test(tag))
    )
      continue
    const votes = entries.reduce((s, [, v]) => s + v, 0)
    // Minimum evidence for tag-based comparisons. This does not filter live draws.
    const multiWeight = Math.max(...entries.filter(([tag]) => multiplayer.test(tag)).map(([, v]) => v))
    if (entries.length < 8 || votes < 300 || multiWeight < Math.max(10, entries[0][1] * 0.12)) continue
    const game = {
      appid,
      name,
      tags: Object.fromEntries(entries.slice(0, 12)),
      genres: [...new Set(labels.map((g) => byGenre.get(g.toLowerCase())).filter(Boolean))],
    }
    catalog.push({ game, votes, relevance: Math.log1p(votes) * Math.sqrt(multiWeight / entries[0][1]) })
    for (const [tag, weight] of entries.slice(0, 12)) {
      if (!tagLists.has(tag)) tagLists.set(tag, [])
      tagLists.get(tag).push({ game, score: (weight / entries[0][1]) * Math.log1p(votes) })
    }
  }
  catalog.sort((a, b) => b.relevance - a.relevance || Number(a.game.appid) - Number(b.game.appid))
  const pool = {}
  for (const { game } of catalog) {
    for (const genre of game.genres) {
      const group = (genres[genre] ??= { count: 0, ids: [] })
      group.count++
      if (group.ids.length < 20) {
        group.ids.push(game.appid)
        pool[game.appid] = game
      }
    }
  }
  // Small inverted index for edge workers. Every eligible game competes
  // for every one of its strongest tags, irrespective of Steam ID.
  const lists = Object.fromEntries(
    [...tagLists].map(([tag, items]) => {
      const leaders = items
        .sort((a, b) => b.score - a.score || Number(a.game.appid) - Number(b.game.appid))
        .slice(0, 18)
      for (const { game } of leaders) pool[game.appid] = game
      return [tag, leaders.map((row) => row.game.appid)]
    }),
  )
  const ids = catalog.map(({ game }) => game.appid)
  return { ids, genres, lists, pool }
}

const output = 'lib/search-index.generated.json'
if (process.argv.includes('--dev')) {
  try {
    await readFile(output)
    process.exit(0)
  } catch {
    /* first local run */
  }
}
const rows =
  process.argv[2] === '--fixture' ? JSON.parse(await readFile(process.argv[3], 'utf8')) : await readCatalog()
// A multiplayer tag alone can be misleading (mods, delisted releases).
// In Pages, intersect with Steam's daily multiplayer feed. Read IDs only,
// never ship the service client, build key or any user data to the browser.
const available =
  process.argv[2] === '--fixture' && process.argv[4]
    ? JSON.parse(await readFile(process.argv[4], 'utf8'))
    : process.env.SUPABASE_SERVICE_ROLE_KEY && process.argv[2] !== '--fixture'
      ? (await readCatalog('multiplayer')).map((row) => String(row.id))
      : null
const allowed = available && new Set(available)
const index = buildIndex(allowed ? rows.filter((game) => allowed.has(game.appid)) : rows)
console.log(
  'Steam search data:',
  rows.length,
  'tagged,',
  index.ids.length,
  'multiplayer,',
  Object.keys(index.pool).length,
  'representatives',
)
if (!index.ids.length || !index.genres.Action) throw Error('Empty or incomplete Steam index')
await writeFile(output, JSON.stringify(index))
