import ContactEmail from '@/app/components/ContactEmail'
import Link from '@/app/components/Locale'
import type { Metadata } from 'next'
import styles from '../legal.module.css'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const metadata: Metadata = {
    title: en ? 'Privacy Policy — Guildeline' : '개인정보처리방침 — Guildeline',
    description: en
      ? 'How Guildeline collects, uses and retains personal information.'
      : 'Guildeline 서비스의 개인정보 수집·이용·보관 정책을 안내합니다.',
    alternates: { canonical: '/privacy' },
  }

  function Page() {
    return (
      <main className={styles.page}>
        <Link
          href="/"
          className={styles.backLogo}
          aria-label={en ? 'Back to Guildeline' : 'GUILDELINE 홈으로'}
        >
          <span className={styles.backLogoAccent}>GUILD</span>ELINE
        </Link>
        <h1>{en ? 'Privacy Policy' : '개인정보처리방침'}</h1>
        <p className={styles.updated}>
          {en ? 'Last updated December 29, 2026' : '최종 업데이트: 2026년 12월 29일'}
        </p>

        <h2>{en ? '1. Personal information we collect' : '1. 수집하는 개인정보'}</h2>
        <p>
          {en
            ? 'Guildeline collects the following information to provide the service.'
            : 'Guildeline은 서비스 제공을 위해 아래 정보를 수집합니다.'}
        </p>
        <ul>
          <li>
            {en
              ? 'Email address when you sign up with email and password or Google.'
              : '이메일 주소 — 이메일·비밀번호 또는 Google 계정으로 가입 시'}
          </li>
          <li>
            {en
              ? 'Steam ID and profile URL when you link or sign in with Steam.'
              : 'Steam ID / 프로필 URL — Steam 계정 연동 또는 Steam 로그인 시'}
          </li>
          <li>
            {en
              ? 'Public Steam libraries and play history for recommendations and library comparisons. We do not save library comparisons as separate shared sessions.'
              : 'Steam 공개 게임 목록과 플레이 기록 — 추천과 공통 보유 게임 비교에 사용합니다. 공통 보유 게임 비교 결과는 별도의 공유 세션으로 저장하지 않습니다.'}
          </li>
          <li>
            {en
              ? 'Squad recommendations, including member Steam IDs, preference analysis and results, are stored in Supabase. Anyone with the link can view results until expiry.'
              : '스쿼드 추천 — 멤버 Steam ID, 취향 분석과 추천 결과를 Supabase에 저장합니다. 공유 링크를 가진 사람은 만료 전까지 결과를 볼 수 있습니다'}
          </li>
          <li>
            {en
              ? 'Game tag weights based on your recommendation feedback are stored in Supabase.'
              : '게임 태그 가중치 — 추천 결과에 대한 피드백을 바탕으로 Supabase에 저장되는 취향 데이터'}
          </li>
        </ul>

        <h2>{en ? '2. Cookies and tracking' : '2. 쿠키 및 추적 기술'}</h2>
        <p>
          {en
            ? 'Guildeline uses cookies and similar technology for the following purposes.'
            : 'Guildeline은 다음 목적으로 쿠키와 유사 기술을 사용합니다.'}
        </p>
        <ul>
          <li>
            {en
              ? 'When you create or vote in a poll, a poll cookie saves a random identifier for 24 hours. It lets you change your vote in the same browser and prevents duplicate counts.'
              : '친구 투표를 만들거나 참여하면 무작위 식별자를 투표 전용 쿠키에 저장합니다. 투표 생성 또는 참여 시점부터 24시간 동안 같은 브라우저의 선택을 변경하고 중복 집계를 방지하는 데 사용합니다.'}
          </li>
          <li>
            {en
              ? 'If you choose to save squad members, this browser stores their profile URLs locally. Clear them on the squad page or in your browser settings.'
              : '스쿼드에서 멤버 주소 저장을 선택하면 현재 브라우저의 로컬 저장소에 프로필 주소가 남습니다. 스쿼드의 저장 삭제 버튼이나 브라우저 설정에서 지울 수 있습니다.'}
          </li>
          <li>
            {en
              ? 'Supabase authentication cookies keep you signed in.'
              : '로그인 세션 유지 (Supabase 인증 쿠키)'}
          </li>
          <li>
            {en
              ? 'Google Analytics 4 measures referrals, landing pages, sign-ups, voting and party participation.'
              : 'Google Analytics 4 — 유입 경로, 첫 방문 페이지, 가입 및 투표·파티 참여 등 서비스 이용 통계를 측정합니다.'}
          </li>
          <li>
            {en
              ? 'Google AdSense supports site verification and advertising. Google and third-party vendors may use cookies to show ads based on prior visits.'
              : 'Google AdSense — 사이트 확인 및 광고 게재 시 Google과 제3자 광고 제공업체가 쿠키를 사용하여 이전 방문에 따른 광고를 제공할 수 있습니다.'}
          </li>
        </ul>
        <p>
          {en
            ? 'Disabling cookies in your browser may limit some features. Visit'
            : '브라우저 설정에서 쿠키를 비활성화할 수 있으나, 일부 기능이 제한될 수 있습니다.'}{' '}
          <a href="https://myadcenter.google.com/">{en ? 'My Ad Center' : 'Google 내 광고 센터'}</a>
          {en ? 'to manage personalized ads. See also' : '에서 개인 맞춤 광고를 관리할 수 있습니다.'}{' '}
          <a href="https://policies.google.com/technologies/partner-sites?hl=ko">
            {en ? 'how Google uses data' : 'Google의 데이터 이용 안내'}
          </a>
          {en ? '.' : '도 확인하세요.'}
        </p>

        <h2>{en ? '3. Third-party services' : '3. 제3자 서비스'}</h2>
        <ul>
          <li>
            {en
              ? 'Steam (Valve Corporation) receives game search terms and provides game images, libraries and play history.'
              : 'Steam (Valve Corporation) — 게임 검색어를 상점에 전달하며 게임 이미지, 보유 목록 및 플레이 기록을 조회합니다'}
          </li>
          <li>{en ? 'Google OAuth for Google sign-in' : 'Google OAuth — Google 계정 로그인'}</li>
          <li>{en ? 'Google Analytics 4 for usage statistics' : 'Google Analytics 4 — 서비스 이용 통계'}</li>
          <li>{en ? 'Google AdSense for advertising' : 'Google AdSense — 광고 서비스'}</li>
          <li>
            {en
              ? 'Supabase for authentication and storage under EU Standard Contractual Clauses'
              : 'Supabase — 사용자 인증 및 데이터 저장 (EU 표준 계약 조항 준수)'}
          </li>
          <li>
            <a href="https://haveibeenpwned.com/Passwords" rel="noreferrer">
              Have I Been Pwned
            </a>{' '}
            {en
              ? '— On email sign-up and password resets, the browser hashes the password and sends only the first five characters of the hash via our server. If the server cannot reach the service, the browser contacts it directly, revealing your IP address to that service. The browser checks for matches locally. We do not send plaintext passwords, full hashes or email addresses to this service.'
              : '— 이메일 가입과 비밀번호 재설정 시 브라우저에서 계산한 비밀번호 해시의 앞 5자리만 길드라인 서버를 거쳐 전송합니다. 서버가 검사 서비스에 연결할 수 없으면 브라우저가 직접 요청하며 이때 검사 서비스가 IP 주소를 볼 수 있습니다. 브라우저에서 유출 기록을 대조하며, 이 검사 서비스에 비밀번호 원문, 전체 해시, 이메일 주소를 보내지 않습니다.'}
          </li>
          <li>
            {en
              ? 'Anthropic Claude API for personal recommendations only. Squad analysis and friend polls do not use Claude.'
              : 'Anthropic Claude API — 개인 게임 추천에 사용합니다. 스쿼드 분석과 친구 투표에는 사용하지 않습니다.'}
          </li>
        </ul>

        <h2>{en ? '4. Retention and deletion' : '4. 개인정보 보관 및 삭제'}</h2>
        <p>
          {en
            ? 'Forum posts, images, game choices and replies are public and may appear in search results under a player alias. We store them with your account until you delete the content or your account. We also associate likes, blocks, reports and posting limits with your account. Moderators can review reports and hide content. Blocking filters your own forum view. Previously issued image links expire after two minutes.'
            : '자유게시판의 글, 사진, 게임 후보와 댓글은 작성자 별칭과 함께 공개되며 검색 결과에 노출될 수 있습니다. 게시물은 직접 삭제하거나 계정을 삭제할 때까지 계정과 연결해 보관합니다. 추천, 차단, 신고와 작성 횟수 제한 정보도 계정과 연결합니다. 관리자는 신고를 검토하고 게시물을 숨길 수 있습니다. 차단은 내 게시판 화면에 적용됩니다. 이미 발급된 사진 링크는 2분 후 만료됩니다.'}
        </p>
        <p>
          {en
            ? 'Forum polls use your account as the creator. A random browser identifier is used to count votes. We use browser session storage to avoid counting repeated views in the same tab.'
            : '게시판 투표는 작성자 계정과 연결하며, 투표자에게는 브라우저별 무작위 식별자를 부여합니다. 같은 탭에서 조회수를 중복 집계하지 않기 위해 브라우저 세션 저장소를 사용합니다.'}
        </p>
        <p>
          {en
            ? 'Supabase stores poll choices, random creator and voter identifiers, and votes. Polls exclude Steam addresses. Anyone with the link can see choices and totals. Access ends after 24 hours and expired data is deleted when the next poll is created.'
            : '친구 투표는 게임 후보와 생성자의 무작위 식별자, 투표자의 무작위 식별자와 선택을 Supabase에 저장합니다. Steam 주소는 투표에 포함하지 않습니다. 링크를 가진 사람은 후보와 합계를 확인할 수 있습니다. 생성 후 24시간이 지나면 접근이 차단되며 다음 투표 생성 시 만료된 데이터가 삭제됩니다.'}
        </p>
        <p>
          {en
            ? 'We associate rooms, memberships, chat, reviews and comments with your account. Listings, participant counts, reviews and comments are public. Only current room members can read chat. Keep contact details and invite codes out of public posts.'
            : '커뮤니티에서는 로그인 계정과 모집방, 참여 기록, 대화, 게임 평가 및 댓글을 연결해 저장합니다. 모집 글과 참여 인원 수, 평가 및 댓글은 공개되며, 대화는 해당 방의 현재 참여자만 읽을 수 있습니다. 공개 글에 연락처나 초대 코드를 적지 마세요.'}
        </p>
        <p>
          {en
            ? 'Closing a room deletes its membership history and chat. Access ends three hours after the scheduled start. Expired records and chat are deleted when the next room is created. Ratings and comments remain until you delete them or your account.'
            : '방장이 방을 닫으면 참여 기록과 대화도 삭제됩니다. 시작 시각으로부터 3시간이 지난 방은 접근이 차단되고 다음 모집방 생성 시 기록과 대화가 함께 삭제됩니다. 평가와 댓글은 직접 삭제하거나 계정을 삭제할 때까지 보관합니다.'}
        </p>
        <p>
          {en
            ? 'On account deletion requests we delete stored email addresses, Steam IDs and tag weights. Contact us below to request deletion.'
            : '계정 삭제를 요청하시면 저장된 이메일, Steam ID, 태그 가중치 데이터를 삭제합니다. 삭제 요청은 아래 이메일로 보내주세요.'}
        </p>

        <h2>{en ? '5. Children' : '5. 미성년자'}</h2>
        <p>
          {en
            ? 'We do not knowingly collect personal information from children under 14. We delete information about minors as soon as we become aware of it.'
            : 'Guildeline은 만 14세 미만 아동으로부터 의도적으로 개인정보를 수집하지 않습니다. 미성년자의 정보가 수집되었음을 인지한 경우 즉시 삭제합니다.'}
        </p>

        <h2>{en ? '6. Contact' : '6. 문의'}</h2>
        <p>
          {en ? 'Send privacy questions to' : '개인정보 관련 문의는'} <ContactEmail />
          {en ? '.' : '로 보내주세요.'}
        </p>
      </main>
    )
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
