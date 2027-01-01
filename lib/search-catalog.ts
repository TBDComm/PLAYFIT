import { cache } from 'react'
import { serviceSupabase as db } from './supabase'
import snapshot from './search-index.generated.json'
import { genreNames, genreSlug, featured } from './discovery'

export type GameRow = {
  appid: string
  name: string
  tags: Record<string, number> | null
  genres: string[] | null
}
type Index = {
  ids: string[]
  genres: Record<string, { ids: string[]; count: number }>
  pool: Record<string, GameRow>
  lists: Record<string, string[]>
}
type Boards = Record<string, { count: number; games: GameRow[] }>
const { ids, genres, pool, lists, stamp } = snapshot as unknown as Index & { stamp: string }
const backupBoards = Object.fromEntries(
  Object.entries(genres).map(([genre, row]) => [
    genre,
    {
      count: row.count,
      games: row.ids.map((id) => pool[id]),
    },
  ]),
)
type Part = { part: string; payload: unknown; refreshed_at: string }
async function readParts(keys: string[]): Promise<Part[]> {
  // One SELECT observes exactly one generation, even during a refresh.
  const { data, error } = await db
    .from('search_catalog_parts')
    .select('part,payload,refreshed_at')
    .in('part', keys)
    .abortSignal(AbortSignal.timeout(3500))
  if (error) console.warn('Search backup in use', error.code)
  return data || []
}
function categoryRows(boards: Boards, en = false) {
  return Object.entries(boards)
    .map(([genre, board]) => ({
      name: en ? genre : genreNames[genre],
      slug: genreSlug(genre),
      ...board,
    }))
    .sort((a, b) => b.count - a.count)
}
export const getCategories = cache(async (en = false) => {
  const [row] = await readParts(['genres'])
  return categoryRows((row?.payload as Boards) || backupBoards, en)
})
function orderedIds(daily: string[]) {
  return [...new Set([...featured.keys(), ...daily])]
}
// Reuse only public identifiers inside a warm edge worker. Keep the sitemap
// uncached for verification immediately after the daily catalog refresh.
let directory: { ids: string[]; expires: number } | undefined
export const searchIds = cache(async () => {
  if (directory && Date.now() < directory.expires) return directory.ids
  const [part] = await readParts(['ids'])
  if (!Array.isArray(part?.payload) || !part.payload.length) return directory?.ids ?? orderedIds(ids)
  directory = { ids: orderedIds(part.payload), expires: Date.now() + 120000 }
  return directory.ids
})
export async function sitemapCatalog() {
  const parts = await readParts(['ids', 'genres'])
  const gameIds = parts.find((row) => row.part === 'ids')
  const boards = parts.find((row) => row.part === 'genres')
  const live =
    gameIds &&
    boards &&
    gameIds.refreshed_at === boards.refreshed_at &&
    Array.isArray(gameIds.payload) &&
    gameIds.payload.length > 0
  return {
    source: live ? 'daily' : 'backup',
    refreshedAt: live ? gameIds.refreshed_at : stamp,
    searchIds: orderedIds(live ? (gameIds.payload as string[]) : ids),
    categories: categoryRows(live ? (boards.payload as Boards) : backupBoards),
  }
}
export function topTags(tags: GameRow['tags'], limit = 12) {
  return Object.entries(tags || {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag]) => tag)
}
// Normalize both sides so a popular title cannot win on raw vote volume.
// Give generic labels less influence than specific mechanics and settings.
function vector(tags: GameRow['tags']) {
  const values = topTags(tags).map((tag) => {
    const generic =
      /^(Action|Indie|Casual|Adventure|Multiplayer|Singleplayer|Free to Play|Early Access)$/i.test(tag)
    return [tag, Math.sqrt(tags![tag]) * (generic ? 0.4 : 1)] as const
  })
  const norm = Math.hypot(...values.map(([, v]) => v)) || 1
  return new Map(values.map(([tag, value]) => [tag, value / norm]))
}
export async function compareGames(game: GameRow) {
  const weights = vector(game.tags)
  if (!weights.size) return []
  const tags = [...weights.keys()]
  const parts = await readParts(tags.map((t) => 'tag:' + t))
  const rows = parts.length
    ? parts.flatMap((row) => row.payload as GameRow[])
    : tags.flatMap((tag) => (Object.hasOwn(lists, tag) ? lists[tag] : []).map((id) => pool[id]))
  const candidates = new Map(rows.map((other) => [other.appid, other]))
  candidates.delete(game.appid)
  const ranked = [...candidates]
    .map(([id, other]) => {
      const profile = vector(other.tags)
      const shared = [...weights.keys()].filter((t) => profile.has(t))
      const value = (t: string) => weights.get(t)! * profile.get(t)!
      return {
        appid: id,
        name: other.name,
        reasons: shared.sort((a, b) => value(b) - value(a)).slice(0, 3),
        different: [...profile.keys()]
          .filter(
            (t) =>
              !weights.has(t) &&
              !/^(Indie|Action|Casual|Adventure|Singleplayer|Free to Play|Early Access|Multiplayer)$/i.test(
                t,
              ),
          )
          .slice(0, 2),
        score: shared.reduce((sum, t) => sum + value(t), 0),
      }
    })
    .filter((g) => g.reasons.length >= 2 && g.score >= 0.14)
    .sort((a, b) => b.score - a.score || +a.appid - +b.appid)
  return ranked.slice(0, 10)
}
export function cachedGame(id: string): GameRow | null {
  const note = featured.get(id)
  return pool[id] ?? (note ? { appid: id, name: note.title, tags: null, genres: null } : null)
}
