// Server-side only. All fields are optional because unavailable games may
// produce only an id and a failure code. No service credentials are sent here.
export type SteamItem = {
  id: number
  appid?: number
  type?: number
  success?: number
  name?: string
  visible?: boolean
  categories?: { supported_player_categoryids?: number[] }
  basic_info?: { short_description?: string }
  tagids?: number[]
  tags?: { tagid: number; weight: number }[]
  release?: { is_coming_soon?: boolean; steam_release_date?: number }
  assets?: { header?: string }
  is_free?: boolean
  best_purchase_option?: { formatted_final_price?: string; final_price_in_cents?: string }
  reviews?: { summary_filtered?: { percent_positive?: number; review_count?: number } }
}

export async function browseSteam(
  ids: number[],
  rich = true,
  language: 'english' | 'korean' = 'english',
): Promise<SteamItem[]> {
  if (!ids.length) return []
  if (ids.length > 100) throw Error('Steam item batch too large')
  const url = new URL('https://api.steampowered.com/IStoreBrowseService/GetItems/v1/')
  url.searchParams.set(
    'input_json',
    JSON.stringify({
      ids: ids.map((appid) => ({ appid })),
      context: { language, country_code: 'KR' },
      data_request: {
        include_basic_info: rich,
        include_categories: true,
        include_tag_count: 20,
        include_release: rich,
        include_assets: rich,
        include_reviews: rich,
      },
    }),
  )
  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    redirect: 'manual',
    next: { revalidate: 900 },
  })
  if (!res.ok) throw Error('Steam details unavailable ' + res.status)
  const rows: SteamItem[] = (await res.json()).response?.store_items
  if (
    !Array.isArray(rows) ||
    rows.length !== ids.length ||
    new Set(rows.map((g) => g.id)).size !== ids.length ||
    rows.some((g) => !ids.includes(g.id))
  )
    throw Error('Incomplete Steam response')
  return rows
}
export function usable(g: SteamItem) {
  return g.success === 1 && g.visible === true && g.type === 0 && g.id === g.appid && !!g.name?.trim()
}

let dictionary: { fetched: number; tags: Map<number, string> } | undefined
export async function steamTags() {
  if (dictionary && Date.now() - dictionary.fetched < 86400000) return dictionary.tags
  const res = await fetch('https://store.steampowered.com/tagdata/populartags/english', {
    signal: AbortSignal.timeout(7000),
    next: { revalidate: 86400 },
  })
  if (!res.ok) throw Error('Steam tags unavailable')
  const data: { tagid: number; name: string }[] = await res.json()
  if (!Array.isArray(data) || data.length < 100) throw Error('Invalid tag dictionary')
  const tags = new Map(data.map((t) => [t.tagid, t.name]))
  if (tags.get(3859) !== 'Multiplayer') throw Error('Unexpected tag language')
  dictionary = { tags, fetched: Date.now() }
  return tags
}

export function gameTags(g: SteamItem, dict: Map<number, string>) {
  const tags: Record<string, number> = Object.create(null)
  for (const tag of g.tags ?? []) {
    const key = dict.get(tag.tagid)
    if (key && key.length <= 150 && Number.isFinite(tag.weight) && tag.weight > 0) tags[key] = tag.weight
  }
  // Use Steam feature flags when a game has the feature but it is not a top tag.
  const flags: Record<number, string> = {
    1: 'Multiplayer',
    9: 'Co-op',
    36: 'Online PvP',
    37: 'Local Multiplayer',
    38: 'Online Co-Op',
    39: 'Local Co-Op',
    49: 'PvP',
  }
  for (const id of g.categories?.supported_player_categoryids ?? []) if (flags[id]) tags[flags[id]] ??= 1
  if (g.is_free) tags['Free to Play'] ??= 1
  return tags
}
