import { serviceSupabase as db } from '@/lib/supabase'
import { picks } from '@/lib/tonight'

export async function gameName(id: string): Promise<string | null> {
  const known = picks.find((game) => game.id === Number(id))
  if (known) return known.title
  const { data } = await db.from('games_cache').select('name').eq('appid', id).maybeSingle()
  if (data?.name) return String(data.name).trim().slice(0, 300)
  const { data: multiplayer } = await db.from('tonight_games').select('title').eq('id', id).maybeSingle()
  if (multiplayer?.title) return String(multiplayer.title).trim().slice(0, 300)
  try {
    const res = await fetch(
      'https://store.steampowered.com/api/appdetails?appids=' + id + '&l=korean&cc=kr',
      { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } },
    )
    if (!res.ok) return null
    const game = (await res.json())[id]?.data
    if (game?.type === 'game' && typeof game.name === 'string') return game.name.trim().slice(0, 300)
  } catch {
    /* the Steam store may be temporarily unavailable */
  }
  return null
}
