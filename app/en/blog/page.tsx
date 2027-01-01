import Link from 'next/link'
import { readings } from '@/lib/english-blog'
import { pageMeta } from '@/lib/locale'
import Breadcrumb from '@/app/components/Breadcrumb'
import styles from '@/app/blog/page.module.css'

export const metadata = pageMeta(
  {
    title: 'Steam game guides for friends and solo players | Guildeline',
    description:
      'Make the most of a short game night, compare Steam libraries and discover new genres with these quick English guides.',
    alternates: { canonical: '/blog' },
  },
  true,
)

export default function Guides() {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.inner}>
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Guides' }]} />
        <h1 className={styles.title}>Steam game guides</h1>
        <p className={styles.desc}>
          Quick English reads for choosing a game and planning a night with friends.
        </p>
        <ul className={styles.postList}>
          {readings.map(({ slug, title, description }) => (
            <li key={slug}>
              <Link href={'/en/blog/' + slug} className={styles.postCard}>
                <span className={styles.postTitle}>{title}</span>
                <span className={styles.postDesc}>{description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
