import DiscoverLinks from '../components/DiscoverLinks'
import type { Metadata } from 'next'
import { serviceSupabase as db } from '@/lib/supabase'
import type { Feed } from '@/lib/community'
import HubNav from '../components/HubNav'
import hub from '../discovery.module.css'
import Community from './Community'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const metadata: Metadata = {
    title: en
      ? 'Find Steam teammates · Multiplayer parties and reviews'
      : '스팀 멀티플레이 파티 모집 · 게임 친구 찾기와 후기',
    description: en
      ? 'Find Steam teammates and share group sizes, star ratings, reviews and comments.'
      : '스팀에서 같이 할 사람을 찾고 친구를 모집하세요. 게임별로 함께 플레이한 인원, 별점, 후기와 댓글을 공유하세요.',
    alternates: { canonical: 'https://guildeline.com/community' },
  }
  async function Page({
    searchParams,
  }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>
  }) {
    const q = await searchParams
    // Public landing only. Room chat, membership and personal tabs are never prefetched.
    const [feed, picks] = await Promise.all([
      q.room || q.game || q.tab === 'mine'
        ? null
        : db
            .rpc('community_feed', { p_uid: null, p_game: null, p_room: null, p_mine: false })
            .abortSignal(AbortSignal.timeout(2500)),
      db.rpc('community_picks').abortSignal(AbortSignal.timeout(2000)),
    ])
    const data = feed?.data as Feed | null
    return (
      <main className={hub.home} id="main-content">
        <HubNav community />
        <div className={hub.shell}>
          <Community initial={data ? { ...data, messages: [] } : undefined} picks={picks.data || []} />
          <DiscoverLinks article="free-party-games" />
        </div>
      </main>
    )
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
