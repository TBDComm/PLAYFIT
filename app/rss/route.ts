import { allPosts } from '@/lib/blog'

export const runtime = 'edge'

function xml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function GET() {
  const site = xml(new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://guildeline.com').origin)
  const items = allPosts.map((post) => {
    const link = site + '/blog/' + encodeURIComponent(post.slug)
    return `<item>
      <title>${xml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${xml(post.description)}</description>
      <pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>
      ${post.tags.map((tag) => '<category>' + xml(tag) + '</category>').join('')}
    </item>`
  })
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Guildeline 게임 가이드</title>
    <link>${site}/blog</link>
    <atom:link href="${site}/rss" rel="self" type="application/rss+xml" />
    <language>ko</language>
    <description>친구와 즐길 스팀 멀티게임 추천, 인원별 협동과 파티 게임 가이드</description>
    ${items.join('\n    ')}
  </channel>
</rss>`
  return new Response(feed, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  })
}
