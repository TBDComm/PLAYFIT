import { plans } from '@/lib/english-guides'
import { serviceSupabase as db } from '@/lib/supabase'
import { remainingGames } from '@/lib/remaining-games'
import { isAppId } from '@/lib/community'
import { picks } from '@/lib/tonight'
import { browseSteam, usable } from '@/lib/steam-browse'
import { type IndexedGame, card, moods } from '@/lib/party-finder'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const guides = new Map(picks.map((g) => [g.id, g]))
const headers = { 'Cache-Control': 'private, no-store, max-age=0' }

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const players = params.get('players') ?? '0'
  const minutes = params.get('minutes') ?? '120'
  const mood = params.get('mood') ?? ''
  const free = params.get('free') ?? '0'
  const strict = params.get('strict') ?? '1'
  const q = (params.get('q') ?? '').trim()

  const browse = params.has('exclude')
  const drawn = (params.get('exclude') ?? '').split(',')
  const page = params.get('page') ?? '1'
  const order = params.get('order') ?? 'title'
  if (
    (browse && (drawn.length !== 8 || new Set(drawn).size !== 8 || !drawn.every(isAppId))) ||
    (!browse && (params.has('page') || params.has('order'))) ||
    !/^[1-9]\d{0,5}$/.test(page) ||
    !['title', 'recent', 'oldest'].includes(order) ||
    !/^(0|[2-8])$/.test(players) ||
    !['30', '60', '120'].includes(minutes) ||
    !moods.includes(mood) ||
    !['0', '1'].includes(free) ||
    !['0', '1'].includes(strict) ||
    q.length > 80 ||
    q.includes('\0')
  )
    return Response.json({ error: '검색 조건을 확인해 주세요.' }, { status: 400, headers })
  try {
    const filters = {
      p_players: Number(players),
      p_minutes: Number(minutes),
      p_free: free === '1',
      p_strict: strict === '1',
      p_mood: mood,
      p_query: q,
    }
    let rows: IndexedGame[]
    let total: number
    let catalog: number | undefined
    if (browse) {
      const remaining = await remainingGames(db, filters, drawn.map(Number), Number(page), order)
      rows = remaining.games
      total = remaining.total
    } else {
      const { data, error } = await db.rpc('draw_tonight_games', filters)
      if (error || !data?.catalog || !Array.isArray(data.games)) throw Error('Catalog unavailable')
      rows = data.games
      total = data.total
      catalog = data.catalog
    }
    // The draw is final. A Steam failure only affects artwork and price,
    // never the candidate pool or the probability of a title being selected.
    const items = await browseSteam(rows.map((g) => g.id)).catch(() => [])
    const details = new Map(items.filter(usable).map((g) => [g.id, g]))
    const result = {
      ...(browse ? { page: Number(page) } : { catalog }),
      total,
      fallback: details.size !== rows.length,
      games: rows.map((g) =>
        card(g, details.get(g.id), guides.get(g.id), params.get('lang') === 'en', plans[g.id]),
      ),
    }
    return Response.json(result, { headers })
  } catch {
    return Response.json(
      { error: '지금 전체 게임 목록을 읽을 수 없어요. 잠시 후 다시 시도해 주세요.' },
      { status: 503, headers },
    )
  }
}
