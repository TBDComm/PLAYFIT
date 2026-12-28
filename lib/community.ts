export const micOptions = ['자유', '필수', '사용 안 함']
export const stylesOfPlay = ['즐겜', '초보 환영', '진지하게', '도전 과제']
export const teams = ['둘이서', '3~4명', '5명 이상']
export const starts = [0, 15, 30, 60, 120, 180, 360, 720, 1440]
export const isAppId = (id: string) => /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 4294967295
export const isRoom = (id: string) => /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)
export type Game = { id: number; title: string; image?: string }
export type Room = {
  id: string
  appid: number
  game_name: string
  title: string
  note: string
  style: string
  mic: string
  capacity: number
  members: number
  joined: boolean
  host: boolean
  starts_at: string
  expires_at: string
}
export type Review = {
  appid: number
  game_name: string
  rating: number
  author: string
  mine: boolean
  team: string
  body: string
  updated_at: string
}
export type Message = {
  id: string
  author: string
  body: string
  created_at: string
  mine: boolean
  host: boolean
}
export type Feed = {
  rooms: Room[]
  reviews: Review[]
  messages: Message[]
  stats: { count: number; average: number | null }
  gameName?: string
}
