import { alternatives } from '@/lib/alternatives'
import { optionLabel } from '@/lib/locale'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import type { Metadata } from 'next'
import Link from '@/app/components/Locale'
import Image from 'next/image'
import { isAppId, type Feed } from '@/lib/community'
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
    const editorial = alternatives(id, en)
    const matched = related.length
      ? related
      : [...new Set(guides.flatMap((c) => c.ids))]
          .filter((n) => String(n) !== id)
          .slice(0, 10)
          .map((n) => ({
            appid: String(n),
            name: featured.get(String(n))!.title,
            different: [] as string[],
            reasons: guides.filter((c) => c.ids.includes(n)).map((c) => c.label),
          }))
    const extra = editorial?.picks ?? []
    const similar = [
      ...extra.map(({ appid, name, focus }) => ({
        appid,
        name,
        reasons: [focus],
        different: [] as string[],
      })),
      ...matched.filter((g) => !extra.some((p) => p.appid === g.appid)),
    ].slice(0, 10)
    const title = en ? note?.title || facts?.alias || game.name : displayTitle(id, game.name)
    const titleText =
      editorial?.title ??
      (similar.length
        ? en
          ? `Games like ${title} on Steam`
          : `${title} 비슷한 게임 추천`
        : title + (en ? ' on Steam' : ' 스팀 게임 정보'))
    const tags = topTags(game.tags)
    const first = similar[0]
    const relatedNames = similar
      .slice(0, 3)
      .map((g) => g.name)
      .join(', ')
    const features = first?.reasons.join(' · ')
    const description =
      editorial?.summary ??
      (first
        ? en
          ? `Compare ${title} with ${relatedNames}. Explore shared features such as ${features}, find teammates and start a poll.`
          : `${title} 팬을 위한 비슷한 스팀 게임 ${similar.length}개를 비교하세요. ${relatedNames} 등의 공통점과 차이, 파티 모집과 후기를 확인할 수 있어요.`
        : en
          ? `Explore ${title} on Steam. Read player comments and compare tags with friends.`
          : `${title}의 스팀 태그와 이용자 댓글을 확인하고 친구들과 플레이할 게임을 고르세요.`)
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
      editorial,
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
    const title =
        data.titleText +
        (data.play.length && !data.editorial && data.titleText.length < 32
          ? en
            ? ' · Find teammates'
            : ' · 게임 친구 찾기'
          : '') +
        ' | Guildeline',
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
    return data as Feed | null
  }

  async function Page({ params }: Props) {
    const { appid } = await params
    const data = await loadGame(appid)
    if (!data) notFound()
    const { game, note, guides, similar, title, titleText, tags, play, byTags, editorial } = data
    const otherGames = similar.slice(editorial?.picks.length ?? 0)
    const feed = await readRatings(appid)
    const stats = feed?.stats
    const open = feed?.rooms?.filter((r) => r.members < r.capacity).slice(0, 3)
    const name = en ? title : title.split(' (')[0]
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
          description: data.description,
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
            { '@type': 'ListItem', position: 2, name: en ? 'Games' : '게임', item: base + '/games' },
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
                { label: en ? 'Games' : '게임', href: '/games' },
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
                {editorial && <p className={styles.summary}>{editorial.summary}</p>}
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
              {en ? 'Find friends to play ' + name : name + ' 같이 할 사람 찾기'}
            </h2>
            {note && (
              <p className={styles.advice}>
                <strong>{note.plan}</strong> · {note.note}
              </p>
            )}
            {guides.length > 0 && (
              <p className={styles.advice}>
                {en ? 'Group ideas' : '이 게임이 어울리는 모임'} · {guides.map((g) => g.label).join(' / ')}
              </p>
            )}
            {!!open?.length && (
              <div className={styles.actions}>
                {open.map((r) => (
                  <Link key={r.id} prefetch={false} href={'/community?room=' + r.id}>
                    {r.title} · {r.members}/{r.capacity} · {optionLabel(r.mic, en)} →
                  </Link>
                ))}
              </div>
            )}
            {feed?.reviews?.slice(0, 2).map((r, i) => (
              <blockquote key={i} className={styles.advice}>
                ★ {r.rating} · {optionLabel(r.team, en)}　{r.body}
              </blockquote>
            ))}
            <div className={styles.actions}>
              <Link prefetch={false} href={'/community/friends?game=' + appid}>
                {en ? 'Find gaming friends' : '게임 친구 찾기'}
              </Link>
              <Link href={room}>{en ? 'Find or host a party' : '파티 찾기 · 방 만들기'}</Link>
              <Link prefetch={false} href={'/community/board?game=' + appid}>
                {en ? 'Discussions' : '게임 이야기'}
              </Link>
              <Link href={room + '&tab=reviews'}>
                {stats?.count && stats.average
                  ? '★ ' + stats.average.toFixed(1) + ' / 5 · ' + stats.count + (en ? ' players' : '명')
                  : en
                    ? 'Multiplayer reviews'
                    : '멀티플레이 후기'}{' '}
                {en ? '→' : '보기'}
              </Link>
              <Link
                href={voteLink(
                  editorial
                    ? editorial.picks.map((p) => p.appid)
                    : [appid, ...similar.slice(0, 3).map((g) => g.appid)],
                )}
              >
                {editorial
                  ? en
                    ? 'Vote on these 3 alternatives →'
                    : '비교한 3개로 투표하기 →'
                  : en
                    ? 'Add to poll →'
                    : '투표 후보로 담기 →'}
              </Link>
            </div>
          </section>
          {editorial && (
            <section className={styles.picks} aria-labelledby="shortlist-heading">
              <h2 id="shortlist-heading">{editorial.question}</h2>
              <p className={styles.advice}>{editorial.advice}</p>
              <ol>
                {editorial.picks.map((p) => (
                  <li key={p.appid}>
                    <Link href={'/games/' + p.appid} prefetch={false}>
                      <Image
                        unoptimized
                        width={460}
                        height={215}
                        alt=""
                        src={image(p.appid)}
                        loading="lazy"
                      />
                      <div>
                        <span>{p.focus}</span>
                        <h3>
                          {p.name} <span aria-hidden>↗</span>
                        </h3>
                        <p>{p.comparison}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {otherGames.length > 0 ? (
            <section className={styles.section} aria-labelledby="similar-heading">
              <h2 id="similar-heading" className={styles.sectionTitle}>
                {en
                  ? `${otherGames.length} ${editorial ? 'more ' : ''}games like ${game.name}`
                  : `${game.name} 비슷한 게임 ${otherGames.length}개${editorial ? ' 더 보기' : ''}`}
              </h2>
              <p className={styles.advice}>
                {byTags
                  ? en
                    ? 'We compare the top 12 tags by vote weight. Look for tags that both games share and ones that only appear in the other game’s top 12.'
                    : '스팀 태그 상위 12개의 투표 비중을 비교했어요. 두 게임의 공통 태그와 추천작의 상위 12개에만 드는 태그를 구분했어요.'
                  : en
                    ? 'These games suit the same group in our guides.'
                    : '같은 모임 조건으로 가이드에서 함께 고른 게임이에요.'}
              </p>
              <ul className={styles.gameGrid}>
                {otherGames.map((g) => (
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
                        <span className={styles.gameTags}>
                          <b>{en ? 'Shared' : '공통'}</b> {g.reasons.join(' · ')}
                        </span>
                        {g.different.length > 0 && (
                          <span className={styles.gameTags}>
                            <b>{en ? 'Distinct' : '차이'}</b> {g.different.join(' · ')}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            !editorial && (
              <p className={styles.advice}>
                {en ? 'We need more tags to compare games.' : '아직 비교에 필요한 태그가 부족해요.'}{' '}
                <Link href="/tonight">
                  {en ? 'Pick by group size and time →' : '인원과 시간으로 추천받기 →'}
                </Link>
              </p>
            )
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
