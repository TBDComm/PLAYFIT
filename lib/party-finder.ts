import type { PickGame } from './tonight'
import type { SteamItem } from './steam-browse'

export const moods = ['', '협동', '대결', '느긋하게']
export type Title = {
  id: number
  title: string
  image?: string
  range?: [number, number]
  source?: 'guide' | 'store' | 'local'
  price: string
  free: boolean
  mode: string
  minutes: number
  tip: string
  plan: string
  reviews?: number
  positive?: number
}
export type Batch = { games: Title[]; total: number; catalog: number; fallback: boolean }

// The Steam store exposes multiplayer modes, but there's no universal
// party-size field. Only parse explicit player counts, never e.g. "teams of
// 3" or a server capacity as a promised party size.
export function playerRange(description: string): [number, number] | undefined {
  const words = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
  ]
  const s = description
    .toLowerCase()
    .replace(/[–—−]/g, '-')
    .replace(/\b[a-z]+\b/g, (word) => (words.includes(word) ? String(words.indexOf(word)) : word))
  const range = s.match(/\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})[ -]+(?:online |local )?(?:players?|people)\b/)
  if (range && +range[1] > 0 && +range[1] <= +range[2] && +range[2] >= 2)
    return [Math.max(2, +range[1]), +range[2]]
  const max = s.match(/\bup\s*to (\d{1,2})[ -]+(?:online |local )?(?:players?|people)\b/)
  if (max && +max[1] >= 2 && +max[1] <= 32) return [2, +max[1]]
  const friends = s.match(
    /\b(?:you (?:and |plus )?|with |invite |bring |grab )up to (\d{1,2}) (?:other )?friends?\b/,
  )
  if (friends && +friends[1] > 0 && +friends[1] < 16) return [2, +friends[1] + 1]
  const exact = s.match(
    /\b([2-8])(?:-player\b| player (?:co-?op|local|online|multiplayer)\b| players? only\b)/,
  )
  if (exact && !/\b(?:teams? of|per team|per side|versus|vs\.?)\b/.test(s)) return [+exact[1], +exact[1]]
  if (/\b(?:for |a |only )2[ -](?:players?|people)\b/.test(s) && !/\b[3-9][ -]players?/.test(s)) return [2, 2]
  return
}
export const tags: Record<number, string> = {
  1654: 'Relaxing',
  97376: 'Cozy',
  1773: 'Arcade',
  7178: 'Party Game',
  4234: 'Short',
  1775: 'PvP',
  3878: 'Competitive',
  5711: 'Team-Based',
  1685: 'Co-op',
  3843: 'Online Co-Op',
  3841: 'Local Co-Op',
  4840: '4 Player Local',
  7368: 'Local Multiplayer',
  3859: 'Multiplayer',
  128: 'Massively Multiplayer',
  1754: 'MMORPG',
  597: 'Casual',
  1662: 'Survival',
  1695: 'Open World',
  1663: 'FPS',
  19: 'Action',
  122: 'RPG',
  492: 'Indie',
  21: 'Adventure',
  9: 'Strategy',
  699: 'Racing',
  113: 'Free to Play',
  10816: 'Split Screen',
  21978: 'VR',
  4004: 'Retro',
  1625: 'Platformer',
  1664: 'Puzzle',
  599: 'Simulation',
  701: 'Sports',
  1710: 'Surreal',
  1742: 'Story Rich',
}
const labels: Record<string, string> = {
  Arcade: '아케이드',
  Short: '짧은 플레이',
  'Party Game': '파티 게임',
  Competitive: '경쟁',
  'Team-Based': '팀 기반',
  Cozy: '아늑한 분위기',
  Relaxing: '힐링',
  Survival: '생존',
  'Open World': '오픈 월드',
  FPS: 'FPS',
  RPG: 'RPG',
  Adventure: '어드벤처',
  Action: '액션',
  Strategy: '전략',
  Casual: '캐주얼',
  Puzzle: '퍼즐',
  Simulation: '시뮬레이션',
  Platformer: '플랫포머',
  Sports: '스포츠',
  Racing: '레이싱',
  MMORPG: 'MMORPG',
}
export type Facts = {
  id: number
  title: string
  categories: number[]
  names: string[]
  image?: string
  description?: string
  positive?: number
  reviews?: number
  free: boolean
  price?: string
}
export function fromStore(g: SteamItem, localName: string): Facts {
  const rating = g.reviews?.summary_filtered
  const header = g.assets?.header
  const price = g.best_purchase_option?.formatted_final_price
  return {
    id: g.id,
    title: localName || g.name || '',
    categories: g.categories?.supported_player_categoryids ?? [],
    names: (g.tagids ?? []).map((id) => tags[id]).filter(Boolean),
    description: g.basic_info?.short_description,
    free: g.is_free === true,
    price: price?.startsWith('₩') ? price : undefined,
    reviews: rating?.review_count,
    positive: rating?.percent_positive,
    image:
      header && /^[\w/.-]+\.jpg$/.test(header)
        ? 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + g.id + '/' + header
        : undefined,
  }
}
export type IndexedGame = {
  id: number
  title: string
  alias: string | null
  minimum: number | null
  maximum: number | null
  source: Title['source'] | null
  minutes: number
  free: boolean
  coop: boolean
  pvp: boolean
  relax: boolean
  channel: '' | '온라인' | '로컬'
}

// Build the searchable facts once, independent of a visitor's current filters.
// The store does not provide a universal player range or session duration.
export function indexGame(item: SteamItem, localName: string, guide?: PickGame): IndexedGame | null {
  if (item.release?.is_coming_soon) return null
  const f = fromStore(item, localName)
  const cat = (id: number) => f.categories.includes(id)
  const has = (...list: string[]) => list.some((t) => f.names.includes(t))
  const coop =
    cat(48) || cat(9) || cat(38) || cat(39) || has('Co-op', 'Online Co-Op', 'Local Co-Op', 'Co-op Campaign')
  const pvp = cat(47) || cat(49) || cat(36) || cat(37) || has('PvP', 'Online PvP')
  const local = cat(37) || cat(39) || cat(24) || has('Local Multiplayer', 'Local Co-Op', '4 Player Local')
  const online = cat(36) || cat(38) || has('Online Co-Op', 'Online PvP')
  const relax = has('Relaxing', 'Cozy') || guide?.mood === '느긋하게'
  // User tags alone can include single-player games.
  if (!f.title || !f.categories.some((v) => [1, 9, 20, 24, 36, 37, 38, 39, 47, 48, 49].includes(v)))
    return null
  const range: [number, number] | undefined = guide
    ? [guide.min, guide.max]
    : playerRange(f.description ?? '')
  const four = !range && has('4 Player Local')
  const brief =
    has('Party Game', 'Short', 'Arcade', 'Sports', 'Racing') || (pvp && has('Competitive', 'Team-Based'))
  const long = has('Survival', 'Open World', 'MMORPG', 'Massively Multiplayer', 'Story Rich')
  const minutes = guide?.minutes ?? (brief ? 30 : long ? 120 : 60)
  const title = f.title.trim().slice(0, 500)
  return {
    id: f.id,
    title,
    alias: item.name && item.name !== title ? item.name.slice(0, 500) : null,
    minimum: range?.[0] ?? (four ? 4 : null),
    maximum: range?.[1] ?? (four ? 4 : null),
    source: guide ? 'guide' : four ? 'local' : range ? 'store' : null,
    minutes,
    free: f.free,
    coop,
    pvp,
    relax,
    channel: online ? '온라인' : local ? '로컬' : '',
  }
}

// Price, review count and artwork are decorations, never ranking signals.
// Retain the sampled order and the exact metadata used by the SQL filters.
export function card(
  row: IndexedGame,
  item?: SteamItem,
  guide?: PickGame,
  en = false,
  englishPlan?: [string, string],
): Title {
  const facts = item && fromStore(item, row.title)
  const mode = [
    en ? (row.channel === '온라인' ? 'Online' : row.channel === '로컬' ? 'Local' : '') : row.channel,
    [row.coop ? (en ? 'Co-op' : '협동') : '', row.pvp ? (en ? 'PvP' : '대결') : '']
      .filter(Boolean)
      .join(' · ') || (en ? 'Multiplayer' : '멀티플레이'),
  ]
    .filter(Boolean)
    .join(' ')
  const plan = facts?.names
    .map((t) => (en ? t : labels[t]))
    .filter(Boolean)
    .slice(0, 3)
    .join(' · ')
  const { coop, pvp } = row
  const brief = row.minutes === 30,
    long = row.minutes === 120
  const tip = brief
    ? '라운드나 경기 단위로 끊어 즐기기 좋은 태그가 있어요.'
    : long
      ? '탐험이나 성장에 시간을 쓰는 장르예요. 시작 전에 오늘의 목표를 정해 보세요.'
      : coop
        ? '팀원과 역할을 나눠 첫 목표 하나에 도전해 보세요.'
        : pvp
          ? '친구 방이나 팀 설정을 확인하고 한 경기부터 시작해 보세요.'
          : '모임 전에 친구 초대와 중간 저장 방법을 확인하세요.'
  return {
    id: row.id,
    title: en ? row.alias || item?.name || row.title : row.title,
    mode,
    minutes: row.minutes,
    free: row.free,
    range: row.minimum && row.maximum ? [row.minimum, row.maximum] : undefined,
    source: row.source ?? undefined,
    price: row.free ? (en ? 'Free' : '무료') : facts?.price || (en ? 'Check price' : '가격 확인'),
    image: facts?.image,
    positive: facts?.positive,
    reviews: facts?.reviews,
    plan: (en ? englishPlan?.[0] : guide?.plan) || plan || mode,
    tip: en
      ? englishPlan?.[1] ||
        (brief
          ? 'Try one round or a short match.'
          : long
            ? 'Set a stopping point before you start exploring or leveling up.'
            : coop
              ? 'Split up the roles and aim for one shared objective.'
              : pvp
                ? 'Check private lobby and team settings, then play one match.'
                : 'Check invites and save options before your group meets.')
      : guide?.tip || tip,
  }
}
