import { createClient } from '@supabase/supabase-js'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

type Game = { id: number; title: string; image?: string; tags?: string[] }
type Row = { appid: string; name: string; tags: Record<string, number> | null }
type Hit = { name: string; logo: string }

const genres = ['all', 'multi', 'coop', 'free']
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const q = (params.get('q') || '').trim()
  const mode = params.get('mode') || 'all'
  const page = Number(params.get('page') || 1)
  if (!genres.includes(mode) || !Number.isInteger(page) || page < 1 || page > 10000 || q.length > 100)
    return Response.json({error: '검색 조건을 확인해 주세요.'}, {status: 400})

  const query = new URLSearchParams({
    category1: '998', json: '1', cc: 'kr', l: 'korean', page: String(page),
  })
  if (q) query.set('term', q)
  if (mode === 'multi') query.set('category3', '1')
  if (mode === 'coop') query.set('category3', '9')
  if (mode === 'free') query.set('maxprice', 'free')
  let hits: Hit[] | null = null
  try {
    const res = await fetch('https://store.steampowered.com/search/results/?' + query, {
      signal: AbortSignal.timeout(5500), redirect: 'error',
    })
    if (res.ok) {
      const data = await res.json() as {items?: Hit[]}
      if (Array.isArray(data.items)) hits = data.items
    }
  } catch { /* Try the existing Guildeline tag cache below. */ }
  const games = new Map<number, Game>()
  for (const item of hits ?? []) {
    const match = item.logo?.match(/^https:\/\/[\w.-]+\.steamstatic\.com\/(?:store_item_assets\/)?steam\/apps\/(\d+)\//)
    if (match && item.name) games.set(+match[1], {id: +match[1], title: item.name, image: item.logo})
  }
  let fallback = false
  let more = (hits?.length ?? 0) >= 25
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    const table = () => db.from('games_cache').select('appid,name,tags')
    const useDb = mode === 'all' && (hits === null || (page === 1 && !games.size && !!q))
    const fields = useDb
      ? table().ilike('name', '%' + q.replace(/[%_\\]/g, '\\$&') + '%')
        .order('name').order('appid').range((page - 1) * 25, page * 25)
      : games.size ? table().in('appid', [...games.keys()].map(String)) : null
    if (fields) {
      const {data, error} = await fields
      if (!error && data) {
        if (useDb) {
          fallback = true
          more = data.length > 25
        }
        for (const row of (data as Row[]).slice(0, 25)) {
          const id = Number(row.appid)
          const g = games.get(id) ?? {id, title: row.name}
          g.tags = Object.entries(row.tags ?? {}).sort((a,b) => b[1] - a[1]).slice(0,3).map(([t]) => t)
          games.set(id, g)
        }
      }
    }
  } catch { /* Missing tags don't disqualify a Steam game. */ }
  if (hits === null && !fallback)
    return Response.json({error:'Steam에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'}, {status:503})
  const items = [...games.values()]
  return Response.json({items, more: more && items.length > 0, fallback}, {
    headers: {'Cache-Control': 'public, max-age=120, s-maxage=900, stale-while-revalidate=3600'},
  })
}
