import { getCategories } from '@/lib/search-catalog'
import Link from '@/app/components/Locale'
import type { Metadata } from 'next'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import styles from './page.module.css'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com') + (en ? '/en' : '')

  const metadata: Metadata = {
    title: en ? 'Multiplayer Steam games by genre | Guildeline' : '스팀 멀티게임 장르별 추천 | Guildeline',
    description: en
      ? 'Explore Steam genres and find multiplayer games that fit your group.'
      : 'Steam 게임 장르별 추천 — Guildeline에서 장르를 탐색하고 내 취향에 맞는 게임을 찾아보세요.',
    alternates: { canonical: '/genre' },
  }

  function formatCount(n: number): string {
    return n.toLocaleString('en-US')
  }

  async function Page() {
    const genres = await getCategories(en)
    const featured = genres.slice(0, 12)
    const rest = genres.slice(12)

    const genreJsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: en ? 'Steam games by genre' : 'Steam 게임 장르별 탐색',
          description: en
            ? 'Browse popular Steam games by genre.'
            : 'Guildeline에서 분석한 Steam 게임 장르 목록. 장르별 인기 게임 탐색.',
          url: `${baseUrl}/genre`,
          hasPart: featured.map((g) => ({
            '@type': 'WebPage',
            name: en ? `${g.name} picks` : `${g.name} 게임 추천`,
            url: `${baseUrl}/genre/${g.slug}`,
          })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: en ? 'Home' : '홈', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: en ? 'Browse genres' : '장르별 탐색' },
          ],
        },
      ],
    }

    return (
      <main id="main-content" className={styles.page}>
        <div className={styles.inner}>
          <JsonLd data={genreJsonLd} />
          <Breadcrumb
            items={[
              { label: en ? 'Home' : '홈', href: '/' },
              { label: en ? 'Browse genres' : '장르별 탐색' },
            ]}
          />
          <h1 className={styles.title}>{en ? 'Browse genres' : '장르별 탐색'}</h1>
          <p className={styles.stat}>
            {en ? 'Explore' : 'Guildeline이 분석한 장르'} {genres.length.toLocaleString('en-US')}
            {en ? ' genres' : '개'}
          </p>
          <p className={styles.desc}>
            {en
              ? 'Discover games with strong multiplayer tags. Counts show how many games we found in each genre.'
              : '멀티플레이 태그가 뚜렷한 게임을 장르별로 모았어요. 숫자는 각 장르에서 찾은 게임 수예요.'}
          </p>

          <p className={styles.desc}>
            <Link href="/games" style={{ color: 'var(--accent)' }}>
              {en ? 'Browse the multiplayer catalog' : '스팀 멀티게임 목록 보기'} →
            </Link>
          </p>
          {genres.length === 0 ? (
            <p className={styles.empty}>{en ? 'Loading genres…' : '장르 데이터를 불러오는 중입니다.'}</p>
          ) : (
            <>
              {/* Top 12 featured genres */}
              <ul className={styles.featuredGrid} aria-label={en ? 'Popular genres' : '인기 게임 장르'}>
                {featured.map(({ name, slug, count }) => (
                  <li key={slug}>
                    <Link href={`/genre/${slug}`} className={styles.featuredCard}>
                      <span className={styles.featuredName}>{name}</span>
                      <span className={styles.featuredCount}>{formatCount(count)}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              {/* Remaining genres */}
              {rest.length > 0 && (
                <ul className={styles.grid} aria-label={en ? 'All genres' : '전체 게임 장르 목록'}>
                  {rest.map(({ name, slug, count }) => (
                    <li key={slug}>
                      <Link href={`/genre/${slug}`} className={styles.genreCard}>
                        {name} <span className={styles.count}>({formatCount(count)})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              {/* ── Recommendation CTA ────────────────────────────────── */}
              <div className={styles.ctaSection}>
                <p className={styles.ctaHeading}>
                  {en ? 'Find games that match your tastes' : '내 취향에 맞는 게임을 추천받아보세요'}
                </p>
                <Link href="/tonight" className={styles.ctaLink}>
                  {en ? 'Get picks →' : '추천 받기 →'}
                </Link>
              </div>
            </>
          )}
        </div>
      </main>
    )
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
