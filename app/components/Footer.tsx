'use client'
import { useEnglish } from '@/app/components/Locale'
import Link from '@/app/components/Locale'
import styles from './Footer.module.css'

export default function Footer() {
  const en = useEnglish()

  return (
    <footer className={styles.footer}>
      <nav className={styles.links} aria-label="Footer links">
        <Link href="/tonight">{en ? 'Game night' : '오늘 뭐 하지?'}</Link>
        <Link href="/games">{en ? 'Multiplayer games' : '멀티게임 목록'}</Link>
        <Link prefetch={false} href="/community/friends">{en?'Gaming friends':'게임 친구 찾기'}</Link>
        <Link href="/community/board">{en ? 'Forum' : '자유게시판'}</Link>
        <Link href="/genre">{en ? 'Browse genres' : '장르별 탐색'}</Link>
        <Link href="/blog">{en ? 'Guides & picks' : '블로그 & 게임 추천'}</Link>
        <span className={styles.sep} aria-hidden="true">
          ·
        </span>
        <Link href="/about">{en ? 'About us' : '서비스 소개'}</Link>
        <span className={styles.sep} aria-hidden="true">
          ·
        </span>
        <Link href="/privacy">{en ? 'Privacy Policy' : '개인정보처리방침'}</Link>
        <span className={styles.sep} aria-hidden="true">
          ·
        </span>
        <Link href="/terms">{en ? 'Terms of Use' : '이용약관'}</Link>
      </nav>
      <p className={styles.copy}>© 2026 Guildeline</p>
    </footer>
  )
}
