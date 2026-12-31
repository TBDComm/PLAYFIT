import { MetadataRoute } from 'next'
import { categories, searchIds } from '@/lib/search-catalog'
import { collections } from '@/lib/discovery'
import { allPosts } from '@/lib/blog'

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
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
    { url: `${baseUrl}/squad`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/genre`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/about`, changeFrequency: 'yearly', priority: 0.4 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    ...blogRoutes,
  ]

  // Keep the XML lean. Deployment timestamps are not content modification dates.
  return [
    ...staticRoutes,
    ...collections.map(({ slug }) => ({ url: baseUrl + '/recommend/' + slug })),
    ...categories.map(({ slug }) => ({ url: baseUrl + '/genre/' + slug })),
    ...searchIds.map((id) => ({ url: baseUrl + '/games/' + id })),
  ]
}
