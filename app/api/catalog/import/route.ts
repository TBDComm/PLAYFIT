import { syncPage } from '@/lib/catalog-sync'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { serviceSupabase as db } from '@/lib/supabase'
import { isAppId } from '@/lib/community'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

const issuer = 'https://token.actions.githubusercontent.com'
const keys = createRemoteJWKSet(new URL(issuer + '/.well-known/jwks'))
const audience = 'https://guildeline.com/api/catalog/import'

async function verifiedImporter(req: Request) {
  const auth = req.headers.get('authorization')
  if (!auth?.startsWith('Bearer ') || auth.length > 12000) return false
  try {
    const { payload } = await jwtVerify(auth.slice(7), keys, {
      algorithms: ['RS256'],
      issuer,
      audience,
      maxTokenAge: '5m',
      requiredClaims: ['exp', 'iat'],
    })
    return (
      payload.repository_id === '1177879233' &&
      payload.repository_owner_id === '262094987' &&
      payload.repository === 'TBDComm/PLAYFIT' &&
      payload.ref === 'refs/heads/main' &&
      (payload.event_name === 'workflow_dispatch' ||
        payload.event_name === 'schedule' ||
        payload.event_name === 'push') &&
      payload.workflow_ref === 'TBDComm/PLAYFIT/.github/workflows/build-games-db.yml@refs/heads/main' &&
      payload.event_name
    )
  } catch {
    return false
  }
}

function gameRecord(row: unknown) {
  if (!row || typeof row !== 'object') return null
  const { appid, name, tags, genres } = row as Record<string, unknown>
  if (
    typeof appid !== 'string' ||
    !isAppId(appid) ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 500 ||
    !Array.isArray(genres) ||
    genres.length > 100 ||
    !genres.every((g) => typeof g === 'string' && g.length <= 150) ||
    !tags ||
    typeof tags !== 'object' ||
    Array.isArray(tags)
  )
    return null
  const entries = Object.entries(tags)
  if (
    entries.length === 0 ||
    entries.length > 400 ||
    entries.some(([k, v]) => !k || k.length > 150 || typeof v !== 'number' || !Number.isFinite(v) || v < 0)
  )
    return null
  return { appid, name, genres, tags, updated_at: new Date().toISOString() }
}

export async function POST(req: Request) {
  const event = await verifiedImporter(req)
  if (!event) return new Response(null, { status: 403 })
  const invalid = () => new Response(null, { status: 400 })
  if (
    Number(req.headers.get('content-length')) > 512000 ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return invalid()
  const payload = await req.json().catch(() => null)
  if (payload?.sync === 'search') {
    // Accept no index content from the caller. Rank the committed Steam tables only.
    if (payload.check !== false) {
      const { data, error } = await db
        .from('search_catalog_parts')
        .select('refreshed_at')
        .eq('part', 'ids')
        .single()
      if (error || !data?.refreshed_at)
        return Response.json({ error: 'Search catalog unavailable' }, { status: 503 })
      return Response.json({ search: true, checkOnly: true, refreshedAt: data.refreshed_at })
    }
    const { data, error } = await db.rpc('refresh_search_catalog')
    if (error || !data?.games) {
      console.error('Search refresh failed', error?.code)
      return Response.json({ error: 'Search refresh failed' }, { status: 503 })
    }
    return Response.json({
      search: true,
      checkOnly: false,
      games: data.games,
      genres: data.genres,
      tags: data.tags,
      refreshedAt: data.refreshedAt,
    })
  }
  if (payload?.sync === 'changed' || payload?.sync === 'rotation') {
    try {
      return Response.json(await syncPage(payload.sync, payload.check !== false), {
        headers: { 'Cache-Control': 'private, no-store' },
      })
    } catch (e) {
      // Never log a request URL, API key, token or database payload.
      const message = e instanceof Error ? e.message : ''
      const known =
        /^(Steam key unavailable|Steam list unavailable \d+|Invalid Steam list|Invalid page|Unexpected empty Steam page|No Steam details|Incomplete Steam response|Steam details unavailable \d+|Steam tags unavailable|Invalid tag dictionary|Unexpected tag language|Catalog progress conflict|Catalog write failed|Missing catalog state)$/
      return Response.json({ error: known.test(message) ? message : 'Upstream sync failed' }, { status: 503 })
    }
  }
  if (payload?.check === true) {
    // Probe access without writing to the live catalog.
    const { error } = await db.from('games_cache').select('appid').limit(1)
    return new Response(null, { status: error ? 503 : 204 })
  }
  if (event !== 'workflow_dispatch') return invalid()
  if (!Array.isArray(payload?.games) || !payload.games.length || payload.games.length > 25) return invalid()
  const games = (payload.games as unknown[]).map(gameRecord)
  if (games.some((game) => !game)) return invalid()
  const { error } = await db.from('games_cache').upsert(games, { onConflict: 'appid' })
  return new Response(null, { status: error ? 503 : 204 })
}
