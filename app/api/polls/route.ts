import { NextRequest, NextResponse } from 'next/server'
import { serviceSupabase as db } from '@/lib/supabase'
import { isRoom, isAppId } from '@/lib/community'
import { gameName } from '@/lib/game-name'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const key = 'guildeline-poll'
const json = (v: unknown, status = 200) =>
  NextResponse.json(v, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
const bad = () => json({ error: '링크와 선택한 게임을 확인해 주세요.' }, 400)
const down = () => json({ error: '투표를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.' }, 503)
async function handle(req: NextRequest, write: boolean) {
  try {
    const raw = write ? await req.text() : '{}'
    if (raw.length > 1024) return bad()
    const input = JSON.parse(raw)
    if (!input || typeof input !== 'object') return bad()
    const query = req.nextUrl.searchParams
    const id = write ? input.id : query.get('id')
    const list = write ? input.games : query.get('games')?.split(',').map(Number)
    const choice = write ? input.choice : null
    let games = null
    if (list) {
      if (
        id ||
        choice != null ||
        !Array.isArray(list) ||
        list.length < (write ? 2 : 1) ||
        list.length > 8 ||
        new Set(list).size !== list.length ||
        !list.every((n: unknown) => typeof n === 'number' && isAppId(String(n)))
      )
        return bad()
      // A random pick can be absent from the older tag cache. Resolve the
      // whole shortlist in one read before trying external Steam lookups.
      const { data: matched } = await db.from('tonight_games').select('id,title,alias').in('id', list)
      const titles = new Map<number, string>(
        (matched ?? []).map((g) => [
          Number(g.id),
          String((query.get('lang') === 'en' && g.alias) || g.title).slice(0, 300),
        ]),
      )
      games = await Promise.all(
        list.map(async (id: number) => ({ id, title: titles.get(id) ?? (await gameName(String(id))) })),
      )
      if (!write) return json({ games: games.filter((g) => g.title) })
      if (games.some((game) => !game.title))
        return json({ error: 'Steam에서 확인되지 않는 게임이 있어요. 후보를 다시 확인해 주세요.' }, 422)
    } else if (
      typeof id !== 'string' ||
      !isRoom(id) ||
      (write && (typeof choice !== 'number' || !isAppId(String(choice))))
    )
      return bad()
    const cookie = req.cookies.get(key)?.value
    const viewer = cookie && isRoom(cookie) ? cookie : write ? crypto.randomUUID() : null
    const { data, error } = await db.rpc('party_poll', {
      p_id: id ?? null,
      p_games: games,
      p_viewer: viewer,
      p_choice: choice ?? null,
    })
    if (error) return error.code === 'P0001' ? json({ error: error.message }, 400) : down()
    if (!data) return json({ error: '투표가 끝났거나 링크가 올바르지 않아요.' }, 404)
    const res = json(data)
    if (write && viewer)
      res.cookies.set(key, viewer, {
        path: '/api/polls',
        httpOnly: true,
        secure: req.nextUrl.protocol === 'https:',
        maxAge: 86400,
        sameSite: 'lax',
      })
    return res
  } catch (e) {
    return e instanceof SyntaxError ? bad() : down()
  }
}
export function GET(req: NextRequest) {
  return handle(req, false)
}
export function POST(req: NextRequest) {
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > 1024 ||
    req.headers.get('sec-fetch-site') === 'cross-site' ||
    (req.headers.has('origin') && req.headers.get('origin') !== req.nextUrl.origin)
  )
    return bad()
  return handle(req, true)
}
