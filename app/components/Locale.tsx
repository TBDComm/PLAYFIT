'use client'

import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import type { ComponentProps, ReactNode } from 'react'
import { isEnglish, localPath } from '@/lib/locale'
import { Languages } from 'lucide-react'
import styles from './Header.module.css'

export function useEnglish() {
  return isEnglish(usePathname())
}

export function Document({ children, className }: { children: ReactNode; className: string }) {
  return (
    <html lang={useEnglish() ? 'en' : 'ko'} className={className}>
      {children}
    </html>
  )
}
export function SkipLink() {
  return (
    <a href="#main-content" className="skip-link">
      {useEnglish() ? 'Skip to content' : '본문으로 바로가기'}
    </a>
  )
}

export default function Link({ href, ...rest }: ComponentProps<typeof NextLink>) {
  const en = useEnglish()
  return <NextLink {...rest} href={typeof href === 'string' ? localPath(href, en) : href} />
}

export function LanguageSwitch() {
  const path = usePathname()
  const en = isEnglish(path)
  const next = localPath(path, !en)
  const label = en ? '한국어' : 'English'
  return (
    <a
      className={styles.language}
      href={next}
      lang={en ? 'ko' : 'en'}
      hrefLang={en ? 'ko' : 'en'}
      title={label}
      onClick={(event) => {
        const url = new URL(window.location.href)
        url.pathname = next
        window.dispatchEvent(new CustomEvent('guildeline:localize', { detail: url.searchParams }))
        event.currentTarget.href = url.href
      }}
    >
      <Languages size={16} aria-hidden />
      <span>{label}</span>
    </a>
  )
}
