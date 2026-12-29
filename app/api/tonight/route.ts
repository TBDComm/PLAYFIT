import { supabase as db } from '@/lib/supabase'
import { picks } from '@/lib/tonight'
import { browseSteam, usable } from '@/lib/steam-browse'
import {
  type Batch,
  type Title,
  parseSearch,
  fromStore,
  describe,
  storeParams,
  moods,
  size,
} from '@/lib/party-finder'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const guides = new Map(picks.map((g) => [g.id, g]))
const valid = (g: Title | null): g is Title => !!g
async function store(page: number, mood: string, free: boolean, q: string): Promise<Batch> {
  const params = storeParams(page, mood, free, q)
  const res = await fetch('https://store.steampowered.com/search/results/?' + params, {
    signal: AbortSignal.timeout(6500),
    next: { revalidate: 600 },
  })
  if (!res.ok) throw Error('Store search unavailable')
  const data = await res.json()
  if (!data.success || typeof data.results_html !== 'string' || !Number.isSafeInteger(data.total_count))
    throw Error('Unexpected search result')
  const titles = parseSearch(data.results_html)
  if (!titles.size && data.total_count > (page - 1) * size) throw Error('Unrecognized catalog rows')
  const rows = await browseSteam([...titles.keys()])
  const games = rows
    .filter((g) => usable(g) && !g.release?.is_coming_soon)
    .map((g) => describe(fromStore(g, titles.get(g.id) ?? ''), mood, free, guides.get(g.id)))
    .filter(valid)
  if (rows.length && !rows.some(usable)) throw Error('No visible items')
  return { games, total: data.total_count, more: page * size < data.total_count, page, fallback: false }
}
async function cached(page: number, mood: string, free: boolean, q: string): Promise<Batch> {
  const keys =
    mood === '협동'
      ? ['Co-op', 'Online Co-Op', 'Local Co-Op', 'Co-op Campaign']
      : mood === '대결'
        ? ['PvP', 'Online PvP']
        : [
            'Multiplayer',
            'Co-op',
            'PvP',
            'Online Co-Op',
            'Online PvP',
            'Local Co-Op',
            'Massively Multiplayer',
            'Local Multiplayer',
            'MMORPG',
          ]
  const filter = (names: string[]) => names.map((t) => 'tags->' + t + '.not.is.null').join(',')
  const query = db
    .from('games_cache')
    .select('appid,name,tags,is_free,price_updated_at', { count: 'exact' })
    .or(filter(keys))
  if (q) query.ilike('name', '%' + q.replace(/[%_\\]/g, '\\$&') + '%')
  if (free) query.or('is_free.eq.true,tags->Free to Play.not.is.null')
  if (mood === '느긋하게') query.or(filter(['Relaxing', 'Cozy']))
  const { data, error, count } = await query.order('appid').range((page - 1) * size, page * size - 1)
  if (error || !data || count === null) throw Error('Cache unavailable')
  const games = data
    .map((g) => {
      const names = Object.keys(g.tags ?? {}),
        id = Number(g.appid)
      const recent = g.price_updated_at && Date.parse(g.price_updated_at) > Date.now() - 86400000
      const game = describe(
        {
          id,
          title: g.name,
          categories: [],
          names,
          free: recent ? g.is_free : names.includes('Free to Play'),
        },
        mood,
        free,
        guides.get(id),
      )
      if (game?.free && !recent) game.price = '무료 태그 · 확인 필요'
      return game
    })
    .filter(valid)
  return { games, total: count, page, more: page * size < count, fallback: true }
}
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const page = Number(params.get('page') ?? 1),
    mood = params.get('mood') ?? '',
    price = params.get('free') ?? '0',
    q = (params.get('q') ?? '').trim()
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 5000 ||
    !moods.includes(mood) ||
    !['0', '1'].includes(price) ||
    q.length > 80
  )
    return Response.json({ error: '검색 조건을 확인해 주세요.' }, { status: 400 })
  const args = [page, mood, price === '1', q] as const
  try {
    const result = await store(...args).catch(() => cached(...args))
    return Response.json(result, {
      headers: {
        'Cache-Control': result.fallback
          ? 'private, no-store'
          : 'public, max-age=120, s-maxage=600, stale-while-revalidate=120',
      },
    })
  } catch {
    return Response.json(
      { error: '지금 Steam 목록을 읽지 못했어요. 잠시 후 다시 시도해 주세요.' },
      { status: 503 },
    )
  }
}
