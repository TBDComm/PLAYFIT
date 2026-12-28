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
        <Suspense fallback={<p>커뮤니티를 불러오고 있어요…</p>}>
          <Community />
        </Suspense>
      </div>
    </main>
  )
}
