// Cache only explicitly public, anonymous documents. Never replay an inbound
// Cookie, Authorization, forwarded host, RSC or routing header into a shared fill.
const documents =
  /^\/(?:en\/)?(?:games\/[1-9]\d{0,9}|genre(?:\/[a-z0-9-]+)?|recommend\/[a-z0-9-]+|blog(?:\/[a-z0-9-]+)?|about|privacy|terms|tonight|squad)$/
const directory = /^\/(?:en\/)?games(?:\/page\/([1-9]\d{0,4}))?$/
const tracking = /^(?:_ga(?:_[a-zA-Z0-9]+)?|_gid|_gat|__gads|__gpi|__eoi|cf_clearance|__cf_bm)$/
export function cachePlan(request) {
  if (request.method !== 'GET') return null
  const h = request.headers
  for (const name of [
    'authorization',
    'range',
    'rsc',
    'next-action',
    'next-url',
    'next-router-state-tree',
    'next-router-prefetch',
    'next-router-segment-prefetch',
    'x-middleware-prefetch',
    'x-nextjs-data',
    'x-http-method-override',
  ])
    if (h.has(name)) return null
  const cookies = h.get('cookie')
  if (cookies && cookies.split(';').some((pair) => !tracking.test(pair.trim().split('=')[0]))) return null
  const u = new URL(request.url)
  if (u.origin !== 'https://guildeline.com') return null
  const path = u.pathname
  if (path === '/api/catalog') {
    const params = u.searchParams
    if (
      [...params.keys()].some(
        (k) => !['q', 'page', 'mode', 'lang'].includes(k) || params.getAll(k).length !== 1,
      ) ||
      params.get('q')
    )
      return null
    const mode = params.get('mode') ?? 'all',
      page = params.get('page') ?? '1',
      lang = params.get('lang') ?? 'ko'
    if (!/^(all|multi|coop|free)$/.test(mode) || !/^(?:[1-9]|1\d|20)$/.test(page) || !/^(en|ko)$/.test(lang))
      return null
    return {
      path: path + '?' + new URLSearchParams({ mode, page, lang }),
      kind: 'catalog',
      fresh: 300,
      retain: 3600,
    }
  }
  if (u.search) return null
  // Only the unfiltered, anonymous index. Do not retain stale moderation results.
  if (path === '/community/board' || path === '/en/community/board')
    return { path, kind: 'document', fresh: 10, retain: 10 }
  const match = path.match(directory)
  if (match && match[1] !== '1')
    return {
      path,
      kind: 'directory',
      page: Number(match[1] || 1),
      en: path.startsWith('/en/'),
      fresh: 300,
      retain: 21600,
    }
  if (path === '/' || path === '/en' || documents.test(path)) {
    const game = path.includes('/games/')
    return { path, kind: 'document', fresh: game ? 90 : 300, retain: game ? 900 : 3600 }
  }
  return null
}

function snapshot(body, response) {
  return { status: response.status, headers: [...response.headers], body }
}
function send(entry, tag) {
  const headers = new Headers(entry.headers)
  headers.delete('x-guildeline-born')
  headers.delete('age')
  headers.delete('content-length')
  headers.delete('content-encoding')
  headers.delete('etag')
  headers.set('cache-control', 'private, max-age=0, must-revalidate')
  headers.set('x-guildeline-cache', tag)
  return new Response(entry.body, { headers, status: entry.status })
}
function eligible(response, plan) {
  if (response.status !== 200 || response.headers.has('set-cookie')) return false
  if (/no-store|private/i.test(response.headers.get('cache-control') || '')) return false
  const vary = response.headers.get('vary') || ''
  if (
    vary
      .split(',')
      .some(
        (h) =>
          !/^$|^(accept-encoding|rsc|next-router-state-tree|next-router-(?:segment-)?prefetch)$/i.test(
            h.trim(),
          ),
      )
  )
    return false
  const mime = response.headers.get('content-type') || ''
  return plan.kind === 'catalog' ? mime.includes('application/json') : mime.includes('text/html')
}
function complete(value, plan) {
  if (plan.kind === 'catalog') {
    try {
      const body = JSON.parse(value)
      return Array.isArray(body.items) && body.items.length > 0
    } catch {
      return false
    }
  }
  return (
    value.includes('</html>') &&
    value.includes('</body>') &&
    value.includes('<h1') &&
    !/name="robots" content="[^"]*noindex|NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT|<template data-dgst=/i.test(
      value,
    )
  )
}

// Share data, never a live stream or a request handle across Workers fetch events.
export function publicEdge({ revision, render, origin, now = Date.now }) {
  const running = new Map()
  // Bridge the short asynchronous cache.put window in one isolate.
  const hot = new Map()
  return async (request, env, ctx, store) => {
    const plan = cachePlan(request)
    if (!plan || !store) return origin(request, env, ctx)
    const key = 'https://guildeline.com/__edge/' + revision + plan.path
    const previous = hot.get(key)
    if (previous && previous.until > now()) return send(previous.entry, 'HIT')
    if (previous) hot.delete(key)
    let passthrough
    let cached
    try {
      cached = await store.match(key)
    } catch {
      /* fail open on a cache outage */
    }
    const age = cached ? now() - Number(cached.headers.get('x-guildeline-born') || 0) : Infinity
    if (age >= plan.retain * 1000) cached = undefined
    const freshness = cached?.headers.get('x-guildeline-source') === 'backup' ? 45 : plan.fresh
    if (cached && age < freshness * 1000) return send(snapshot(cached.body, cached), 'HIT')
    async function generate() {
      let result
      if (plan.kind === 'directory') {
        try {
          result = await render(plan, env)
        } catch {
          /* use a stale copy or Next below */
        }
        if (!result && cached) throw Error('Directory unavailable')
      }
      // Normalize request input before the first byte is generated. Session pages
      // and all unlisted paths go directly to the unmodified origin handler above.
      if (!result) {
        const clean = new Request('https://guildeline.com' + plan.path, {
          headers: { accept: plan.kind === 'catalog' ? 'application/json' : 'text/html' },
        })
        result = await origin(clean, env, ctx)
      }
      if (!eligible(result, plan)) {
        // No response data from a non-public or failed fill enters the cache or the followers.
        if (cached || result.status >= 500) throw Error('Origin unavailable')
        passthrough = result
        return null
      }
      // Prefer a previous live page while the database recovers.
      if (
        cached &&
        cached.headers.get('x-guildeline-source') === 'daily' &&
        result.headers.get('x-guildeline-source') === 'backup'
      )
        return null
      const text = await result.text()
      if (!complete(text, plan)) {
        passthrough = send(snapshot(text, result), 'BYPASS')
        return null
      }
      const entry = snapshot(text, result)
      if (text.length <= 180000) {
        if (hot.size >= 20) hot.delete(hot.keys().next().value)
        hot.set(key, { entry, until: now() + 5000 })
      }
      const stored = send(entry, 'HIT')
      stored.headers.set('cache-control', 'public, max-age=' + plan.retain)
      stored.headers.set('x-guildeline-born', String(now()))
      ctx.waitUntil(store.put(key, stored).catch(() => {}))
      return entry
    }
    const shared = running.has(key)
    let work = running.get(key)
    if (!work && running.size < 48) {
      work = generate().finally(() => running.delete(key))
      running.set(key, work)
    }
    if (cached) {
      if (work) ctx.waitUntil(work.catch(() => {}))
      return send(snapshot(cached.body, cached), 'STALE')
    }
    if (!work) return origin(request, env, ctx)
    try {
      const entry = await work
      if (entry) return send(entry, shared ? 'JOIN' : 'MISS')
    } catch {
      // Do not start an origin retry storm on a failed cold fill.
      return new Response(
        plan.kind === 'catalog' ? '{"error":"Catalog temporarily unavailable"}' : 'Temporarily unavailable',
        {
          status: 503,
          headers: {
            'content-type': plan.kind === 'catalog' ? 'application/json' : 'text/plain',
            'cache-control': 'no-store',
            'retry-after': '5',
          },
        },
      )
    }
    return passthrough || origin(request, env, ctx)
  }
}
