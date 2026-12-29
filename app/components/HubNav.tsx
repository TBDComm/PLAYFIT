import Image from 'next/image'
import Link from 'next/link'
import styles from '../discovery.module.css'

export default function HubNav({ community = false, tonight = false }: { tonight?:boolean; community?: boolean }) {
  return (
    <header className={styles.bar}>
      <div className={styles.shell}>
        <Link className={styles.logo} href="/" aria-label="Guildeline 홈">
          <Image src="/guildeline-logo.png" width={36} height={36} alt="" unoptimized />
          <span>
            <b>GUILD</b>ELINE
          </span>
        </Link>
        <nav aria-label="주 메뉴">
          <Link href="/tonight" aria-current={tonight?'page':undefined}>오늘 뭐 하지?</Link>
          <Link href="/#explore">게임 탐색</Link>
          <Link href="/community" aria-current={community ? 'page' : undefined}>
            커뮤니티
          </Link>
          <Link href="/squad">스쿼드 분석</Link>
          <Link href="/#personal">내 취향 추천</Link>
          <Link href="/blog">게임 가이드</Link>
        </nav>
      </div>
    </header>
  )
}
