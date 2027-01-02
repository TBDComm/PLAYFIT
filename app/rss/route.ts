import { isValidElement, type ReactNode } from 'react'
import { allPosts, getPost } from '@/lib/blog'
import { guideFeed } from '@/lib/guide-feed'
export const runtime = 'edge'
// These are the same static article trees rendered on the Korean blog.
// Preserve paragraph boundaries and discard markup and image attributes.
function articleText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(articleText).join('')
  if (!isValidElement<{ children?: ReactNode }>(node)) return ''
  const block = typeof node.type === 'string' && /^(h[1-6]|p|li|br|tr|blockquote|td|th|div)$/.test(node.type)
  return articleText(node.props.children) + (block ? '\n' : '')
}
export function GET() {
  return guideFeed(
    allPosts.map((post) => {
      const Content = getPost(post.slug)?.Content
      const body =
        typeof Content === 'function' && !('prototype' in Content && Content.prototype?.isReactComponent)
          ? articleText((Content as () => ReactNode)()).trim()
          : ''
      return { ...post, body }
    }),
    false,
  )
}
