import DiscoverLinks from '../components/DiscoverLinks'
import type { Metadata } from 'next'
import { Suspense } from 'react'
import HubNav from '../components/HubNav'
import hub from '../discovery.module.css'
import Community from './Community'

export const metadata: Metadata = {
  title: '멀티플레이 커뮤니티 · 파티 모집과 게임 평가',
  description: 'Steam 게임별로 같이 할 사람을 모집하고 함께 플레이한 인원, 별점, 후기와 댓글을 공유하세요.',
  alternates: { canonical: 'https://guildeline.com/community' },
}
export default function CommunityPage() {
  return (
    <main className={hub.home} id="main-content">
      <HubNav community />
      <div className={hub.shell}>
        <Suspense fallback={<section style={{padding:'42px 0'}}><h1>스팀 멀티게임 파티 라운지</h1><p>게임 이름으로 모집 중인 방을 찾고, 인원과 플레이 스타일에 맞는 방을 만드세요. 게임별 후기에서 함께한 인원과 별점, 댓글도 볼 수 있어요.</p></section>}>
          <Community />
        </Suspense>
        <DiscoverLinks article="free-party-games"/>
      </div>
    </main>
  )
}
