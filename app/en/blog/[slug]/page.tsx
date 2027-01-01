import { notFound } from 'next/navigation'
import Link from 'next/link'
import { readings } from '@/lib/english-blog'
import { guides } from '@/lib/english-guides'
import { pageMeta } from '@/lib/locale'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import styles from '@/app/blog/[slug]/page.module.css'

export const dynamicParams = false
export function generateStaticParams() {
  return readings.map(({ slug }) => ({ slug }))
}
type Props = { params: Promise<{ slug: string }> }
const lookup = (slug: string) => readings.find((p) => p.slug === slug) ?? notFound()
export async function generateMetadata({ params }: Props) {
  const { slug, title, description } = lookup((await params).slug)
  return pageMeta(
    {
      title: title + ' | Guildeline',
      description,
      alternates: { canonical: '/blog/' + slug },
      openGraph: { type: 'article', images: ['/hub-art/camp.png'] },
    },
    true,
  )
}
export default async function Post({ params }: Props) {
  const { slug, title, description, sections, guide } = lookup((await params).slug)
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.inner}>
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            inLanguage: 'en',
            headline: title,
            description,
            url: 'https://guildeline.com/en/blog/' + slug,
            author: { '@type': 'Organization', name: 'Guildeline' },
          }}
        />
        <Breadcrumb
          items={[{ label: 'Home', href: '/' }, { label: 'Guides', href: '/blog' }, { label: title }]}
        />
        <header className={styles.postHeader}>
          <span className={styles.tag}>English edition</span>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.description}>{description}</p>
        </header>
        <article className={styles.prose}>
          {sections.map(([heading, copy]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{copy}</p>
            </section>
          ))}
          <p>
            <Link href={'/en/recommend/' + guide}>{guides[guide][1]} →</Link>
          </p>
          <p>
            <Link href={'/blog/' + slug} hrefLang="ko">
              Full article in Korean ↗
            </Link>
          </p>
        </article>
        <div className={styles.footer}>
          <Link className={styles.backLink} href="/en/blog">
            ← All guides
          </Link>
          <Link className={styles.ctaLink} href="/en/tonight">
            Plan a game night →
          </Link>
        </div>
      </div>
    </main>
  )
}
