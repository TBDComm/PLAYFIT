'use client'
import { useEnglish } from '@/app/components/Locale'

import styles from './page.module.css'

export default function ScrollToTopButton() {
  const en = useEnglish()

  return (
    <button
      type="button"
      className={styles.scrollToTop}
      onClick={() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      }}
    >
      {en ? 'Back to top' : '맨 위로 올라가기'}
    </button>
  )
}
