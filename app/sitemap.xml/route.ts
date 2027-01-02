import { serviceSupabase as db } from '@/lib/supabase'
import { pagesFor, catalogPath } from '@/lib/catalog-pages'
import { MetadataRoute } from 'next'
import { sitemapCatalog } from '@/lib/search-catalog'
import { collections } from '@/lib/discovery'
import { allPosts } from '@/lib/blog'

export const runtime = 'edge'
export const dynamic = 'force-dynamic'
const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'

export async function GET() {
  const [{ categories, searchIds, refreshedAt, source }, discussions] = await Promise.all([
    sitemapCatalog(),
    db
      .from('board_entries')
      .select('id,created,edited')
      .is('thread', null)
      .eq('hidden', false)
      .order('created', { ascending: false })
      .limit(500)
      .abortSignal(AbortSignal.timeout(2200)),
  ])
  const blogRoutes: MetadataRoute.Sitemap = allPosts.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt ?? post.publishedAt),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/tonight`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/community`, changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/community/friends', changeFrequency: 'daily', priority: 0.9 },
    { url: baseUrl + '/community/board', changeFrequency: 'daily', priority: 0.8 },
    ...(discussions.data ?? []).map((p) => ({
      url: baseUrl + '/community/board/' + p.id,
      lastModified: p.edited || p.created,
    })),
    { url: `${baseUrl}/squad`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/genre`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/about`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    ...blogRoutes,
  ]

  // Keep the XML lean. Deployment timestamps are not content modification dates.
  const routes: MetadataRoute.Sitemap = [
    ...staticRoutes,
    ...collections.map(({ slug }) => ({ url: baseUrl + '/recommend/' + slug })),
    ...categories.map(({ slug }) => ({ url: baseUrl + '/genre/' + slug })),
    ...Array.from({ length: pagesFor(searchIds.length) }, (_, i) => ({ url: baseUrl + catalogPath(i + 1) })),
    ...searchIds.map((id) => ({ url: baseUrl + '/games/' + id })),
  ]
  const translated: MetadataRoute.Sitemap = routes.map(({ url, lastModified }) => ({
    lastModified,
    url: baseUrl + '/en' + (url === baseUrl + '/' ? '' : url.slice(baseUrl.length)),
  }))
  const xml = [...routes, ...translated]
    .map(({ url, lastModified, changeFrequency, priority }) => {
      const loc = url.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      return (
        '<url><loc>' +
        loc +
        '</loc>' +
        (lastModified ? '<lastmod>' + new Date(lastModified).toISOString() + '</lastmod>' : '') +
        (changeFrequency ? '<changefreq>' + changeFrequency + '</changefreq>' : '') +
        (priority != null ? '<priority>' + priority + '</priority>' : '') +
        '</url>'
      )
    })
    .join('\n')
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      xml +
      '\n</urlset>',
    {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Search-Catalog': source,
        'X-Board-Sitemap': discussions.error ? 'unavailable' : 'ok',
        'X-Search-Updated-At': refreshedAt,
      },
    },
  )
}
