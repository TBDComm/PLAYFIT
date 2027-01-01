'use client'
import { useEnglish } from '@/app/components/Locale'

import styles from './error.module.css'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const en = useEnglish()

  return (
    <main id="main-content" className={styles.main}>
      <p className={styles.label}>{en ? 'Error' : '오류'}</p>
      <h1 className={styles.title}>{en ? 'Something went wrong' : '문제가 발생했어요'}</h1>
      <button type="button" onClick={reset} className={styles.button}>
        {en ? 'Retry' : '다시 시도'}
      </button>
    </main>
  )
}
