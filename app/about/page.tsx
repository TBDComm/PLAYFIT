import ContactEmail from '@/app/components/ContactEmail'
import Link from 'next/link'
import type { Metadata } from 'next'
import styles from '../legal.module.css'

export const runtime = 'edge'

export const metadata: Metadata = {
  title: '서비스 소개 — Guildeline',
  description: 'Guildeline은 Steam 플레이 기록과 예산을 바탕으로 게임을 추천해 주는 서비스입니다. 서비스 운영 주체와 목적을 소개합니다.',
  alternates: { canonical: '/about' },
}

export default function AboutPage() {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.backLogo} aria-label="GUILDELINE 홈으로">
        <span className={styles.backLogoAccent}>GUILD</span>ELINE
      </Link>
      <h1>서비스 소개</h1>
      <p className={styles.updated}>Guildeline — 게임 추천 서비스</p>

      <h2>무엇을 하는 서비스인가요?</h2>
      <p>
        Guildeline은 Steam 플레이 기록을 분석해 취향에 맞는 게임을 추천해 주는 서비스입니다.
        장르, 플레이 시간, 선호 태그를 종합해 예산 범위 내에서 실제로 좋아할 만한 게임을 찾아드립니다.
      </p>
      <p>
        <Link href="/tonight">오늘 뭐 하지?</Link>에서는 Steam 계정 없이 인원과 남은 시간에 맞춰 게임을 고를 수 있습니다. Steam 게임 목록에서 한국 상점에 공개된 멀티플레이 지원 출시작을 확인하고 매일 변경된 정보를 반영합니다. 인원, 시간, 분위기, 무료 여부와 제목 조건을 적용한 뒤 일치하는 전체 게임에서 같은 확률로 최대 8개를 뽑습니다. ‘남은 게임 보기’를 누르면 처음 추천한 게임을 제외한 나머지 전체를 20개씩 살펴보고 후보에 추가할 수 있습니다. 인원 정보는 상점 소개, 로컬 4인 태그, 일부 게임의 편집 가이드를 참고합니다. 인원을 지정하면 지원 인원을 파악하기 어려운 게임은 기본적으로 제외합니다. 권장 시간은 게임 태그와 가이드를 바탕으로 추정한 모임 길이입니다. 직접 후보를 추가하거나 친구 투표로 결정할 수도 있습니다.
      </p>

      <h2>게임을 어떻게 고르나요?</h2>
      <p>
        <Link href="/#explore">게임 탐색</Link>은 Steam 한국 상점에서 검색합니다. 추천에 쓰이는 태그가 아직 없는 게임도 상점에서 확인할 수 있습니다.
        태그가 있는 게임은 비슷한 작품을 찾아볼 수 있습니다. 추천에는 Steam 상점에서 갱신하는 게임별 태그, 이전에 SteamSpy로 수집한 태그와 Steam의 공개 플레이 기록을 활용합니다.
      </p>
      <p>
        <Link href="/squad">스쿼드 분석</Link>은 두 가지 질문에 답합니다.
        지금 같이 할 게임을 찾을 때는 전원의 공개 보유 목록을 대조합니다. 새 게임을 추천할 때는 각자 플레이 시간이 긴 게임을 최대 15개씩 살펴보고,
        플레이 시간의 제곱근을 태그 투표 수에 곱해 취향을 계산합니다. 네 명 중 세 명 이상에게 나타난 태그가 네 명 그룹의 공통 취향에 반영됩니다.
        스쿼드 추천은 멤버별 유사도 평균에 65%, 가장 낮은 멤버의 유사도에 25%, 그룹 취향과의 유사도에 10%를 반영합니다. 스쿼드 분석에는 생성형 AI를 사용하지 않습니다.
        태그는 플레이 가능 인원이나 호환성을 보장하지 않으니 구매 전에 상점에서 확인하세요.
      </p>

      <h2>어떻게 만들어졌나요?</h2>
      <p>
        Guildeline은 개인 개발자가 만든 독립 프로젝트입니다. &ldquo;이미 가진 게임 라이브러리를 기반으로
        다음에 뭘 사야 할지 알고 싶다&rdquo;는 단순한 문제의식에서 출발했습니다.
      </p>
      <p>
        Steam Web API, 개인 추천용 Claude, Supabase를 조합해 만들어졌으며,
        Valve Corporation 및 Steam과 무관한 독립 서비스입니다.
      </p>

      <h2>누가 운영하나요?</h2>
      <p>
        개인 개발자가 운영하는 소규모 서비스입니다. 서비스 관련 문의나 피드백은
        아래 이메일로 보내주시면 최대한 빠르게 답변드리겠습니다.
      </p>

      <h2>문의</h2>
      <p>
        <ContactEmail />
      </p>
      <p>
        개인정보 처리 방식은{' '}
        <Link href="/privacy">개인정보처리방침</Link>을,
        서비스 이용 조건은{' '}
        <Link href="/terms">이용약관</Link>을 참고해 주세요.
      </p>
    </main>
  )
}
