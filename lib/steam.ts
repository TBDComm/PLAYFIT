import { cache } from 'react'
import type { PlayHistory, SteamGame, GameDetails } from '@/types'

export const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

interface OwnedGamesResult {
  playHistory: PlayHistory[]
  ownedAppIds: number[]
}

export const getOwnedGames = cache(
  async (steamId: string): Promise<OwnedGamesResult | 'PRIVATE_PROFILE' | 'INSUFFICIENT_HISTORY'> => {
    const key = process.env.STEAM_API_KEY
    const res = await fetch(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${key}&steamid=${steamId}&include_appinfo=true&include_played_free_games=true`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    )
    if (!res.ok) throw new Error(`Steam GetOwnedGames error: ${res.status}`)
    const data = (await res.json()) as { response: { games?: SteamGame[] } }
    const games = data.response?.games

    if (!games || games.length === 0) return 'PRIVATE_PROFILE'
    if (games.length < 5) return 'INSUFFICIENT_HISTORY'

    const sorted = games.sort((a, b) => b.playtime_forever - a.playtime_forever)
    return {
      playHistory: sorted.slice(0, 15).map(g => ({
        name: g.name,
        playtime_hours: Math.round((g.playtime_forever / 60) * 10) / 10,
        appid: g.appid,
      })),
      ownedAppIds: sorted.map(g => g.appid),
    }
  }
)

interface AppDetailsResponse {
  [appid: string]: {
    success: boolean
    data?: {
      name: string
      price_overview?: { final: number }
      is_free?: boolean
      metacritic?: { score: number }
      supported_languages?: string
    }
  }
}

export const getGameDetails = cache(async (appid: number): Promise<GameDetails | null> => {
  const res = await fetch(
    `https://store.steampowered.com/api/appdetails?appids=${appid}&cc=kr&l=korean`,
    { next: { revalidate: 86400 } } // Cache for 24 hours
  )
  if (!res.ok) return null  // Steam rate-limit or error — treat as missing, don't throw
  const data = (await res.json()) as AppDetailsResponse
  const entry = data[appid.toString()]
  if (!entry?.success || !entry.data) return null

  const d = entry.data
  const is_free = d.is_free ?? false
  if (!is_free && !d.price_overview) return null

  return {
    appid,
    name: d.name,
    price_krw: is_free ? 0 : Math.round(d.price_overview!.final / 100),
    is_free,
    metacritic_score: d.metacritic?.score,
  }
})

type ParsedUrl =
  | { type: 'steamid'; steamId: string }
  | { type: 'vanity'; vanity: string }
  | { type: 'invalid' }

export function parseSteamUrl(url: string): ParsedUrl {
  const profileMatch = url.match(/\/profiles\/(\d+)/)
  if (profileMatch) return { type: 'steamid', steamId: profileMatch[1] }

  const vanityMatch = url.match(/\/id\/([\w-]+)/)
  if (vanityMatch) return { type: 'vanity', vanity: vanityMatch[1] }

  return { type: 'invalid' }
}

export type LibraryGame = { appid: number; name: string; playtime_hours: number }

export const getAllLibraryGames = cache(
  async (steamId: string): Promise<LibraryGame[] | 'PRIVATE_PROFILE'> => {
    const key = process.env.STEAM_API_KEY
    const res = await fetch(
      `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${key}&steamid=${steamId}&include_appinfo=true&include_played_free_games=true`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    )
    if (!res.ok) throw new Error(`Steam GetOwnedGames error: ${res.status}`)
    const data = (await res.json()) as { response: { games?: SteamGame[] } }
    const games = data.response?.games
    if (!games || games.length === 0) return 'PRIVATE_PROFILE'
    return games
      .sort((a, b) => b.playtime_forever - a.playtime_forever)
      .map(g => ({
        appid: g.appid,
        name: g.name,
        playtime_hours: Math.round((g.playtime_forever / 60) * 10) / 10,
      }))
  }
)

export const getPlayerSummaries = cache(
  async (steamIds: string[]): Promise<Map<string, string>> => {
    if (steamIds.length === 0) return new Map()
    const key = process.env.STEAM_API_KEY
    const res = await fetch(
      `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamIds.join(',')}`,
      { next: { revalidate: 3600 } }
    )
    if (!res.ok) return new Map()
    const data = (await res.json()) as { response: { players: { steamid: string; personaname: string }[] } }
    const map = new Map<string, string>()
    for (const p of data.response?.players ?? []) {
      map.set(p.steamid, p.personaname)
    }
    return map
  }
)

export interface PopularMultiplayerGame {
  appid: number
  name: string
}

// 스팀 멀티플레이어(tag=1685) 인기순 상위 게임 목록 — appid는 logo URL에서 추출
export async function getPopularMultiplayerGames(): Promise<PopularMultiplayerGame[]> {
  try {
    const res = await fetch(
      'https://store.steampowered.com/search/results/?tags=1685&sort_by=Reviews_DESC&json=1&cc=us&start=0&count=20',
      { next: { revalidate: 86400 } }
    )
    if (!res.ok) return []
    const data = (await res.json()) as { items?: Array<{ name: string; logo: string }> }
    return (data.items ?? [])
      .map(item => {
        const match = item.logo.match(/\/apps\/(\d+)\//)
        if (!match) return null
        return { appid: Number(match[1]), name: item.name }
      })
      .filter((g): g is PopularMultiplayerGame => g !== null)
  } catch {
    return []
  }
}

export const resolveVanityUrl = cache(async (vanity: string): Promise<string | null> => {
  const key = process.env.STEAM_API_KEY
  const res = await fetch(
    `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${key}&vanityurl=${encodeURIComponent(
      vanity
    )}`,
    { next: { revalidate: 86400 } } // Cache for 24 hours
  )
  if (!res.ok) throw new Error(`Steam ResolveVanityURL error: ${res.status}`)
  const data = (await res.json()) as { response: { success: number; steamid?: string } }
  if (data.response?.success !== 1) return null
  return data.response.steamid ?? null
})
