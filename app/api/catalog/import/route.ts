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
      payload.event_name === 'workflow_dispatch' &&
      payload.workflow_ref === 'TBDComm/PLAYFIT/.github/workflows/build-games-db.yml@refs/heads/main'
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
  if (!(await verifiedImporter(req))) return new Response(null, { status: 403 })
  const invalid = () => new Response(null, { status: 400 })
  if (
    Number(req.headers.get('content-length')) > 512000 ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return invalid()
  const payload = await req.json().catch(() => null)
  if (payload?.check === true) {
    // Probe access without writing to the live catalog.
    const { error } = await db.from('games_cache').select('appid').limit(1)
    return new Response(null, { status: error ? 503 : 204 })
  }
  if (!Array.isArray(payload?.games) || !payload.games.length || payload.games.length > 25) return invalid()
  const games = (payload.games as unknown[]).map(gameRecord)
  if (games.some((game) => !game)) return invalid()
  const { error } = await db.from('games_cache').upsert(games, { onConflict: 'appid' })
  return new Response(null, { status: error ? 503 : 204 })
}
