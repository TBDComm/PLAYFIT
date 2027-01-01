import { cache } from 'react'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import Link from '@/app/components/Locale'
import type { Metadata } from 'next'
import { createServerClient } from '@supabase/ssr'
import { getSquadSession, getPublicProfileLite } from '@/lib/supabase'
import { getPlayerSummaries } from '@/lib/steam'

const loadSquadSession = cache((token: string) => getSquadSession(token))
import ThumbnailImage from '@/app/result/[id]/ThumbnailImage'
import CopyUrlButton from './CopyUrlButton'
import NameSessionForm from './NameSessionForm'
import resultStyles from '@/app/result/[id]/page.module.css'
import styles from './page.module.css'
import type { SquadRecommendationCard } from '@/types'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  interface Props {
    params: Promise<{ token: string }>
  }

  async function buildMetadata({ params }: Props): Promise<Metadata> {
    const { token } = await params
    const session = await loadSquadSession(token)
    if (!session) {
      return {
        robots: { index: false },
        title: en ? 'Squad not found — Guildeline' : 'Squad를 찾을 수 없어요 — Guildeline',
      }
    }
    const title = session.session_name
      ? `${session.session_name} — Guildeline`
      : en
        ? `Squad match ${session.avg_match_score}% — Guildeline`
        : `스쿼드 평균 ${session.avg_match_score}% 일치 — Guildeline`
    return {
      title,
      robots: { index: false, follow: false },
      alternates: { canonical: null },
      description: en
        ? `${session.member_count} players. Shared tags include ${session.top_shared_tags.slice(0, 3).join(', ')}`
        : `${session.member_count}명의 취향 분석 결과. 공통 태그: ${session.top_shared_tags.slice(0, 3).join(', ')}`,
    }
  }

  function getScoreClass(score: number): string {
    if (score >= 80) return resultStyles.scoreHigh
    if (score >= 60) return resultStyles.scoreMid
    return resultStyles.scoreLow
  }

  function PriceLabel({ card }: { card: SquadRecommendationCard }) {
    if (card.is_free) return <span className={styles.miniCardFree}>{en ? 'Free' : '무료'}</span>
    if (card.price_krw != null) {
      return (
        <span className={styles.miniCardPrice}>
          ₩{new Intl.NumberFormat(en ? 'en-US' : 'ko-KR').format(card.price_krw)}
        </span>
      )
    }
    return null
  }

  async function Page({ params }: Props) {
    const { token } = await params
    const cookieStore = await cookies()

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } },
    )

    const [
      session,
      {
        data: { user: authUser },
      },
    ] = await Promise.all([loadSquadSession(token), supabase.auth.getUser()])
    if (!session) notFound()

    const isHost = !!authUser && authUser.id === session.host_user_id

    const [nameMap, hostProfile] = await Promise.all([
      getPlayerSummaries(session.member_steam_ids),
      session.host_user_id ? getPublicProfileLite(session.host_user_id) : Promise.resolve(null),
    ])

    const cards: SquadRecommendationCard[] = Array.isArray(session.result_cards)
      ? (session.result_cards as SquadRecommendationCard[])
      : []

    const memberPicks = session.member_picks ?? {}
    const popularMultiplayer: SquadRecommendationCard[] = Array.isArray(session.popular_multiplayer)
      ? (session.popular_multiplayer as SquadRecommendationCard[])
      : []

    const dateFormatted = new Intl.DateTimeFormat(en ? 'en-US' : 'ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(session.created_at))

    return (
      <main id="main-content" className={resultStyles.main}>
        {/* Header */}
        <header className={resultStyles.header}>
          <Link href="/" className={resultStyles.backLink}>
            {en ? '← Home' : '← 홈으로'}
          </Link>
          <div className={styles.headerRight}>
            <time className={resultStyles.headerDate} dateTime={session.created_at}>
              {dateFormatted}
            </time>
            <CopyUrlButton />
          </div>
        </header>

        {/* Session name — display for all, edit only for host */}
        {session.session_name && !isHost && (
          <div className={styles.nameSection}>
            <p className={styles.nameDisplay}>{session.session_name}</p>
          </div>
        )}
        {isHost && <NameSessionForm token={token} initialName={session.session_name} />}

        {/* Summary */}
        <section className={resultStyles.summarySection}>
          <div className={styles.scoreHero}>
            <h1 className={styles.scoreHeroLabel}>{en ? 'Average match' : '평균 취향 일치율'}</h1>
            <p
              className={styles.scoreHeroNumber}
              aria-label={en ? `${session.avg_match_score} percent` : `${session.avg_match_score}퍼센트`}
            >
              {session.avg_match_score}%
            </p>
          </div>

          <p className={resultStyles.heroSubtitle}>
            {session.member_count}
            {en ? ' players' : '명 스쿼드'}
            {session.budget_krw
              ? en
                ? ` · Up to ₩${new Intl.NumberFormat('en-US').format(session.budget_krw)}`
                : ` · ${new Intl.NumberFormat('ko-KR').format(session.budget_krw)}원 이하`
              : ''}
            {session.free_only ? (en ? ' · Free games only' : ' · 무료 게임만') : ''}
          </p>

          {hostProfile && session.host_user_id && (
            <p className={styles.hostLine}>
              <Link href={`/users/${session.host_user_id}`} className={styles.hostLink}>
                {hostProfile.display_name?.trim() || (en ? 'Anonymous player' : '익명 게이머')}
                {en ? '’s profile →' : '님의 취향 보기 →'}
              </Link>
            </p>
          )}

          {/* 멤버별 매치 스코어 pill */}
          <div className={styles.memberScores} aria-label={en ? 'Match by player' : '멤버별 취향 일치율'}>
            {Object.entries(session.match_scores).map(([steamId, score]) => {
              const name = nameMap.get(steamId) ?? `#${steamId.slice(-4)}`
              return (
                <span
                  key={steamId}
                  className={`${styles.memberPill} ${getScoreClass(score as number)}`}
                  title={steamId}
                >
                  {name} · {score as number}%
                </span>
              )
            })}
          </div>

          {/* 공통 태그 */}
          <div className={styles.tagSection}>
            <p className={styles.tagSectionTitle}>{en ? 'Shared favorites' : '모두가 좋아하는 태그'}</p>
            <div>
              {session.top_shared_tags.map((tag) => (
                <span key={tag} className={resultStyles.tagPill}>
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* 취향 갈림 태그 */}
          {session.conflict_tags.length > 0 && (
            <div className={styles.tagSection}>
              <p className={styles.tagSectionTitle}>{en ? 'Where tastes differ' : '취향이 갈리는 태그'}</p>
              <div>
                {session.conflict_tags.map((tag) => (
                  <span key={tag} className={`${resultStyles.tagPill} ${styles.conflictPill}`}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 그룹 추천 카드 목록 */}
        {session.result_cards.length > 0 && (
          <Link
            className={styles.ctaLink}
            href={
              '/tonight?players=' +
              session.member_count +
              '&games=' +
              session.result_cards
                .slice(0, 8)
                .map((g) => g.appid)
                .join(',') +
              '#shortlist'
            }
          >
            {en ? 'Draw a game or start a poll →' : '추천 게임으로 뽑기 · 친구 투표 →'}
          </Link>
        )}
        <ul className={resultStyles.resultsContainer}>
          {cards.map((card, index) => (
            <li
              key={card.appid}
              className={resultStyles.card}
              style={{ '--animation-order': index } as React.CSSProperties}
            >
              <div className={resultStyles.thumbnailWrap}>
                <ThumbnailImage appid={card.appid} name={card.name} priority={index < 3} />
              </div>
              <div className={resultStyles.cardBody}>
                <h2 className={resultStyles.cardName}>{card.name}</h2>
                {card.match_score != null && (
                  <strong style={{ color: 'var(--accent)' }}>
                    {en ? 'Squad fit' : '스쿼드 적합도'} {card.match_score}
                    {en ? ' pts' : '점'}
                  </strong>
                )}
                <hr className={resultStyles.cardDivider} />
                <div className={resultStyles.meta}>
                  {card.is_free ? (
                    <span className={`${resultStyles.price} ${resultStyles.free}`}>
                      {en ? 'Free' : '무료'}
                    </span>
                  ) : card.price_krw != null ? (
                    <span className={resultStyles.price}>
                      ₩{new Intl.NumberFormat(en ? 'en-US' : 'ko-KR').format(card.price_krw)}
                    </span>
                  ) : (
                    <span className={resultStyles.priceUnknown}>
                      {en ? 'Price unavailable' : '가격 정보 없음'}
                    </span>
                  )}
                  {card.metacritic_score != null && (
                    <span className={`${resultStyles.score} ${getScoreClass(card.metacritic_score)}`}>
                      <span className={resultStyles.scoreLabelFull}>Metacritic Score</span>
                      <span className={resultStyles.scoreLabelShort}>MC</span>
                      &nbsp;{card.metacritic_score}
                    </span>
                  )}
                </div>
                <div className={resultStyles.cardMiddle}>
                  <p className={resultStyles.reason}>
                    {en
                      ? [
                          (card.tag_snapshot ?? []).slice(0, 3).join(' · ') || 'Multiplayer pick',
                          card.is_free
                            ? 'Free to play'
                            : card.price_krw
                              ? 'Estimated cost for ' +
                                session.member_count +
                                ' players · ₩' +
                                (session.member_count * card.price_krw).toLocaleString('en-US')
                              : 'Check price on Steam',
                        ].join(' — ')
                      : card.reason}
                  </p>
                  <div className={resultStyles.cardTags}>
                    {(card.tag_snapshot ?? []).map((tag: string) => (
                      <span key={tag} className={resultStyles.tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <a
                  href={card.store_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={resultStyles.storeLink}
                >
                  {en ? 'View on Steam →' : 'Steam에서 보기 →'}
                </a>
              </div>
            </li>
          ))}
        </ul>

        {/* analysisReason — 그룹 취향 요약 */}
        {session.analysis_reason && (
          <section className={styles.analysisReasonSection}>
            <h2 className={styles.analysisReasonHeading}>{en ? 'Group preferences' : '그룹 취향 요약'}</h2>
            <p className={styles.analysisReason}>
              {en
                ? 'Scores combine average player similarity (65%), the lowest player similarity (25%) and shared group preferences (10%). Check Steam for player limits, online modes, passes and final prices.'
                : session.analysis_reason}
            </p>
          </section>
        )}

        {/* 멤버별 픽 */}
        {Object.keys(memberPicks).length > 0 && (
          <section className={styles.memberPicksSection} aria-label={en ? 'Individual picks' : '멤버별 추천'}>
            <h2 className={styles.memberPicksTitle}>{en ? 'Picks by player' : '멤버별 취향 픽'}</h2>
            {Object.entries(memberPicks).map(([steamId, picks]) => {
              const memberName = nameMap.get(steamId) ?? `#${steamId.slice(-4)}`
              return (
                <div key={steamId} className={styles.memberPickGroup}>
                  <p className={styles.memberPickName}>{memberName}</p>
                  <div className={styles.memberPickCards}>
                    {picks.map((card) => (
                      <div key={card.appid} className={styles.miniCard}>
                        <p className={styles.miniCardName}>{card.name}</p>
                        {card.reason && (
                          <p className={styles.miniCardReason}>
                            {en
                              ? [
                                  (card.tag_snapshot ?? []).slice(0, 3).join(' · ') || 'Multiplayer pick',
                                  card.is_free
                                    ? 'Free to play'
                                    : card.price_krw
                                      ? 'Estimated cost for ' +
                                        session.member_count +
                                        ' players · ₩' +
                                        (session.member_count * card.price_krw).toLocaleString('en-US')
                                      : 'Check price on Steam',
                                ].join(' — ')
                              : card.reason}
                          </p>
                        )}
                        <div className={styles.miniCardMeta}>
                          <PriceLabel card={card} />
                          <a
                            href={card.store_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.miniCardLink}
                          >
                            Steam →
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </section>
        )}

        {/* 스팀 인기 멀티플레이어 게임 */}
        {popularMultiplayer.length > 0 && (
          <section
            className={styles.popularSection}
            aria-label={en ? 'Popular multiplayer' : '스팀 인기 멀티플레이어'}
          >
            <h2 className={styles.popularTitle}>
              {en ? 'Popular multiplayer games on Steam' : '스팀 인기 멀티플레이어 게임'}
            </h2>
            <div className={styles.popularGrid}>
              {popularMultiplayer.map((card) => (
                <div key={card.appid} className={styles.miniCard}>
                  <p className={styles.miniCardName}>{card.name}</p>
                  <div className={styles.miniCardMeta}>
                    <PriceLabel card={card} />
                    {card.metacritic_score != null && (
                      <span className={`${styles.miniCardPrice} ${getScoreClass(card.metacritic_score)}`}>
                        MC {card.metacritic_score}
                      </span>
                    )}
                    <a
                      href={card.store_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.miniCardLink}
                    >
                      Steam →
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer — 바이럴 CTA */}
        <footer className={styles.squadFooter}>
          <Link href="/squad" className={styles.ctaLink}>
            {en ? 'Create your own squad →' : '나도 내 스쿼드 만들기 →'}
          </Link>
        </footer>
      </main>
    )
  }

  async function generateMetadata(props: Parameters<typeof buildMetadata>[0]) {
    return pageMeta(await buildMetadata(props), en)
  }

  return { Page, generateMetadata }
}
