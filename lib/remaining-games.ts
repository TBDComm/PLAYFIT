import type { SupabaseClient } from '@supabase/supabase-js'
import type { IndexedGame, Title } from './party-finder'

export const remainingSize = 20
export type RemainingPage = { games: Title[]; page: number; total: number; fallback: boolean }

// PostgREST's "or" expression is its own grammar. Quote each operand, and
// escape regex syntax as well so even a literal *, comma or % stays literal.
export function literalTitleFilter(q: string) {
  const literal = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = '"' + literal.replace(/["\\]/g, '\\$&') + '"'
  const exactId = /^[1-9]\d{0,9}$/.test(q) && Number(q) <= 4294967295 ? ',id.eq.' + q : ''
  return 'title.imatch.' + pattern + ',alias.imatch.' + pattern + exactId
}

export async function remainingGames(
  db: SupabaseClient,
  filters: {
    p_players: number
    p_minutes: number
    p_free: boolean
    p_strict: boolean
    p_mood: string
    p_query: string
  },
  drawn: number[],
  page: number,
  order: string,
) {
  // Mirror draw_tonight_games, excluding the original draw, not the user's
  // editable voting shortlist. Filter and sort BEFORE requesting a range.
  const {
    p_players: players,
    p_minutes: minutes,
    p_free: free,
    p_strict: strict,
    p_mood: mood,
    p_query: q,
  } = filters
  const query = db
    .from('tonight_games')
    .select('id,title,minimum,maximum,source,minutes,free,coop,pvp,relax,channel', { count: 'exact' })
    .not('id', 'in', '(' + drawn.join(',') + ')')
    .lte('minutes', minutes)
  if (players) {
    if (strict) query.lte('minimum', players).gte('maximum', players)
    else query.or('minimum.is.null,and(minimum.lte.' + players + ',maximum.gte.' + players + ')')
  }
  if (free) query.eq('free', true)
  if (mood) query.eq(mood === '협동' ? 'coop' : mood === '대결' ? 'pvp' : 'relax', true)
  if (q) query.or(literalTitleFilter(q))
  if (order === 'title') query.order('title', { ascending: true })
  // AppID is unique even for two titles that compare equal.
  const start = (page - 1) * remainingSize
  const { data, error, count } = await query
    .order('id', { ascending: order !== 'recent' })
    .range(start, start + remainingSize - 1)
  if (error || count === null || !data) throw Error('List unavailable')
  return { games: data as IndexedGame[], total: count }
}
