import DiscoverLinks from './components/DiscoverLinks'
import PublisherScript from '@/app/components/PublisherScript'
import { Suspense } from 'react'
import Link from '@/app/components/Locale'
import Image from 'next/image'
import JsonLd from './components/JsonLd'
import { Dices, ArrowUpRight, UsersRound, MessagesSquare, BookOpen } from 'lucide-react'
import HubNav from './components/HubNav'
import SteamShelf from './components/SteamShelf'
import RecommendationForm from './components/RecommendationForm'
import SavedGames from './components/SavedGames'
import styles from './discovery.module.css'

export function localized(en: boolean) {
  const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com') + (en ? '/en' : '')

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${BASE_URL}/#website`, url: BASE_URL, name: 'Guildeline' },
      {
        '@type': 'WebApplication',
        '@id': `${BASE_URL}/#app`,
        name: 'Guildeline',
        description: en
          ? 'Find multiplayer Steam games for your group, compare libraries, join parties and vote with friends.'
          : '인원과 시간에 맞는 스팀 멀티게임을 고르고 공통 보유 게임 비교, 파티 모집과 친구 투표를 이용해 보세요.',
        url: BASE_URL,
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
      },
      { '@type': 'Organization', '@id': `${BASE_URL}/#org`, name: 'Guildeline', url: BASE_URL },
    ],
  }

  function Page() {
    return (
      <main id="main-content" className={styles.home}>
        <PublisherScript />
        <JsonLd data={homeJsonLd} />
        <HubNav />
        <div className={styles.shell}>
          <section className={styles.hero}>
            <Image unoptimized priority fill alt="" src="/hub-art/camp.png" />
            <div>
              <span className={styles.kicker}>
                <UsersRound size={19} /> MULTIPLAYER HUB
              </span>
              <h1>
                {en ? 'What should we' : '오늘,'} <em>{en ? 'play' : '같이 한 판'}</em>{' '}
                {en ? 'tonight?' : '어때요?'}
              </h1>
              <p>
                {en
                  ? 'Pick games that fit your group and schedule, then vote with friends.'
                  : '인원과 시간에 맞는 게임을 골라 친구들과 투표해 보세요.'}
              </p>
              <div className={styles.actions}>
                <Link href="/tonight">
                  <Dices size={20} />
                  {en ? 'Game night' : '오늘 뭐 하지?'}
                </Link>
                <Link href="/squad">
                  <UsersRound size={20} />
                  {en ? 'Compare libraries' : '공통 게임 찾기'}
                </Link>
                <Link prefetch={false} href="/community/friends">
                  <UsersRound size={19} />
                  {en ? 'Find friends' : '게임 친구 찾기'}
                </Link>
                <Link href="/community">
                  <MessagesSquare size={19} />
                  {en ? 'Find a party' : '파티 찾기'}
                </Link>
              </div>
            </div>
          </section>
          <SteamShelf />
          <section className={styles.personal} id="personal">
            <div>
              <span className={styles.kicker}>FOR YOU</span>
              <h2>{en ? 'Find your next favorite' : '내 기록으로 찾는 다음 게임'}</h2>
              <p>
                {en
                  ? 'We look for tags that show up across the games you play most. Two action fans might get different picks if one prefers co-op and the other spends hours exploring alone.'
                  : '오래 플레이한 게임에서 자주 겹친 태그를 찾아요. 같은 액션 게임이라도 협동을 즐겼는지, 혼자 탐험하는 시간이 길었는지에 따라 추천 후보가 달라져요.'}
              </p>
              <p>
                {en
                  ? 'Private Steam profile? Add your games and playtime by hand. Set a budget if you’re looking for something new.'
                  : 'Steam 프로필이 비공개라면 직접 게임과 플레이 시간을 입력할 수 있어요. 다음에 살 게임을 찾을 때는 예산도 정해 보세요.'}
              </p>
            </div>
            <Suspense fallback={<p>{en ? 'Loading recommendations…' : '추천 양식을 준비하고 있어요.'}</p>}>
              <RecommendationForm />
            </Suspense>
          </section>
          <section className={styles.reading}>
            <div className={styles.titleRow}>
              <h2>
                <BookOpen aria-hidden /> {en ? 'Choosing together' : '함께 고르는 법'}
              </h2>
              <Link href="/blog">
                {en ? 'All guides' : '가이드 전체 보기'} <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className={styles.articles}>
              <Link href="/blog/squad-playbook">
                <small>{en ? '01 · Libraries' : '01 · 스쿼드'}</small>
                <h3>
                  {en ? 'What if just one friend is missing the game?' : '네 명 중 한 명만 게임이 없다면?'}
                </h3>
                <p>
                  {en
                    ? 'Look beyond games everyone owns and find a plan that works for every budget.'
                    : '공통 보유 목록에는 보이지 않는 후보까지 비교해, 누구도 무리해서 구매하지 않는 방법을 알아봅니다.'}
                </p>
              </Link>
              <Link href="/blog/four-player-coop">
                <small>{en ? '02 · Co-op' : '02 · 협동'}</small>
                <h3>
                  {en
                    ? 'What can four players finish in an hour?'
                    : '4인 협동 게임, 한 시간에 어디까지 할까?'}
                </h3>
                <p>
                  {en
                    ? 'A puzzle, a mining run or a day on the farm. Pick a goal everyone can finish together.'
                    : '퍼즐 한 구간, 광산 임무 한 번, 농장의 하루 중 네 명이 함께 마무리할 수 있는 목표를 골라 보세요.'}
                </p>
              </Link>
              <Link href="/blog/steam-sale-guide">
                <small>{en ? '03 · Budget' : '03 · 예산'}</small>
                <h3>{en ? 'Is that sale worth it?' : '할인할 때 사 두는 게 좋을까?'}</h3>
                <p>
                  {en
                    ? 'Use your wishlist and price history to decide what to play now and what can wait.'
                    : '찜 목록과 가격 기록을 활용해 지금 필요한 게임과 다음 세일까지 기다려도 될 게임을 구분합니다.'}
                </p>
              </Link>
            </div>
          </section>
          <DiscoverLinks />
        </div>
        <Suspense fallback={null}>
          <SavedGames />
        </Suspense>
      </main>
    )
  }

  return { Page }
}
