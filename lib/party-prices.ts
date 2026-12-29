import { getGameDetails } from '@/lib/steam'
import { getGamePriceCache, upsertGamePriceCache } from '@/lib/supabase'
import type { GameDetails } from '@/types'

export async function partyPrices(games: { appid: number; name: string }[], maxFetch: number) {
  const prices = new Map<number, GameDetails>()
  for (let i = 0; i < games.length; i += 90) {
    const batch = games.slice(i, i + 90)
    const cache = await getGamePriceCache(batch.map((g) => String(g.appid)))
    for (const game of batch) {
      const row = cache.get(String(game.appid))
      if (!row?.price_updated_at || !(Date.parse(row.price_updated_at) > Date.now() - 86400000)) continue
      if (!row.is_free && !row.price_krw) continue
      prices.set(game.appid, {
        ...game,
        is_free: row.is_free,
        price_krw: row.is_free ? 0 : row.price_krw,
        metacritic_score: row.metacritic_score ?? undefined,
      })
    }
  }
  await Promise.allSettled(
    games
      .filter((g) => !prices.has(g.appid))
      .slice(0, maxFetch)
      .map(async (g) => {
        const d = await getGameDetails(g.appid)
        if (!d || (!d.is_free && !d.price_krw)) return
        prices.set(g.appid, d)
        await upsertGamePriceCache(d.appid, d.price_krw ?? 0, d.is_free, d.metacritic_score)
      }),
  )
  return prices
}
