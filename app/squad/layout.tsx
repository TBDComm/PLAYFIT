import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: '스쿼드 분석과 공통 보유 게임 찾기 | Guildeline',
  description: '친구 2~4명의 Steam 라이브러리를 비교하고 공통 취향에 맞는 새 게임을 찾아보세요.',
  alternates: { canonical: '/squad' },
}

export default function SquadLayout({children}: { children: ReactNode }) {
  return children
}
