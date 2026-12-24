import PublisherScript from '@/app/components/PublisherScript'
import { Suspense } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import JsonLd from './components/JsonLd'
import { ArrowUpRight, UsersRound, Sparkles, BookOpen } from 'lucide-react'
import SteamShelf from './components/SteamShelf'
import RecommendationForm from './components/RecommendationForm'
import SavedGames from './components/SavedGames'
import styles from './discovery.module.css'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://guildeline.com'

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${BASE_URL}/#website`, url: BASE_URL, name: 'Guildeline' },
    {
      '@type': 'WebApplication', '@id': `${BASE_URL}/#app`,
      name: 'Guildeline', description: '스팀 플레이 기록과 예산을 기반으로 내 취향에 맞는 게임을 추천해 드립니다.',
      url: BASE_URL, applicationCategory: 'GameApplication', operatingSystem: 'Web',
    },
    { '@type': 'Organization', '@id': `${BASE_URL}/#org`, name: 'Guildeline', url: BASE_URL },
  ],
}

export default function Home() {
  return (
    <main id="main-content" className={styles.home}>
      <PublisherScript />
      <JsonLd data={homeJsonLd} />
      <header className={styles.bar}>
        <div className={styles.shell}>
          <Link className={styles.logo} href="/" aria-label="Guildeline 홈">
            <Image src="/guildeline-logo.png" width={36} height={36} alt="" unoptimized />
            <span><b>GUILD</b>ELINE</span>
          </Link>
          <nav aria-label="주 메뉴">
            <a href="#explore">게임 탐색</a>
            <Link href="/squad">스쿼드 분석</Link>
            <a href="#personal">내 취향 추천</a>
            <Link href="/genre">장르별 탐색</Link>
            <Link href="/blog">게임 가이드</Link>
          </nav>
        </div>
      </header>
      <div className={styles.shell}>
        <section className={styles.hero}>
          <Image unoptimized priority fill alt="" src="/hub-art/camp.png" />
          <div>
            <span className={styles.kicker}><UsersRound size={19}/> MULTIPLAYER HUB</span>
            <h1>오늘, <em>같이 한 판</em> 어때요?</h1>
            <p>친구들과 함께 가진 게임을 찾고, 플레이 기록으로 취향을 비교해 보세요.</p>
            <div className={styles.actions}>
              <Link href="/squad"><UsersRound size={20}/>스쿼드 분석</Link>
              <a href="#personal"><Sparkles size={19}/>내 취향 추천</a>
            </div>
          </div>
        </section>
        <SteamShelf />
        <section className={styles.personal} id="personal">
          <div>
            <span className={styles.kicker}>FOR YOU</span>
            <h2>내 기록으로 찾는 다음 게임</h2>
            <p>오래 플레이한 게임에서 자주 겹친 태그를 찾아요. 같은 액션 게임이라도 협동을 즐겼는지, 혼자 탐험하는 시간이 길었는지에 따라 추천 후보가 달라져요.</p>
            <p>Steam 프로필이 비공개라면 직접 게임과 플레이 시간을 입력할 수 있어요. 다음에 살 게임을 찾을 때는 예산도 정해 보세요.</p>
          </div>
          <Suspense fallback={<p>추천 양식을 준비하고 있어요.</p>}>
            <RecommendationForm />
          </Suspense>
        </section>
        <section className={styles.reading}>
          <div className={styles.titleRow}>
            <h2><BookOpen aria-hidden /> 함께 고르는 법</h2>
            <Link href="/blog">가이드 전체 보기 <ArrowUpRight size={16}/></Link>
          </div>
          <div className={styles.articles}>
            <Link href="/blog/squad-playbook"><small>01 · 스쿼드</small>
              <h3>네 명 중 한 명만 게임이 없다면?</h3>
              <p>공통 보유 목록에는 보이지 않는 후보까지 비교해, 누구도 무리해서 구매하지 않는 방법을 알아봅니다.</p></Link>
            <Link href="/blog/coop-games"><small>02 · 협동</small>
              <h3>친구와 어떤 방식으로 협동할까?</h3>
              <p>동시에 움직여야 하는 퍼즐부터 각자 역할을 나눠 맡는 생존 게임까지, 우리 팀에 맞는 방식을 찾아보세요.</p></Link>
            <Link href="/blog/steam-sale-guide"><small>03 · 예산</small>
              <h3>할인할 때 사 두는 게 좋을까?</h3>
              <p>찜 목록과 가격 기록을 활용해 지금 필요한 게임과 다음 세일까지 기다려도 될 게임을 구분합니다.</p></Link>
          </div>
        </section>
      </div>
      <Suspense fallback={null}><SavedGames /></Suspense>
    </main>
  )
}
