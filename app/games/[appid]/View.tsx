import { optionLabel } from '@/lib/locale'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import type { Metadata } from 'next'
import Link from '@/app/components/Locale'
import Image from 'next/image'
import { isAppId } from '@/lib/community'
import { supabase, serviceSupabase } from '@/lib/supabase'
import { guideData, displayTitle, genreNames, genreSlug, voteLink } from '@/lib/discovery'
import { cachedGame, compareGames, topTags, type GameRow } from '@/lib/search-catalog'
import Breadcrumb from '@/app/components/Breadcrumb'
import JsonLd from '@/app/components/JsonLd'
import CommentsSection from './CommentsSection'
import styles from './page.module.css'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const { collections, featured } = guideData(en)

  const base = (process.env.NEXT_PUBLIC_BASE_URL || 'https://guildeline.com') + (en ? '/en' : '')
  const image = (id: string, type = 'header') =>
    'https://cdn.akamai.steamstatic.com/steam/apps/' + id + '/' + type + '.jpg'

  const loadGame = cache(async (id: string) => {
    if (!isAppId(id)) return null
    const [cached, night] = await Promise.all([
      supabase
        .from('games_cache')
        .select('appid,name,tags,genres')
        .eq('appid', id)
        .abortSignal(AbortSignal.timeout(3000))
        .maybeSingle(),
      serviceSupabase
        .from('tonight_games')
        .select('title,alias,minimum,maximum,channel,free,coop,pvp')
        .eq('id', Number(id))
        .abortSignal(AbortSignal.timeout(3000))
        .maybeSingle(),
    ])
    const facts = night.data
    let game: GameRow | null =
      cached.data ??
      cachedGame(id) ??
      (facts?.title ? { appid: id, name: facts.title, tags: null, genres: null } : null)
    if (!game) {
      if (cached.error || night.error) throw Error('Game lookup temporarily unavailable')
      return null
    }
    if (en && facts?.alias) game = { ...game, name: facts.alias }
    const note = featured.get(id)
    const guides = collections.filter((c) => c.ids.includes(Number(id)))
    const related = await compareGames(game)
    const similar = related.length
      ? related
      : [...new Set(guides.flatMap((c) => c.ids))]
          .filter((n) => String(n) !== id)
          .slice(0, 10)
          .map((n) => ({
            appid: String(n),
            name: featured.get(String(n))!.title,
            reasons: guides.filter((c) => c.ids.includes(n)).map((c) => c.label),
          }))
    const title = en ? note?.title || facts?.alias || game.name : displayTitle(id, game.name)
    const titleText =
      title +
      (similar.length
        ? en
          ? ' & similar games'
          : ' 비슷한 게임 추천'
        : en
          ? ' multiplayer guide'
          : ' 멀티플레이 정보')
    const tags = topTags(game.tags)
    const description = [
      title + (en ? ' play guide.' : ' 플레이 가이드.'),
      note?.plan,
      similar.length
        ? similar
            .slice(0, 3)
            .map((g) => g.name)
            .join(', ') +
          (en ? ' and more. Games to compare · ' : ' 등 함께 비교할 게임 ') +
          similar.length +
          (en ? '.' : '개를 확인하세요.')
        : '',
      en
        ? 'Vote with friends, find a party and read player reviews.'
        : '친구와 투표하고 파티와 실제 플레이 후기를 찾아보세요.',
    ]
      .filter(Boolean)
      .join(' ')
    const play = [
      note?.range ??
        (facts?.minimum && facts?.maximum
          ? facts.minimum + '~' + facts.maximum + (en ? ' players' : '인')
          : null),
      facts?.channel && optionLabel(facts.channel, en),
      note?.mode ?? (facts?.coop ? (en ? 'Co-op' : '협동') : facts?.pvp ? (en ? 'PvP' : '대결') : null),
      facts?.free || note?.free
        ? en
          ? 'Free to play'
          : '기본 무료'
        : note || facts
          ? en
            ? 'Check price on Steam'
            : '가격은 Steam에서 확인'
          : null,
    ].filter(Boolean)
    return {
      game,
      note,
      guides,
      similar,
      title,
      titleText,
      description,
      tags,
      play,
      byTags: related.length > 0,
    }
  })

  type Props = { params: Promise<{ appid: string }> }
  async function buildMetadata({ params }: Props): Promise<Metadata> {
    const { appid } = await params
    const data = await loadGame(appid)
    if (!data)
      return {
        title: en ? 'Game not found | Guildeline' : '게임을 찾을 수 없습니다 | Guildeline',
        robots: { index: false },
        alternates: { canonical: null },
      }
    const title = data.titleText + ' | Guildeline',
      description = data.description,
      url = '/games/' + appid
    return {
      title,
      description,
      alternates: { canonical: url },
      openGraph: { title, description, url, images: [image(appid)] },
      twitter: { card: 'summary_large_image', title, description, images: [image(appid)] },
      ...(!data.note && (data.tags.length < 4 || !data.similar.length) ? { robots: { index: false } } : {}),
    }
  }

  async function readRatings(id: string) {
    const { data } = await serviceSupabase
      .rpc('community_feed', { p_uid: null, p_game: Number(id), p_room: null, p_mine: false })
      .abortSignal(AbortSignal.timeout(2000))
    return data?.stats as { average: number | null; count: number } | undefined
  }

  async function Page({ params }: Props) {
    const { appid } = await params
    const data = await loadGame(appid)
    if (!data) notFound()
    const { game, note, guides, similar, title, titleText, tags, play, byTags } = data
    const stats = await readRatings(appid)
    const room = '/community?game=' + appid
    const store = 'https://store.steampowered.com/app/' + appid + '/'
    const genres = [
      ...new Set(
        (game.genres ?? [])
          .map((g) => Object.keys(genreNames).find((n) => genreSlug(n) === genreSlug(g)))
          .filter((g): g is string => !!g),
      ),
    ]
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'VideoGame',
          name: game.name,
          url: base + '/games/' + appid,
          sameAs: store,
          image: image(appid),
          genre: genres,
          ...(stats?.count && stats.average
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: stats.average,
                  ratingCount: stats.count,
                  bestRating: 5,
                },
              }
            : {}),
        },
        ...(similar.length
          ? [
              {
                '@type': 'ItemList',
                name: titleText,
                numberOfItems: similar.length,
                itemListElement: similar.map((g, i) => ({
                  '@type': 'ListItem',
                  position: i + 1,
                  name: g.name,
                  url: base + '/games/' + g.appid,
                })),
              },
            ]
          : []),
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: en ? 'Home' : '홈', item: base },
            { '@type': 'ListItem', position: 2, name: en ? 'Game' : '게임', item: base + '/genre' },
            { '@type': 'ListItem', position: 3, name: title },
          ],
        },
      ],
    }
    return (
      <main className={styles.page} id="main-content">
        <JsonLd data={jsonLd} />
        <div className={styles.hero}>
          <div className={styles.heroBgWrap} aria-hidden="true">
            <Image
              unoptimized
              width={1920}
              height={620}
              src={image(appid, 'library_hero')}
              alt=""
              className={styles.heroBg}
            />
          </div>
          <div className={styles.heroInner}>
            <Breadcrumb
              items={[
                { label: en ? 'Home' : '홈', href: '/' },
                { label: en ? 'Game' : '게임', href: '/genre' },
                { label: game.name },
              ]}
            />
            <div className={styles.heroLayout}>
              <div className={styles.heroCoverWrap}>
                <Image
                  unoptimized
                  src={image(appid, 'library_600x900')}
                  alt=""
                  className={styles.heroCover}
                  width={180}
                  height={270}
                />
              </div>
              <div className={styles.heroInfo}>
                <h1 className={styles.heroTitle}>{titleText}</h1>
                <div className={styles.genreRow}>
                  {genres.map((g) => (
                    <Link key={g} href={'/genre/' + genreSlug(g)} className={styles.genreChip}>
                      {en ? g : genreNames[g]}
                    </Link>
                  ))}
                </div>
                <div className={styles.heroTagRow}>
                  {(play.length ? play : tags.slice(0, 4)).map((label, i) => (
                    <span key={i} className={styles.heroTag}>
                      {label}
                    </span>
                  ))}
                </div>
                <a href={store} target="_blank" rel="noopener noreferrer" className={styles.steamBtn}>
                  {en ? 'View on Steam →' : 'Steam에서 보기 →'}
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className={styles.inner}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {note?.plan ?? (en ? 'Find teammates' : '함께할 사람 찾기')}
            </h2>
            {note && <p className={styles.advice}>{note.note}</p>}
            <div className={styles.actions}>
              <Link href={room}>{en ? 'Find or host a party' : '파티 찾기 · 방 만들기'}</Link>
              <Link href={room + '&tab=reviews'}>
                {stats?.count && stats.average
                  ? '★ ' + stats.average.toFixed(1) + ' / 5 · ' + stats.count + (en ? ' players' : '명')
                  : en
                    ? 'Multiplayer reviews'
                    : '멀티플레이 후기'}{' '}
                {en ? '→' : '보기'}
              </Link>
              <Link href={voteLink([appid, ...similar.slice(0, 3).map((g) => g.appid)])}>
                {en ? 'Add to poll →' : '투표 후보로 담기 →'}
              </Link>
            </div>
          </section>
          {similar.length > 0 ? (
            <section className={styles.section} aria-labelledby="similar-heading">
              <h2 id="similar-heading" className={styles.sectionTitle}>
                {en
                  ? `${similar.length} games like ${game.name}`
                  : `${game.name} 비슷한 게임 ${similar.length}개`}
              </h2>
              <p className={styles.advice}>
                {byTags
                  ? en
                    ? 'We compared the most prominent tags for both games. Each card shows the tags they share.'
                    : '두 게임에서 공통으로 두드러지는 태그를 비교했어요. 카드 아래에 겹치는 태그를 표시했어요.'
                  : en
                    ? 'These games suit the same group in our guides.'
                    : '같은 모임 조건으로 가이드에서 함께 고른 게임이에요.'}
              </p>
              <ul className={styles.gameGrid}>
                {similar.map((g) => (
                  <li key={g.appid}>
                    <Link href={'/games/' + g.appid} prefetch={false} className={styles.gameCard}>
                      <div className={styles.gameCardImg}>
                        <Image
                          unoptimized
                          src={image(g.appid)}
                          alt=""
                          className={styles.gameThumb}
                          width={460}
                          height={215}
                          loading="lazy"
                        />
                      </div>
                      <div className={styles.gameCardBody}>
                        <span className={styles.gameName}>{g.name}</span>
                        <span className={styles.gameTags}>{g.reasons.join(' · ')}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className={styles.advice}>
              {en ? 'We need more tags to compare games.' : '아직 비교에 필요한 태그가 부족해요.'}{' '}
              <Link href="/tonight">
                {en ? 'Pick by group size and time →' : '인원과 시간으로 추천받기 →'}
              </Link>
            </p>
          )}
          {tags.length > 0 && (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>
                {game.name} {en ? ' top tags' : '주요 태그'}
              </h2>
              <ul className={styles.tagList}>
                {tags.slice(0, 10).map((t) => (
                  <li key={t} className={styles.tagChip}>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className={styles.actions}>
            {guides.map((c) => (
              <Link key={c.slug} href={'/recommend/' + c.slug}>
                {c.label} {en ? ' game comparison' : '게임 비교'}
              </Link>
            ))}
            <Link href="/tonight">{en ? 'Game night →' : '오늘 뭐 하지? →'}</Link>
          </div>
          <CommentsSection appid={appid} />
          <div className={styles.ctaSection}>
            <Link href="/#recommend-form" className={styles.ctaLink}>
              {en ? 'Get picks from my play history →' : '내 플레이 기록으로 추천받기 →'}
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
