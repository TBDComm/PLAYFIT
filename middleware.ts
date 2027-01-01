import { NextResponse, type NextRequest } from 'next/server'

// Only consolidate public reading routes. Keep callbacks, writes and private share links on their original hosts.
export function middleware(request: NextRequest) {
  if (!['GET', 'HEAD'].includes(request.method)) return NextResponse.next()
  const url = new URL(request.url)
  if (url.searchParams.has('code') || url.searchParams.has('access_token')) return NextResponse.next()
  const www = url.hostname === 'www.guildeline.com'
  const first = /^\/(en\/)?games\/page\/1$/.test(url.pathname)
  if (!www && !first) return NextResponse.next()
  if (www) {
    url.host = 'guildeline.com'
    url.protocol = 'https:'
  }
  if (first) url.pathname = url.pathname.slice(0, -7)
  return NextResponse.redirect(url, 308)
}
export const config = {
  matcher: [
    '/',
    '/en',
    '/games/:path*',
    '/en/games/:path*',
    '/genre/:path*',
    '/en/genre/:path*',
    '/recommend/:path*',
    '/en/recommend/:path*',
    '/blog/:path*',
    '/en/blog/:path*',
    '/tonight',
    '/en/tonight',
    '/squad',
    '/en/squad',
    '/community/:path*',
    '/en/community/:path*',
    '/about',
    '/en/about',
    '/privacy',
    '/en/privacy',
    '/terms',
    '/en/terms',
    '/sitemap.xml',
    '/rss',
    '/en/rss',
  ],
}
