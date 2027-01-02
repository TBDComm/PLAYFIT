export const friends = '/community/friends'
export const days = {
  mon: ['월', 'Mon'],
  tue: ['화', 'Tue'],
  wed: ['수', 'Wed'],
  thu: ['목', 'Thu'],
  fri: ['금', 'Fri'],
  sat: ['토', 'Sat'],
  sun: ['일', 'Sun'],
}
export const slots = {
  any: ['시간 자유', 'Flexible'],
  am: ['아침 06–12', '06–12'],
  pm: ['오후 12–18', '12–18'],
  eve: ['저녁 18–24', '18–24'],
  night: ['새벽 00–06', '00–06'],
}
export const voices = {
  either: ['마이크 자유', 'Mic optional'],
  voice: ['마이크 필수', 'Voice required'],
  quiet: ['노마이크', 'No mic'],
}
export const styles = {
  casual: ['즐겜', 'Casual'],
  rank: ['경쟁', 'Competitive'],
  relax: ['힐링', 'Relaxed'],
  goals: ['도전 과제', 'Achievements'],
}
export type Schedule = {
  days: string[]
  slot: string
  mic: string
  style: string
  rookie: boolean
  closed: boolean
}
export const friday: Schedule = {
  days: ['fri'],
  slot: 'eve',
  mic: 'either',
  style: 'casual',
  rookie: true,
  closed: false,
}
const has = (obj: object, k: unknown) => typeof k === 'string' && Object.hasOwn(obj, k)
export function scheduleOf(input: unknown): Schedule | null {
  if (!input || typeof input !== 'object') return null
  const { days: list, slot, mic, style, rookie, closed } = input as Schedule
  if (
    !Array.isArray(list) ||
    !list.length ||
    list.length > 7 ||
    !list.every((k) => has(days, k)) ||
    !has(slots, slot) ||
    !has(voices, mic) ||
    !has(styles, style) ||
    typeof rookie !== 'boolean' ||
    typeof closed !== 'boolean'
  )
    return null
  return { days: Object.keys(days).filter((k) => list.includes(k)), slot, mic, style, rookie, closed }
}
export function friendFilter(p: URLSearchParams) {
  const result: Record<string, string> = {}
  for (const [key, opts] of Object.entries({ day: days, slot: slots, mic: voices, style: styles })) {
    const value = p.get(key)
    if (value && has(opts, value)) result[key] = value
  }
  if (p.get('rookie') === '1') result.rookie = '1'
  return result
}
