import { supabase } from '@/lib/supabase'
import { notFound } from 'next/navigation'
import { getCategories, topTags as getTopTags } from '@/lib/search-catalog'
import Link from '@/app/components/Locale'
import type { Metadata } from 'next'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import styles from './page.module.css'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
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
    const category = (await getCategories(en)).find((g) => g.slug === slug)
    return category && { genreName: category.name, games: category.games }
  }
  async function buildMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params
    const data = await getGenreData(slug)

    if (Object.hasOwn(legacy, slug))
      return {
        title: legacy[slug] + (en ? ' · Steam tools | Guildeline' : ' · Steam 도구 목록 | Guildeline'),
        description: en
          ? 'Browse the older software directory or discover multiplayer genres.'
          : '기존 Steam 도구 목록을 보거나 멀티플레이 장르별 추천으로 이동하세요.',
        alternates: { canonical: '/genre/' + slug },
        robots: { index: false },
      }
    if (!data) {
      return {
        title: en ? 'Genre not found | Guildeline' : '장르를 찾을 수 없습니다 | Guildeline',
        robots: { index: false },
      }
    }

    return {
      title: en
        ? `${data.games.length} multiplayer ${data.genreName} games on Steam | Guildeline`
        : `스팀 ${data.genreName} 멀티게임 추천 ${data.games.length}선 | Guildeline`,
      description: en
        ? `Compare multiplayer ${data.genreName} games like ${data.games
            .slice(0, 3)
            .map((g) => g.name)
            .join(', ')}. Browse tags, related games, parties and reviews.`
        : `${data.games
            .slice(0, 3)
            .map((g) => g.name)
            .join(
              ', ',
            )} 등 함께할 스팀 ${data.genreName} 게임을 비교하세요. 게임별 태그와 비슷한 게임, 파티 모집과 후기를 확인할 수 있어요.`,
      alternates: { canonical: `/genre/${slug}` },
      openGraph: {
        images: [
          {
            url: en ? '/hub-art/camp.png' : '/opengraph-image',
            width: 1200,
            height: 630,
            alt: en ? 'Guildeline — Steam game discovery' : 'Guildeline — 스팀 취향 게임 추천',
          },
        ],
      },
    }
  }

  // ── Page ─────────────────────────────────────────────────────────────────────

  async function Page({ params }: { params: Promise<{ slug: string }> }) {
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
            <h1 className={styles.title}>
              {legacy[slug]} {en ? '· Steam tools' : '· Steam 도구 목록'}
            </h1>
            <p className={styles.definition}>
              {en ? 'This is our older directory of Steam software.' : '기존에 분류한 소프트웨어 목록입니다.'}{' '}
              <Link href="/genre">{en ? 'Browse multiplayer genres →' : '멀티게임 장르별 탐색 →'}</Link>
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

    const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com') + (en ? '/en' : '')

    const top3Names = games
      .slice(0, 3)
      .map((g) => g.name)
      .join(', ')

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'ItemList',
          name: en
            ? `${games.length} multiplayer ${genreName} games on Steam`
            : `스팀 ${genreName} 멀티게임 추천 ${games.length}선`,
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
            { '@type': 'ListItem', position: 1, name: en ? 'Home' : '홈', item: baseUrl },
            { '@type': 'ListItem', position: 2, name: en ? 'Genres' : '장르', item: `${baseUrl}/genre` },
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
            items={[
              { label: en ? 'Home' : '홈', href: '/' },
              { label: en ? 'Genres' : '장르', href: '/genre' },
              { label: genreName },
            ]}
          />

          <h1 className={styles.title}>
            {en
              ? `${games.length} multiplayer ${genreName} games on Steam`
              : `스팀 ${genreName} 멀티게임 추천 ${games.length}선`}
          </h1>

          {/* Definition block — AI SEO (C12) */}
          {games.length > 0 && (
            <p className={styles.definition}>
              {top3Names} {en ? 'and other' : '등'} {genreName}{' '}
              {en
                ? 'titles were selected by multiplayer tag strength and number of votes. Select a game for similar titles and parties.'
                : '장르에서 멀티플레이 태그의 비중과 태그 참여도를 함께 반영해 골랐어요. 제목을 누르면 비슷한 게임과 함께할 파티를 확인할 수 있어요.'}
            </p>
          )}

          {games.length === 0 ? (
            <p className={styles.emptyMsg}>
              {en ? 'There are no games in this genre yet.' : '이 장르에 해당하는 게임 데이터가 없습니다.'}
            </p>
          ) : (
            <>
              <ol
                className={styles.gameGrid}
                aria-label={en ? `${genreName} games` : `${genreName} 게임 목록`}
              >
                {games.slice(0, 10).map((game, i) => {
                  const topTags = game.tags ? getTopTags(game.tags, 3) : []
                  return (
                    <li key={game.appid}>
                      <Link prefetch={false} href={`/games/${game.appid}`} className={styles.gameCard}>
                        <span className={styles.rank}>{i + 1}</span>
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

              {games.length > 10 && (
                <ol
                  className={styles.gameGrid}
                  start={11}
                  aria-label={en ? `More ${genreName} games` : `${genreName} 게임 목록 (계속)`}
                >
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
              {genreName} {en ? ' players' : '게임을 좋아하는 유저들'}
            </h2>
            <p className={styles.communityPlaceholder}>
              <Link href="/community">{en ? 'Find open parties →' : '모집 중인 파티 보기 →'}</Link> ·{' '}
              <Link href="/community?tab=reviews">
                {en ? 'Read multiplayer reviews →' : '멀티플레이 후기 읽기 →'}
              </Link>
            </p>
          </section>

          {/* CTA */}
          <div className={styles.ctaSection}>
            <Link href="/tonight" className={styles.ctaLink}>
              {en ? 'Get picks for your group size →' : '모임 인원으로 다시 추천받기 →'}
            </Link>
          </div>
        </div>
      </main>
    )
  }

  async function generateMetadata(props: Parameters<typeof buildMetadata>[0]) {
    return pageMeta(await buildMetadata(props), en)
  }

  return { Page, generateMetadata }
}
