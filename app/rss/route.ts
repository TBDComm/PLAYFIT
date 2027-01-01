import { allPosts } from '@/lib/blog'
import { guideFeed } from '@/lib/guide-feed'
export const runtime = 'edge'
export function GET() {
  return guideFeed(allPosts, false)
}
