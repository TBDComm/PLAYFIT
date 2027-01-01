'use client'
import { useEnglish } from '@/app/components/Locale'
import Link from '@/app/components/Locale'
import styles from './error.module.css'

export default function NotFound() {
  const en = useEnglish()

  return (
    <main id="main-content" className={styles.main}>
      <p className={styles.label}>404</p>
      <h1 className={styles.title}>{en ? 'Page not found' : '페이지를 찾을 수 없어요'}</h1>
      <Link href="/" className={styles.link}>
        {en ? 'Back home →' : '홈으로 →'}
      </Link>
    </main>
  )
}
