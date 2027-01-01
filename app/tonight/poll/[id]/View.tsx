import type { Metadata } from 'next'
import Ballot from './Ballot'
import { isRoom } from '@/lib/community'
import { notFound } from 'next/navigation'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const title = en
    ? 'What should we play? Game poll | Guildeline'
    : '우리 오늘 뭐 하지? 게임 투표 | Guildeline'
  const description = en
    ? 'Vote for a game with friends. One vote per browser, changeable until the deadline.'
    : '친구들이 고른 게임에 한 표를 보내 주세요. 한 브라우저에서 한 표씩, 마감 전까지 바꿀 수 있어요.'
  const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: null },
    robots: { index: false, follow: false },
    openGraph: { title, description, images: ['/hub-art/camp.png'] },
    twitter: { title, description, images: ['/hub-art/camp.png'] },
  }
  async function Page({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    if (!isRoom(id)) notFound()
    return <Ballot key={id} id={id} />
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
