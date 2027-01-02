type Article = {
  body?:string
  slug: string
  title: string
  description: string
  publishedAt?: string
  tags?: readonly string[]
}

function xml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function guideFeed(allPosts: readonly Article[], en: boolean) {
  const site =
    xml(new URL(process.env.NEXT_PUBLIC_BASE_URL || 'https://guildeline.com').origin) + (en ? '/en' : '')
  const items = allPosts.map((post) => {
    const link = site + '/blog/' + encodeURIComponent(post.slug)
    return `<item>
      <title>${xml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${xml([post.description,post.body].filter(Boolean).join('\n\n'))}</description>
      ${post.publishedAt ? '<pubDate>' + new Date(post.publishedAt).toUTCString() + '</pubDate>' : ''}
      ${(post.tags || []).map((tag) => '<category>' + xml(tag) + '</category>').join('')}
    </item>`
  })
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Guildeline ${en ? 'Multiplayer Game Guides' : '게임 가이드'}</title>
    <link>${site}/blog</link>
    <atom:link href="${site}/rss" rel="self" type="application/rss+xml" />
    <language>${en ? 'en' : 'ko'}</language>
    <description>${en ? 'Steam games to play with friends, with co-op and party picks by group size.' : '친구와 즐길 스팀 멀티게임 추천, 인원별 협동과 파티 게임 가이드'}</description>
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
