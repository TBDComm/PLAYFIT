import { alternates } from '@/lib/locale'
import DiscoverLinks from '@/app/components/DiscoverLinks'
import { notFound } from 'next/navigation'
import PublisherScript from '@/app/components/PublisherScript'
import type { Metadata } from 'next'
import Link from 'next/link'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import { getPost, getAllSlugs } from '@/lib/blog'
import styles from './page.module.css'

// ── Static params ─────────────────────────────────────────────────────────────

export function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }))
}

// ── Metadata ──────────────────────────────────────────────────────────────────

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const entry = getPost(slug)

  if (!entry) {
    return { title: '포스트를 찾을 수 없습니다 | Guildeline', robots: { index: false } }
  }

  const { meta } = entry
  return {
    title: `${meta.title} | Guildeline`,
    description: meta.description,
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      images: ['/hub-art/camp.png'],
    },
    alternates: alternates('/blog/' + slug, false),
    openGraph: {
      title: meta.title,
      description: meta.description,
      type: 'article',
      url: '/blog/' + slug,
      images: ['/hub-art/camp.png'],
      publishedTime: meta.publishedAt,
    },
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const entry = getPost(slug)

  if (!entry) notFound()

  const { meta, Content } = entry
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'

  const dateModified = meta.updatedAt ?? meta.publishedAt

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: meta.title,
        description: meta.description,
        datePublished: meta.publishedAt,
        dateModified,
        author: { '@type': 'Organization', name: 'Guildeline', url: `${baseUrl}/about` },
        image: { '@type': 'ImageObject', url: `${baseUrl}/opengraph-image` },
        publisher: { '@type': 'Organization', name: 'Guildeline', url: baseUrl },
        url: `${baseUrl}/blog/${slug}`,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: baseUrl },
          { '@type': 'ListItem', position: 2, name: '블로그', item: `${baseUrl}/blog` },
          { '@type': 'ListItem', position: 3, name: meta.title },
        ],
      },
    ],
  }

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <JsonLd data={jsonLd} />

        <Breadcrumb
          items={[{ label: '홈', href: '/' }, { label: '블로그', href: '/blog' }, { label: meta.title }]}
        />

        <header className={styles.postHeader}>
          <div className={styles.headerMeta}>
            <time dateTime={meta.publishedAt} className={styles.date}>
              {formatDate(meta.publishedAt)}
            </time>
            {meta.updatedAt && meta.updatedAt !== meta.publishedAt && (
              <time dateTime={meta.updatedAt} className={styles.updatedDate}>
                마지막 업데이트 {formatDate(meta.updatedAt)}
              </time>
            )}
            {meta.tags.map((tag) => (
              <span key={tag} className={styles.tag}>
                {tag}
              </span>
            ))}
          </div>
          <h1 className={styles.title}>{meta.title}</h1>
          <p className={styles.description}>{meta.description}</p>
        </header>

        <article className={styles.prose}>
          <PublisherScript />
          <Content />
        </article>
        <DiscoverLinks article={slug} />

        <div className={styles.footer}>
          <Link href="/blog" className={styles.backLink}>
            ← 블로그 목록으로
          </Link>
          <Link href="/" className={styles.ctaLink}>
            내 취향 게임 찾기 →
          </Link>
        </div>
      </div>
    </main>
  )
}
