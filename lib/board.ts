import { isAppId, isRoom, type Game } from './community'

import { friendFilter, friends, type Schedule } from './friends'
export const board = '/community/board'
export const topics = {
  chat: ['잡담', 'Chat'],
  question: ['질문', 'Questions'],
  pick: ['게임 추천', 'Picks'],
  tip: ['공략·팁', 'Tips'],
  fun: ['유머', 'Humor'],
  friend: ['친구 찾기', 'Friends'],
} as const
export type Topic = keyof typeof topics
export const isTopic = (s: unknown): s is Topic => typeof s === 'string' && Object.hasOwn(topics, s)
export type Entry = {
  id: string
  author: string
  mine: boolean
  created: string
  edited: string | null
  body: string
  games: Game[]
}
export type Post = Entry & {
  schedule?: Schedule | null
  category: Topic
  title: string
  image: boolean
  poll: string | null
  likes: number
  liked: boolean
  comments: number
  views: number
}
export type Reply = Entry & { parent: string | null; replying: string | null }
export type Flag = {
  id: string
  title: string | null
  thread: string | null
  body: string
  flags: string[] | null
  hidden: boolean
}
export type BoardData = {
  items: Post[]
  replies?: Reply[]
  more: boolean
  admin: boolean
  blocks?: { id: string; author: string }[]
  queue?: Flag[]
}
export type Filter = {
  id?: string
  category?: Topic
  sort?: string
  q?: string
  game?: number
  day?: string
  slot?: string
  mic?: string
  style?: string
  rookie?: string
  page: number
}
export function boardFilter(params: URLSearchParams): Filter {
  const f: Filter = { page: Math.min(10000, Math.max(1, parseInt(params.get('page') || '1', 10) || 1)) }
  const id = params.get('id'),
    cat = params.get('category'),
    sort = params.get('sort'),
    game = params.get('game')
  if (id && isRoom(id)) return { ...f, id }
  if (isTopic(cat)) f.category = cat
  if (cat === 'friend') {
    Object.assign(f, friendFilter(params))
    if (sort === 'matches') f.sort = sort
  }
  if (sort && ['hot', 'mine', 'mod'].includes(sort)) f.sort = sort
  if (game && isAppId(game)) f.game = Number(game)
  const q = params.get('q')?.trim().slice(0, 60)
  if (q) f.q = q
  return f
}
export function boardUrl(f: Partial<Filter>, api = false) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(f))
    if (v && !(k === 'page' && v === 1) && (api || k !== 'id')) p.set(k, String(v))
  if (!api && !f.id && f.category === 'friend') {
    p.delete('category')
    return friends + (p.size ? '?' + p : '')
  }
  return (api ? '/api/board' : board + (f.id ? '/' + f.id : '')) + (p.size ? '?' + p : '')
}
