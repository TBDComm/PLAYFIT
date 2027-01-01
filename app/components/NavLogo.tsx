'use client'
import { useEnglish } from '@/app/components/Locale'

import Link from '@/app/components/Locale'
import { usePathname } from 'next/navigation'
import styles from './NavLogo.module.css'

export default function NavLogo() {
  const en = useEnglish()

  const pathname = usePathname().replace(/^\/en(?=\/|$)/, '') || '/'

  // Home page already has the large GUILDELINE wordmark — no logo needed
  if (pathname === '/' || pathname.startsWith('/community') || pathname.startsWith('/tonight')) return null

  return (
    <div className={styles.bar}>
      <Link href="/" className={styles.wordmark} aria-label={en ? 'Guildeline home' : 'Guildeline 홈'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/guildeline-logo.png"
          alt=""
          aria-hidden="true"
          width={19}
          height={19}
          style={{ width: 'auto' }}
          className={styles.logoMark}
        />
        <span>
          <span className={styles.play}>GUILD</span>ELINE
        </span>
      </Link>
    </div>
  )
}
