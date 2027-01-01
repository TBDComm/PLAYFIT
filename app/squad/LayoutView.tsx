import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { pageMeta } from '@/lib/locale'

export function localized(en: boolean) {
  const metadata: Metadata = {
    title: en
      ? 'Compare Steam libraries and find games for your squad | Guildeline'
      : '스쿼드 분석과 공통 보유 게임 찾기 | Guildeline',
    description: en
      ? 'Compare the Steam libraries of 2–4 friends and find new games everyone might enjoy.'
      : '친구 2~4명의 Steam 라이브러리를 비교하고 공통 취향에 맞는 새 게임을 찾아보세요.',
    alternates: { canonical: '/squad' },
  }

  function Page({ children }: { children: ReactNode }) {
    return children
  }

  return { Page, metadata: pageMeta(metadata, en) }
}
