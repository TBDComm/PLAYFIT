import { supabase } from '@/lib/supabase'
import { notFound } from 'next/navigation'
import { getCategories, topTags as getTopTags } from '@/lib/search-catalog'
import Link from 'next/link'
import type { Metadata } from 'next'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import styles from './page.module.css'

export const runtime = 'edge'
export const dynamicParams = true
export const dynamic = 'force-dynamic'

// Preserve old software bookmarks, but don't promote them as multiplayer games.
const legacy: Record<string, string> = {
  education: 'Education',
  utilities: 'Utilities',
  'game-development': 'Game Development',
  'audio-production': 'Audio Production',
  'video-production': 'Video Production',
  'photo-editing': 'Photo Editing',
  'animation--modeling': 'Animation & Modeling',
  'design--illustration': 'Design & Illustration',
}
async function getGenreData(slug: string) {
  const category = (await getCategories()).find((g) => g.slug === slug)
  return category && { genreName: category.name, games: category.games }
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const data = await getGenreData(slug)

  if (Object.hasOwn(legacy, slug))
    return {
      title: legacy[slug] + ' · Steam 도구 목록 | Guildeline',
      description: '기존 Steam 도구 목록을 보거나 멀티플레이 장르별 추천으로 이동하세요.',
      alternates: { canonical: '/genre/' + slug },
      robots: { index: false },
    }
  if (!data) {
    return { title: '장르를 찾을 수 없습니다 | Guildeline', robots: { index: false } }
  }

  return {
    title: `스팀 ${data.genreName} 멀티게임 추천 ${data.games.length}선 | Guildeline`,
    description: `${data.games
      .slice(0, 3)
      .map((g) => g.name)
      .join(
        ', ',
      )} 등 함께할 스팀 ${data.genreName} 게임을 비교하세요. 게임별 태그와 비슷한 게임, 파티 모집과 후기를 확인할 수 있어요.`,
    alternates: { canonical: `/genre/${slug}` },
    openGraph: {
      images: [
        { url: '/opengraph-image', width: 1200, height: 630, alt: 'Guildeline — 스팀 취향 게임 추천' },
      ],
    },
  }
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default async function GenreSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getGenreData(slug)

  if (Object.hasOwn(legacy, slug)) {
    const { data: tools } = await supabase
      .from('games_cache')
      .select('appid,name')
      .contains('genres', [legacy[slug]])
      .order('name')
      .limit(20)
    return (
      <main className={styles.page} id="main-content">
        <div className={styles.inner}>
          <h1 className={styles.title}>{legacy[slug]} · Steam 도구 목록</h1>
          <p className={styles.definition}>
            기존에 분류한 소프트웨어 목록입니다. <Link href="/genre">멀티게임 장르별 탐색 →</Link>
          </p>
          <ul className={styles.gameGrid}>
            {tools?.map((t) => (
              <li key={t.appid}>
                <a className={styles.gameCard} href={'https://store.steampowered.com/app/' + t.appid + '/'}>
                  {t.name} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </main>
    )
  }
  if (!data) notFound()

  const { genreName, games } = data

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'

  const top3Names = games
    .slice(0, 3)
    .map((g) => g.name)
    .join(', ')

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: `스팀 ${genreName} 멀티게임 추천 ${games.length}선`,
        numberOfItems: games.length,
        itemListElement: games.map((game, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: game.name,
          url: `${baseUrl}/games/${game.appid}`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '홈', item: baseUrl },
          { '@type': 'ListItem', position: 2, name: '장르', item: `${baseUrl}/genre` },
          { '@type': 'ListItem', position: 3, name: genreName },
        ],
      },
    ],
  }

  return (
    <main className={styles.page} id="main-content">
      <div className={styles.inner}>
        <JsonLd data={jsonLd} />

        <Breadcrumb
          items={[{ label: '홈', href: '/' }, { label: '장르', href: '/genre' }, { label: genreName }]}
        />

        <h1 className={styles.title}>
          스팀 {genreName} 멀티게임 추천 {games.length}선
        </h1>

        {/* Definition block — AI SEO (C12) */}
        {games.length > 0 && (
          <p className={styles.definition}>
            {top3Names} 등 {genreName} 장르에서 멀티플레이 태그의 비중과 태그 참여도를 함께 반영해 골랐어요.
            제목을 누르면 비슷한 게임과 함께할 파티를 확인할 수 있어요.
          </p>
        )}

        {games.length === 0 ? (
          <p className={styles.emptyMsg}>이 장르에 해당하는 게임 데이터가 없습니다.</p>
        ) : (
          <>
            <ol className={styles.gameGrid} aria-label={`${genreName} 게임 목록`}>
              {games.slice(0, 10).map((game, i) => {
                const topTags = game.tags ? getTopTags(game.tags, 3) : []
                return (
                  <li key={game.appid}>
                    <Link prefetch={false} href={`/games/${game.appid}`} className={styles.gameCard}>
                      <span className={styles.rank}>{i + 1}</span>
                      <span className={styles.cardBody}>
                        <span className={styles.gameName}>{game.name}</span>
                        {topTags.length > 0 && <span className={styles.gameTags}>{topTags.join(' · ')}</span>}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>

            {games.length > 10 && (
              <ol className={styles.gameGrid} start={11} aria-label={`${genreName} 게임 목록 (계속)`}>
                {games.slice(10).map((game, i) => {
                  const topTags = game.tags ? getTopTags(game.tags, 3) : []
                  return (
                    <li key={game.appid}>
                      <Link prefetch={false} href={`/games/${game.appid}`} className={styles.gameCard}>
                        <span className={styles.rank}>{i + 11}</span>
                        <span className={styles.cardBody}>
                          <span className={styles.gameName}>{game.name}</span>
                          {topTags.length > 0 && (
                            <span className={styles.gameTags}>{topTags.join(' · ')}</span>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ol>
            )}
          </>
        )}

        <section className={styles.communitySection} aria-labelledby="community-heading">
          <h2 id="community-heading" className={styles.sectionTitle}>
            {genreName} 게임을 좋아하는 유저들
          </h2>
          <p className={styles.communityPlaceholder}>
            <Link href="/community">모집 중인 파티 보기 →</Link> ·{' '}
            <Link href="/community?tab=reviews">멀티플레이 후기 읽기 →</Link>
          </p>
        </section>

        {/* CTA */}
        <div className={styles.ctaSection}>
          <Link href="/tonight" className={styles.ctaLink}>
            모임 인원으로 다시 추천받기 →
          </Link>
        </div>
      </div>
    </main>
  )
}
