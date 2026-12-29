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
  score: number
  reviews?: number
  positive?: number
}
export type Batch = { games: Title[]; total: number; page: number; more: boolean; fallback: boolean }
export const size = 100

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
  const range = s.match(/\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})[ -]+(?:online )?players?\b/)
  if (range && +range[1] > 0 && +range[1] <= +range[2] && +range[2] >= 2)
    return [Math.max(2, +range[1]), +range[2]]
  const max = s.match(/\bup to (\d{1,2})[ -]+(?:online )?players?\b/)
  if (max && +max[1] >= 2 && +max[1] <= 32) return [2, +max[1]]
  if (/\b(?:for |a |only )2[ -]players?\b/.test(s) && !/\b[3-9][ -]players?/.test(s)) return [2, 2]
  return
}
export function storeParams(page: number, mood: string, free: boolean, q: string) {
  const params = new URLSearchParams({
    category1: '998',
    category3: mood === '협동' ? '1,9' : mood === '대결' ? '1,49' : '1',
    cc: 'kr',
    l: 'korean',
    infinite: '1',
    start: String((page - 1) * size),
    count: String(size),
    hidecomingsoon: '1',
  })
  if (mood === '느긋하게') params.set('tags', '1654|97376')
  if (free) params.set('maxprice', 'free')
  if (q) params.set('term', q)
  return params
}

function titleText(s: string) {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(
      /&(?:amp|gt|lt|quot|#39|apos|nbsp);/g,
      (m) =>
        ({
          '&amp;': '&',
          '&gt;': '>',
          '&lt;': '<',
          '&quot;': '"',
          '&#39;': "'",
          '&apos;': "'",
          '&nbsp;': ' ',
        })[m] ?? m,
    )
    .trim()
}
export function parseSearch(html: string) {
  const apps = new Map<number, string>()
  for (const row of html.split('</a>')) {
    const id = Number(row.match(/data-ds-itemkey="App_(\d+)"/)?.[1])
    if (!id || id > 4294967295) continue
    apps.set(id, titleText(row.match(/<span class="title">([\s\S]*?)<\/span>/)?.[1] ?? ''))
  }
  return apps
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
export function describe(f: Facts, mood: string, onlyFree: boolean, guide?: PickGame): Title | null {
  const cat = (id: number) => f.categories.includes(id)
  const has = (...list: string[]) => list.some((t) => f.names.includes(t))
  const coop = cat(9) || cat(38) || cat(39) || has('Co-op', 'Online Co-Op', 'Local Co-Op', 'Co-op Campaign')
  const pvp = cat(49) || cat(36) || cat(37) || has('PvP', 'Online PvP')
  const local = cat(37) || cat(39) || cat(24) || has('Local Multiplayer', 'Local Co-Op', '4 Player Local')
  const online = cat(36) || cat(38) || has('Online Co-Op', 'Online PvP')
  const relax = has('Relaxing', 'Cozy') || guide?.mood === '느긋하게'
  if (
    !f.title ||
    (!cat(1) && !coop && !pvp && !local && !has('Multiplayer', 'Massively Multiplayer', 'MMORPG'))
  )
    return null
  if (
    (onlyFree && !f.free) ||
    (mood === '협동' && !coop) ||
    (mood === '대결' && !pvp) ||
    (mood === '느긋하게' && !relax)
  )
    return null
  const range: [number, number] | undefined = guide
    ? [guide.min, guide.max]
    : playerRange(f.description ?? '')
  const four = !range && has('4 Player Local')
  const style =
    mood === '대결'
      ? '대결'
      : mood === '협동'
        ? '협동'
        : coop && pvp
          ? '협동 · 대결'
          : coop
            ? '협동'
            : pvp
              ? '대결'
              : '멀티플레이'
  const mode = (online ? '온라인 ' : local ? '로컬 ' : '') + style
  const brief =
    has('Party Game', 'Short', 'Arcade', 'Sports', 'Racing') || (pvp && has('Competitive', 'Team-Based'))
  const long = has('Survival', 'Open World', 'MMORPG', 'Massively Multiplayer', 'Story Rich')
  const minutes = guide?.minutes ?? (brief ? 30 : long ? 120 : 60)
  const plan =
    f.names
      .map((t) => labels[t])
      .filter(Boolean)
      .slice(0, 3)
      .join(' · ') || mode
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
    id: f.id,
    title: f.title,
    image: f.image,
    mode,
    minutes,
    plan: guide?.plan ?? plan,
    tip: guide?.tip ?? tip,
    range: four ? [4, 4] : range,
    source: guide ? 'guide' : four ? 'local' : range ? 'store' : undefined,
    free: f.free,
    price: f.free ? '무료' : f.price || '가격 확인',
    reviews: f.reviews,
    positive: f.positive,
    score: (online ? 12 : 0) + (f.positive ?? 60) * 0.32 + Math.log10(1 + (f.reviews ?? 0)) * 3,
  }
}
export function ranked(games: Title[], players: number, minutes: number, strict: boolean) {
  const fit = (g: Title) =>
    g.score + (g.range ? 80 : 0) + (g.range?.[1] === players ? 16 : 0) + (g.minutes === minutes ? 8 : 0)
  return games
    .filter(
      (g) => g.minutes <= minutes && (g.range ? g.range[0] <= players && players <= g.range[1] : !strict),
    )
    .sort((a, b) => fit(b) - fit(a))
}
