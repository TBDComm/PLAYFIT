import { NextRequest, NextResponse } from 'next/server'
import { serviceSupabase as db } from '@/lib/supabase'
import { isAppId, isRoom, micOptions, stylesOfPlay, teams, starts } from '@/lib/community'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

function response(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Authorization' },
  })
}
const invalid = () => response({ error: '입력한 내용을 확인해 주세요.' }, 400)
const login = () => response({ error: '다시 로그인해 주세요.' }, 401)
const unavailable = () => response({ error: '커뮤니티에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.' }, 503)

async function viewer(req: NextRequest) {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ')) return null
  const result = await db.auth.getUser(auth.slice(7))
  return result.data.user?.id ?? null
}

async function gameName(id: string): Promise<string | null> {
  const { data } = await db.from('games_cache').select('name').eq('appid', id).maybeSingle()
  if (data?.name) return String(data.name).trim().slice(0, 300)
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

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams
  const game = query.get('game'),
    room = query.get('room')
  if ((game && !isAppId(game)) || (room && !isRoom(room))) return invalid()
  try {
    const uid = await viewer(req)
    if (!uid && req.headers.has('authorization')) return login()
    const [{ data, error }, name] = await Promise.all([
      db.rpc('community_feed', {
        p_uid: uid,
        p_game: game ? Number(game) : null,
        p_room: room || null,
        p_mine: query.get('mine') === '1',
      }),
      game ? gameName(game) : null,
    ])
    if (error || !data) return unavailable()
    return response({ ...data, gameName: name ?? data.reviews?.[0]?.game_name ?? data.rooms?.[0]?.game_name })
  } catch {
    return unavailable()
  }
}

const str = (val: unknown) => (typeof val === 'string' ? val.trim() : '')
export async function POST(req: NextRequest) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) return invalid()
  if (Number(req.headers.get('content-length')) > 8192) return invalid()
  try {
    const uid = await viewer(req)
    if (!uid) return login()
    const raw = await req.text()
    if (raw.length > 8192) return invalid()
    const input = JSON.parse(raw)
    if (!input || typeof input !== 'object') return invalid()
    const { action, room, appid, capacity, style, mic, delay, rating, team } = input
    const title = str(input.title),
      note = str(input.note),
      body = str(input.body)
    if (['create', 'rate', 'remove_review'].includes(action)) {
      if (!Number.isInteger(appid) || !isAppId(String(appid))) return invalid()
    } else if (
      !['join', 'leave', 'close', 'message'].includes(action) ||
      typeof room !== 'string' ||
      !isRoom(room)
    )
      return invalid()
    if (
      action === 'create' &&
      (!title ||
        title.length > 60 ||
        note.length > 300 ||
        !Number.isInteger(capacity) ||
        capacity < 2 ||
        capacity > 16 ||
        !stylesOfPlay.includes(style) ||
        !micOptions.includes(mic) ||
        !starts.includes(delay))
    )
      return invalid()
    if (
      action === 'rate' &&
      (!Number.isInteger(rating) || rating < 1 || rating > 5 || !teams.includes(team) || body.length > 400)
    )
      return invalid()
    if (action === 'message' && (!body || body.length > 240)) return invalid()
    const payload: Record<string, unknown> = { action }
    if (action === 'create' || action === 'rate') {
      const name = await gameName(String(appid))
      if (!name)
        return response(
          { error: 'Steam에서 게임을 확인하지 못했어요. 다른 게임을 선택하거나 잠시 후 다시 시도해 주세요.' },
          422,
        )
      Object.assign(
        payload,
        { appid, name },
        action === 'create' ? { title, note, capacity, mic, style, delay } : { rating, team, body },
      )
    } else if (action === 'remove_review') payload.appid = appid
    else Object.assign(payload, { room, body })
    const { data, error } = await db.rpc('community_action', { p_uid: uid, p_body: payload })
    if (error?.code === 'P0001') return response({ error: error.message }, 409)
    return error ? unavailable() : response(data)
  } catch (e) {
    return e instanceof SyntaxError ? invalid() : unavailable()
  }
}
