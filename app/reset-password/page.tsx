'use client'
import { localPath } from '@/lib/locale'
import { useEnglish } from '@/app/components/Locale'

import { useEffect, useMemo, useState } from 'react'
import Link from '@/app/components/Locale'
import { newPasswordError } from '@/lib/password-safety'
import { useRouter } from 'next/navigation'
import { createBrowserClient } from '@supabase/ssr'
import type { AuthChangeEvent } from '@supabase/supabase-js'
import styles from './page.module.css'
import GuildelineMark from '@/app/components/GuildelineMark'

export default function ResetPasswordPage() {
  const en = useEnglish()

  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)

  const router = useRouter()
  const supabase = useMemo(
    () =>
      createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!),
    [],
  )

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (event === 'PASSWORD_RECOVERY') setSessionReady(true)
    })
    return () => subscription.unsubscribe()
  }, [supabase])

  const handleSubmit = async () => {
    if (password !== passwordConfirm) {
      setError(en ? 'Passwords do not match.' : '비밀번호가 일치하지 않아요')
      return
    }
    if (password.length < 6) {
      setError(en ? 'Use at least 6 characters.' : '비밀번호는 6자 이상이어야 해요')
      return
    }
    setLoading(true)
    setError(null)
    const passwordError = await newPasswordError(password, en)
    if (passwordError) {
      setLoading(false)
      setError(passwordError)
      return
    }
    const { error } = await supabase.auth.updateUser({ password })
    setLoading(false)
    if (error) {
      setError(
        en
          ? 'Couldn’t change your password. Your link may have expired.'
          : '비밀번호 변경에 실패했어요. 링크가 만료됐을 수 있어요',
      )
    } else {
      setDone(true)
      setTimeout(() => router.push(localPath('/', en)), 2000)
    }
  }

  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.container}>
        <GuildelineMark size={48} />
        <h1 className={styles.title}>{en ? 'Set a new password' : '새 비밀번호 설정'}</h1>
        <div className={styles.card}>
          <div aria-live="polite">
            {done ? (
              <p className={styles.desc}>
                {en ? 'Password updated. Returning home…' : '비밀번호가 변경됐어요. 홈으로 이동합니다…'}
              </p>
            ) : !sessionReady ? (
              <p className={styles.desc}>{en ? 'Checking link…' : '링크를 확인하는 중…'}</p>
            ) : (
              <>
                <div className={styles.fieldGroup}>
                  <label htmlFor="new-password" className={styles.fieldLabel}>
                    {en ? 'New password' : '새 비밀번호'}
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    name="new-password"
                    autoComplete="new-password"
                    className={styles.input}
                    placeholder={en ? 'At least 6 characters…' : '6자 이상…'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    spellCheck={false}
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="confirm-password" className={styles.fieldLabel}>
                    {en ? 'Confirm password' : '비밀번호 확인'}
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    name="confirm-password"
                    autoComplete="new-password"
                    className={styles.input}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    spellCheck={false}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && password && passwordConfirm) void handleSubmit()
                    }}
                  />
                </div>
                {error && (
                  <p className={styles.error} role="alert">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleSubmit}
                  className={styles.primaryBtn}
                  disabled={loading || !password || !passwordConfirm}
                >
                  {loading ? (en ? 'Updating…' : '변경 중…') : en ? 'Change password' : '비밀번호 변경'}
                </button>
              </>
            )}
          </div>
        </div>
        <div className={styles.footer}>
          <Link href="/" className={styles.footerLink}>
            {en ? '← Home' : '← 홈으로'}
          </Link>
        </div>
      </div>
    </main>
  )
}
