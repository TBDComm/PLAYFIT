import { readings } from '@/lib/english-blog'
import { guideFeed } from '@/lib/guide-feed'
export const runtime = 'edge'
export function GET() {
  return guideFeed(
    readings.map((post) => ({ ...post, body: post.sections.flat().join('\n\n') })),
    true,
  )
}
