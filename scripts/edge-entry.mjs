import next from '@cloudflare/next-on-pages/fetch-handler'
import settings from '../lib/edge-public.generated.mjs'
import { featured, displayTitle } from '../lib/discovery.ts'
import { publicEdge } from './edge-cache.mjs'
import { directoryData, directoryHtml } from './edge-directory.mjs'

// Capture the native implementation before Next installs its request-scoped fetch.
const rawFetch = globalThis.fetch.bind(globalThis)
const data = directoryData({
  featured,
  async get(path, env, index) {
    const db = new URL(settings.database || env.NEXT_PUBLIC_SUPABASE_URL)
    if (db.protocol !== 'https:') throw Error('Missing database')
    // The privileged call is deliberately restricted to one fixed public ID list.
    if (index && path !== 'search_catalog_parts?select=payload&part=eq.ids') throw Error('Invalid part')
    const key = index ? env.SUPABASE_SERVICE_ROLE_KEY : env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!key) throw Error('No binding')
    const res = await rawFetch(db.origin + '/rest/v1/' + path, {
      headers: { apikey: key, ...(key.startsWith('ey') ? { authorization: 'Bearer ' + key } : {}) },
      redirect: 'manual',
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) throw Error('Directory read failed')
    return await res.json()
  },
})

const handle = publicEdge({
  revision: settings.revision,
  origin: (request, env, ctx) => next.fetch(request, env, ctx),
  async render(plan, env) {
    const page = await data(plan.page, env)
    if (!page) return null
    return new Response(directoryHtml(plan, page, settings, displayTitle), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Guildeline-Renderer': 'directory',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    })
  },
})
export default { fetch: (request, env, ctx) => handle(request, env, ctx, caches.default) }
