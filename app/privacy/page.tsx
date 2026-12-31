import ContactEmail from '@/app/components/ContactEmail'
import Link from 'next/link'
import type { Metadata } from 'next'
import styles from '../legal.module.css'

export const metadata: Metadata = {
  title: '개인정보처리방침 — Guildeline',
  description: 'Guildeline 서비스의 개인정보 수집·이용·보관 정책을 안내합니다.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.backLogo} aria-label="GUILDELINE 홈으로">
        <span className={styles.backLogoAccent}>GUILD</span>ELINE
      </Link>
      <h1>개인정보처리방침</h1>
      <p className={styles.updated}>최종 업데이트: 2026년 12월 29일</p>

      <h2>1. 수집하는 개인정보</h2>
      <p>Guildeline은 서비스 제공을 위해 아래 정보를 수집합니다.</p>
      <ul>
        <li>이메일 주소 — 이메일·비밀번호 또는 Google 계정으로 가입 시</li>
        <li>Steam ID / 프로필 URL — Steam 계정 연동 또는 Steam 로그인 시</li>
        <li>Steam 공개 게임 목록과 플레이 기록 — 추천과 공통 보유 게임 비교에 사용합니다. 공통 보유 게임 비교 결과는 별도의 공유 세션으로 저장하지 않습니다.</li>
        <li>스쿼드 추천 — 멤버 Steam ID, 취향 분석과 추천 결과를 Supabase에 저장합니다. 공유 링크를 가진 사람은 만료 전까지 결과를 볼 수 있습니다</li>
        <li>게임 태그 가중치 — 추천 결과에 대한 피드백을 바탕으로 Supabase에 저장되는 취향 데이터</li>
      </ul>

      <h2>2. 쿠키 및 추적 기술</h2>
      <p>Guildeline은 다음 목적으로 쿠키와 유사 기술을 사용합니다.</p>
      <ul>
        <li>친구 투표를 만들거나 참여하면 무작위 식별자를 투표 전용 쿠키에 저장합니다. 투표 생성 또는 참여 시점부터 24시간 동안 같은 브라우저의 선택을 변경하고 중복 집계를 방지하는 데 사용합니다.</li>
        <li>스쿼드에서 멤버 주소 저장을 선택하면 현재 브라우저의 로컬 저장소에 프로필 주소가 남습니다. 스쿼드의 저장 삭제 버튼이나 브라우저 설정에서 지울 수 있습니다.</li>
        <li>로그인 세션 유지 (Supabase 인증 쿠키)</li>
        <li>Google Analytics 4 — 유입 경로, 첫 방문 페이지, 가입 및 투표·파티 참여 등 서비스 이용 통계를 측정합니다.</li>
        <li>Google AdSense — 사이트 확인 및 광고 게재 시 Google과 제3자 광고 제공업체가 쿠키를 사용하여 이전 방문에 따른 광고를 제공할 수 있습니다.</li>
      </ul>
      <p>
        브라우저 설정에서 쿠키를 비활성화할 수 있으나, 일부 기능이 제한될 수 있습니다. <a href="https://myadcenter.google.com/">Google 내 광고 센터</a>에서 개인 맞춤 광고를 관리할 수 있습니다. <a href="https://policies.google.com/technologies/partner-sites?hl=ko">Google의 데이터 이용 안내</a>도 확인하세요.
      </p>

      <h2>3. 제3자 서비스</h2>
      <ul>
        <li>Steam (Valve Corporation) — 게임 검색어를 상점에 전달하며 게임 이미지, 보유 목록 및 플레이 기록을 조회합니다</li>
        <li>Google OAuth — Google 계정 로그인</li>
        <li>Google Analytics 4 — 서비스 이용 통계</li>
        <li>Google AdSense — 광고 서비스</li>
        <li>Supabase — 사용자 인증 및 데이터 저장 (EU 표준 계약 조항 준수)</li>
        <li>
          <a href="https://haveibeenpwned.com/Passwords" rel="noreferrer">Have I Been Pwned</a> — 이메일 가입과 비밀번호 재설정 시
          브라우저에서 계산한 비밀번호 해시의 앞 5자리만 길드라인 서버를 거쳐 전송합니다.
          서버가 검사 서비스에 연결할 수 없으면 브라우저가 직접 요청하며 이때 검사 서비스가 IP 주소를 볼 수 있습니다.
          브라우저에서 유출 기록을 대조하며, 이 검사 서비스에 비밀번호 원문, 전체 해시, 이메일 주소를 보내지 않습니다.
        </li>
        <li>Anthropic Claude API — 개인 게임 추천에 사용합니다. 스쿼드 분석과 친구 투표에는 사용하지 않습니다.</li>
      </ul>

      <h2>4. 개인정보 보관 및 삭제</h2>
      <p>친구 투표는 게임 후보와 생성자의 무작위 식별자, 투표자의 무작위 식별자와 선택을 Supabase에 저장합니다. Steam 주소는 투표에 포함하지 않습니다. 링크를 가진 사람은 후보와 합계를 확인할 수 있습니다. 생성 후 24시간이 지나면 접근이 차단되며 다음 투표 생성 시 만료된 데이터가 삭제됩니다.</p>
      <p>
        커뮤니티에서는 로그인 계정과 모집방, 참여 기록, 대화, 게임 평가 및 댓글을 연결해 저장합니다.
        모집 글과 참여 인원 수, 평가 및 댓글은 공개되며, 대화는 해당 방의 현재 참여자만 읽을 수 있습니다.
        공개 글에 연락처나 초대 코드를 적지 마세요.
      </p>
      <p>
        방장이 방을 닫으면 참여 기록과 대화도 삭제됩니다. 시작 시각으로부터 3시간이 지난 방은 접근이 차단되고
        다음 모집방 생성 시 기록과 대화가 함께 삭제됩니다. 평가와 댓글은 직접 삭제하거나 계정을 삭제할 때까지 보관합니다.
      </p>
      <p>
        계정 삭제를 요청하시면 저장된 이메일, Steam ID, 태그 가중치 데이터를 삭제합니다.
        삭제 요청은 아래 이메일로 보내주세요.
      </p>

      <h2>5. 미성년자</h2>
      <p>
        Guildeline은 만 14세 미만 아동으로부터 의도적으로 개인정보를 수집하지 않습니다.
        미성년자의 정보가 수집되었음을 인지한 경우 즉시 삭제합니다.
      </p>

      <h2>6. 문의</h2>
      <p>
        개인정보 관련 문의는{' '}
        <ContactEmail />로 보내주세요.
      </p>
    </main>
  )
}
