'use client'
import { useEnglish } from '@/app/components/Locale'
import {MatchNotice} from '../community/board/Friends'
import Image from 'next/image'
import Link from '@/app/components/Locale'
import styles from '../discovery.module.css'

export default function HubNav({
  community = false,
  tonight = false,
}: {
  tonight?: boolean
  community?: boolean
}) {
  const en = useEnglish()

  return (
    <header className={styles.bar}>
      <div className={styles.shell}>
        <Link className={styles.logo} href="/" aria-label={en ? 'Guildeline home' : 'Guildeline 홈'}>
          <Image src="/guildeline-logo.png" width={36} height={36} alt="" unoptimized />
          <span>
            <b>GUILD</b>ELINE
          </span>
        </Link>
        <nav aria-label={en ? 'Main menu' : '주 메뉴'}>
          <Link href="/tonight" aria-current={tonight ? 'page' : undefined}>
            {en ? 'Game night' : '오늘 뭐 하지?'}
          </Link>
          <Link href="/#explore">{en ? 'Explore' : '게임 탐색'}</Link>
          <Link href="/community" aria-current={community ? 'page' : undefined}>
            {en ? 'Community' : '커뮤니티'}
          </Link>
          <Link href="/squad">{en ? 'Squad match' : '스쿼드 분석'}</Link>
          <Link href="/#personal">{en ? 'For you' : '내 취향 추천'}</Link>
          <Link href="/blog">{en ? 'Guides' : '게임 가이드'}</Link>
        </nav>
      </div>
      {community&&<MatchNotice/>}
    </header>
  )
}
