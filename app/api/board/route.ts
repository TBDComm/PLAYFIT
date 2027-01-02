import { NextRequest, NextResponse } from 'next/server'
import { serviceSupabase as db } from '@/lib/supabase'
import { isAppId, isRoom } from '@/lib/community'
import { gameName } from '@/lib/game-name'
import { scheduleOf } from '@/lib/friends'
import { boardFilter, isTopic } from '@/lib/board'
import { boardFeed, bucket } from '@/lib/board-server'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const json = (v: unknown, status = 200) =>
  NextResponse.json(v, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Authorization' } })
const bad = (error = 'invalid', status = 400) => json({ error }, status)
const down = () => bad('unavailable', 503)
async function viewer(req: NextRequest) {
  const token = req.headers.get('authorization')
  if (!token?.startsWith('Bearer ')) return null
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token.slice(7))
  return error || !user || user.is_anonymous ? null : user.id
}
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const f = boardFilter(params)
  if (params.has('id') && !f.id) return bad()
  try {
    const uid = await viewer(req)
    if (
      !uid &&
      (req.headers.has('authorization') || f.sort === 'mod' || f.sort === 'mine' || f.sort === 'matches')
    )
      return bad('login', 401)
    const data = await boardFeed(f, uid)
    return data ? json(data) : f.sort === 'mod' ? bad('forbidden', 403) : down()
  } catch {
    return down()
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const store = db.storage.from(bucket)
async function remove(key: string) {
  try {
    await store.remove([key + '.webp'])
  } catch {
    /* No signed link can be issued for an unreferenced object. */
  }
}
export async function POST(req: NextRequest) {
  const type = req.headers.get('content-type') || '',
    form = type.startsWith('multipart/form-data;')
  const size = Number(req.headers.get('content-length'))
  if (
    (!form && !type.startsWith('application/json')) ||
    size > (form ? 1080000 : 26000) ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    return bad()
  try {
    const uid = await viewer(req)
    if (!uid && (form || size > 160)) return bad('login', 401)
    const fields = form ? await req.formData() : null
    const raw = fields ? str(fields.get('data')) : await req.text()
    if (!raw || raw.length > 12000) return bad()
    const input = JSON.parse(raw)
    const action = str(input?.action),
      id = str(input?.id)
    if (action !== 'view' && !uid) return bad('login', 401)
    if (
      ![
        'post',
        'edit',
        'reply',
        'delete',
        'block',
        'unblock',
        'flag',
        'hide',
        'restore',
        'dismiss',
        'like',
        'view',
      ].includes(action) ||
      (action !== 'post' && !isRoom(id))
    )
      return bad()
    const body: Record<string, unknown> = { action, id: action === 'post' ? null : id }
    if (action === 'like') {
      if (typeof input.on !== 'boolean') return bad()
      body.on = input.on
    }
    if (action === 'flag') {
      if (!['spam', 'abuse', 'other'].includes(input.reason)) return bad()
      body.reason = input.reason
    }
    let key = ''
    if (['post', 'edit', 'reply'].includes(action)) {
      const reply = action === 'reply',
        title = str(input.title),
        text = str(input.body)
      if (
        !text ||
        text.length > (reply ? 800 : 5000) ||
        (!reply && (!title || title.length > 100 || !isTopic(input.category)))
      )
        return bad()
      if (((title + ' ' + text).match(/https?:\/\//gi)?.length || 0) > 3) return bad('spam')
      body.body = text
      if (reply) {
        if (input.parent && !isRoom(str(input.parent))) return bad()
        body.parent = input.parent || null
      } else {
        body.title = title
        body.category = input.category
        body.removeImage = input.removeImage === true
        body.poll = action === 'post' && input.poll === true
      }
      const ids = input.games ?? []
      if (
        !Array.isArray(ids) ||
        ids.length > (reply ? 1 : 5) ||
        new Set(ids).size !== ids.length ||
        ids.some((n) => !Number.isInteger(n) || !isAppId(String(n))) ||
        (body.poll && ids.length < 2)
      )
        return bad()
      if (!reply && body.category === 'friend') {
        const schedule = scheduleOf(input.schedule)
        if (!schedule || !ids.length || body.poll || (action === 'post' && schedule.closed)) return bad()
        body.schedule = schedule
      }
      // Only accept AppIDs from clients. Resolve display names on the server.
      const games = await Promise.all(ids.map(async (id) => ({ id, title: await gameName(String(id)) })))
      if (games.some((g) => !g.title)) return bad('game')
      body.games = games
      if (fields) {
        const image = fields.get('image')
        if (
          reply ||
          !(image instanceof Blob) ||
          image.type !== 'image/webp' ||
          image.size > 1048576 ||
          image.size < 24
        )
          return bad('image')
        const buf = await image.arrayBuffer(),
          ascii = new TextDecoder().decode(buf.slice(0, 16))
        if (
          !ascii.startsWith('RIFF') ||
          ascii.slice(8, 15) !== 'WEBPVP8' ||
          new DataView(buf).getUint32(4, true) + 8 !== buf.byteLength
        )
          return bad('image')
        key = crypto.randomUUID()
        const { error } = await store.upload(key + '.webp', buf, {
          contentType: 'image/webp',
          cacheControl: '120',
          upsert: false,
        })
        if (error) return bad('image')
        body.image = key
      }
    } else if (form) return bad()
    const { data, error } = await db
      .rpc('board_action', { p_uid: uid, p_body: body })
      .abortSignal(AbortSignal.timeout(7500))
    if (error) {
      if (key && error.code) await remove(key)
      if (error.code === 'P0001') {
        if (error.message === 'limit' || error.message.includes('12개')) return bad('limit', 429)
        if (error.message === 'forbidden') return bad('forbidden', 403)
        if (error.message === 'missing') return bad('missing', 404)
        return bad()
      }
      return down()
    }
    if (data?.discard) await remove(data.discard)
    return json({ id: data?.id || id })
  } catch (e) {
    return e instanceof SyntaxError ? bad() : down()
  }
}
