import { createClient } from '@supabase/supabase-js'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

type Game = { id: number; title: string; image?: string; tags?: string[] }
type Row = { appid: string; name: string; tags: Record<string, number> | null }
type Hit = { name: string; logo: string }

// Bound the entire body read as well as the connection. Some upstreams send
// response headers and then stop sending bytes.
async function limited<T>(request: PromiseLike<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('Catalog timeout')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
const genres = ['all', 'multi', 'coop', 'free']
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const en = params.get('lang') === 'en'
  const q = (params.get('q') || '').trim()
  const mode = params.get('mode') || 'all'
  const page = Number(params.get('page') || 1)
  if (!genres.includes(mode) || !Number.isInteger(page) || page < 1 || page > 10000 || q.length > 100)
    return Response.json({ error: '검색 조건을 확인해 주세요.' }, { status: 400 })

  const query = new URLSearchParams({
    category1: '998',
    json: '1',
    cc: 'kr',
    l: en ? 'english' : 'korean',
    page: String(page),
  })
  if (q) query.set('term', q)
  if (mode === 'multi') query.set('category3', '1')
  if (mode === 'coop') query.set('category3', '9')
  if (mode === 'free') query.set('maxprice', 'free')
  let hits: Hit[] | null = null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  try {
    const res = await limited(
      fetch('https://store.steampowered.com/search/results/?' + query, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Accept-Language': en ? 'en-US,en;q=0.9' : 'ko-KR,ko;q=0.9,en;q=0.7',
        },
      }),
      4200,
    )
    if (res.ok) {
      const data = (await limited(res.json(), 1800)) as { items?: Hit[] }
      if (Array.isArray(data.items)) hits = data.items
    }
  } catch {
    /* Try the existing Guildeline tag cache below. */
  } finally {
    clearTimeout(timer)
  }
  const games = new Map<number, Game>()
  for (const item of hits ?? []) {
    const match = item.logo?.match(
      /^https:\/\/[\w.-]+\.steamstatic\.com\/(?:store_item_assets\/)?steam\/apps\/(\d+)\//,
    )
    if (match && item.name) games.set(+match[1], { id: +match[1], title: item.name, image: item.logo })
  }
  if (!games.size && q && mode === 'all' && page === 1) {
    const term = new URLSearchParams({ term: q, l: en ? 'english' : 'korean', cc: 'kr' })
    try {
      const res = await limited(
        fetch('https://store.steampowered.com/api/storesearch/?' + term, {
          signal: AbortSignal.timeout(2500),
        }),
        2700,
      )
      if (res.ok) {
        const data = (await limited(res.json(), 1600)) as {
          items?: { type: string; name: string; id: number }[]
        }
        for (const g of data.items ?? []) {
          if (g.type === 'app' && Number.isSafeInteger(g.id) && g.name)
            games.set(g.id, { id: g.id, title: g.name })
        }
        if (games.size) hits = []
      }
    } catch {
      /* Public title index and search DB also support lookups. */
    }
  }
  let fallback = false
  let more = (hits?.length ?? 0) >= 25
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    const table = () => db.from('games_cache').select('appid,name,tags')
    const useDb = hits === null || (page === 1 && !games.size && !!q)
    const search = table()
    if (q) search.ilike('name', '%' + q.replace(/[%_\\]/g, '\\$&') + '%')
    if (mode === 'multi') search.not('tags->Multiplayer', 'is', null)
    if (mode === 'coop') search.not('tags->Co-op', 'is', null)
    if (mode === 'free') search.eq('is_free', true)
    const fields = useDb
      ? search
          .order('metacritic_score', { ascending: false, nullsFirst: false })
          .order('appid')
          .range((page - 1) * 25, page * 25)
      : games.size
        ? table().in('appid', [...games.keys()].map(String))
        : null
    if (fields) {
      const { data, error } = await limited(fields.abortSignal(AbortSignal.timeout(3000)), 3200)
      if (!error && data) {
        if (useDb) {
          fallback = true
          more = data.length > 25
        }
        for (const row of (data as Row[]).slice(0, 25)) {
          const id = Number(row.appid)
          const g = games.get(id) ?? { id, title: row.name.trim() }
          g.tags = Object.entries(row.tags ?? {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([t]) => t)
          games.set(id, g)
        }
      }
    }
  } catch {
    /* Missing tags don't disqualify a Steam game. */
  }
  if (hits === null && !fallback)
    return Response.json(
      { error: 'Steam에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 503 },
    )
  const items = [...games.values()]
  return Response.json(
    { items, more: more && items.length > 0, fallback },
    {
      headers: { 'Cache-Control': 'public, max-age=120, s-maxage=900, stale-while-revalidate=3600' },
    },
  )
}
