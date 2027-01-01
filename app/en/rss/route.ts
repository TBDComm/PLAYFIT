import { readings } from '@/lib/english-blog'
import { guideFeed } from '@/lib/guide-feed'
export const runtime = 'edge'
export function GET() {
  return guideFeed(readings, true)
}
