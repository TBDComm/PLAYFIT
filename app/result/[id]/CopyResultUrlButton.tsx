'use client'
import { useEnglish } from '@/app/components/Locale'

import { useState } from 'react'
import styles from './page.module.css'

export default function CopyResultUrlButton() {
  const en = useEnglish()

  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard API 실패 시 조용히 무시
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        className={styles.copyButton}
        aria-label={en ? 'Copy results URL' : '추천 결과 URL 복사'}
      >
        {copied ? (en ? 'Copied ✓' : '복사됨 ✓') : en ? 'Share results' : '결과 공유하기'}
      </button>
      <span aria-live="polite" aria-atomic="true" className={styles.srOnly}>
        {copied ? (en ? 'Copied' : '복사됨') : ''}
      </span>
    </>
  )
}
