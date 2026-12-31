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
const { ids, genres, pool, lists } = snapshot as unknown as Index
export const searchIds = [...new Set([...featured.keys(), ...ids])]
export const categories = Object.entries(genres)
  .map(([genre, g]) => ({
    name: genreNames[genre],
    slug: genreSlug(genre),
    count: g.count,
    games: g.ids.map((id) => pool[id]),
  }))
  .sort((a, b) => b.count - a.count)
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
export function compareGames(game: GameRow) {
  const weights = vector(game.tags)
  const candidates = new Set(
    [...weights.keys()].flatMap((tag) => (Object.hasOwn(lists, tag) ? lists[tag] : [])),
  )
  candidates.delete(game.appid)
  const ranked = [...candidates]
    .map((id) => {
      const other = pool[id],
        profile = vector(other.tags)
      const shared = [...weights.keys()].filter((t) => profile.has(t))
      const value = (t: string) => weights.get(t)! * profile.get(t)!
      return {
        appid: id,
        name: other.name,
        reasons: shared.sort((a, b) => value(b) - value(a)).slice(0, 3),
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
