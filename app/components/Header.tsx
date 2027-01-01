'use client'
import { LanguageSwitch, useEnglish } from '@/app/components/Locale'

import { useEffect, useRef, useState } from 'react'
import Link from '@/app/components/Locale'
import { newPasswordError } from '@/lib/password-safety'
import { useAuth } from '@/app/context/AuthContext'
import { recordSignup, trackEvent } from '@/lib/analytics'
import styles from './Header.module.css'
import GuildelineMark from './GuildelineMark'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential: string }) => void
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black'
              size?: 'large' | 'medium' | 'small'
              locale?: string
            },
          ) => void
        }
      }
    }
  }
}

function SteamIcon({ fill = '#c6d4df' }: { fill?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill={fill}>
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.455 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.252 0-2.265-1.014-2.265-2.265z" />
    </svg>
  )
}

type LoginView = 'login' | 'signup' | 'verify' | 'forgot' | 'forgot-sent'

function Toast({ message }: { message: string }) {
  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <span className={styles.toastIcon} aria-hidden="true">
        ✓
      </span>
      {message}
    </div>
  )
}

export default function Header() {
  const en = useEnglish()
  const modalTitles: Record<LoginView, string> = {
    login: en ? 'Sign in to Guildeline' : 'guildeline에 로그인하기',
    signup: en ? 'Join Guildeline' : 'Guildeline 회원가입',
    verify: en ? 'Verify your email' : '이메일 인증',
    forgot: en ? 'Reset password' : '비밀번호 재설정',
    'forgot-sent': en ? 'Check your inbox' : '이메일을 확인하세요',
  }

  const { session, steamId, isPublic, setSteamId, supabase, authState } = useAuth()
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [loginView, setLoginView] = useState<LoginView>('login')
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [showLinkPopup, setShowLinkPopup] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkLoading, setLinkLoading] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const menuDropdownRef = useRef<HTMLDivElement>(null)
  const loginModalRef = useRef<HTMLDivElement>(null)
  const linkPopupRef = useRef<HTMLDivElement>(null)
  const googleBtnRef = useRef<HTMLDivElement>(null)
  const loginTriggerRef = useRef<HTMLElement | null>(null)
  const linkTriggerRef = useRef<HTMLElement | null>(null)

  // Derived — no state needed
  const isSteamUser = session?.user?.email?.endsWith('@steam.playfit') ?? false
  const showOAuth = loginView === 'login' || loginView === 'signup'
  const userEmail = session?.user?.email ?? ''
  const dismissedKey = session?.user?.id ? `steam_link_dismissed_${session.user.id}` : null

  // Track previous settled user ID to detect sign-in vs. page-load session restore
  const prevSessionUserIdRef = useRef<string | null | undefined>(undefined)

  // Close login modal and show link popup only when user actively signs in (not on page refresh)
  useEffect(() => {
    if (authState === 'loading') return // wait for steamId to be fetched
    const currentId = session?.user?.id ?? null
    if (prevSessionUserIdRef.current === undefined) {
      prevSessionUserIdRef.current = currentId // initial settled state — record only
      return
    }
    const prev = prevSessionUserIdRef.current
    prevSessionUserIdRef.current = currentId
    if (currentId === prev) return // no user change
    if (prev !== null || currentId === null) return // logout or unrelated change

    // 로그인 모달 닫기
    setShowLoginModal(false)
    setLoginView('login')
    setEmailInput('')
    setPasswordInput('')
    setPasswordConfirm('')
    setOtpInput('')
    setAuthError(null)
    // Steam 미연동 + 팝업을 아직 닫은 적 없으면 1회만 자동 표시
    if (authState === 'unlinked_auth' && currentId) {
      const key = `steam_link_dismissed_${currentId}`
      if (!localStorage.getItem(key)) setShowLinkPopup(true)
    }
  }, [authState, session?.user?.id])

  // Open login modal from custom event (dispatched by home page anon CTA)
  useEffect(() => {
    const handler = () => {
      loginTriggerRef.current = document.activeElement as HTMLElement
      setShowLoginModal(true)
    }
    // A direct visit from the lightweight public directory uses this same login dialog.
    const current = new URL(window.location.href)
    if (/^\/(?:en\/)?games(?:\/page\/\d+)?$/.test(current.pathname) && current.search === '?signin=1') {
      window.history.replaceState(window.history.state, '', current.pathname)
      handler()
    }
    window.addEventListener('guildeline:open-login', handler)
    return () => window.removeEventListener('guildeline:open-login', handler)
  }, [])

  // Close hamburger menu on Escape or outside click
  useEffect(() => {
    if (!menuOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuBtnRef.current?.contains(e.target as Node) ||
        menuDropdownRef.current?.contains(e.target as Node)
      )
        return
      setMenuOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

  // Render Google Sign-In button via GIS renderButton (avoids FedCM dependency)
  useEffect(() => {
    if (!showLoginModal || !googleBtnRef.current || !window.google?.accounts?.id) return
    window.google.accounts.id.initialize({
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      callback: async ({ credential }: { credential: string }) => {
        trackEvent('google_login_started')
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: credential,
        })
        if (error)
          setAuthError(
            en ? 'Google sign-in failed. Please try again.' : 'Google 로그인에 실패했어요. 다시 시도해주세요',
          )
        else {
          // GIS 콜백은 useEffect 클로저 밖 — setters는 stable하므로 직접 호출
          setShowLoginModal(false)
          setLoginView('login')
          setEmailInput('')
          setPasswordInput('')
          setPasswordConfirm('')
          setOtpInput('')
          setAuthError(null)
          setAuthLoading(false)
        }
      },
    })
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      locale: en ? 'en' : 'ko',
    })
  }, [showLoginModal, showOAuth, supabase, en])

  // Close login modal on Escape; focus first input on open; focus trap (Tab/Shift+Tab)
  useEffect(() => {
    if (!showLoginModal) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLoginModal(false)
        setLoginView('login')
        setEmailInput('')
        setPasswordInput('')
        setPasswordConfirm('')
        setOtpInput('')
        setAuthError(null)
        setAuthLoading(false)
        loginTriggerRef.current?.focus()
        loginTriggerRef.current = null
      }
      if (e.key === 'Tab') {
        const modal = loginModalRef.current
        if (!modal) return
        // querySelectorAll은 이벤트 시점에 실행 — loginView 변경 시에도 항상 현재 DOM 반영
        const focusable = Array.from(
          modal.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null) // display:none 요소 제외
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault()
            last.focus()
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    loginModalRef.current?.querySelector<HTMLInputElement>('input')?.focus()
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showLoginModal])

  // Close link popup on Escape; focus input on open
  useEffect(() => {
    if (!showLinkPopup) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowLinkPopup(false)
        setLinkUrl('')
        setLinkError(null)
        linkTriggerRef.current?.focus()
        linkTriggerRef.current = null
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    linkPopupRef.current?.querySelector<HTMLInputElement>('input')?.focus()
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [showLinkPopup])

  function closeLoginModal() {
    setShowLoginModal(false)
    setLoginView('login')
    setEmailInput('')
    setPasswordInput('')
    setPasswordConfirm('')
    setOtpInput('')
    setAuthError(null)
    setAuthLoading(false)
    loginTriggerRef.current?.focus()
    loginTriggerRef.current = null
  }

  function closeLinkPopup() {
    if (dismissedKey) localStorage.setItem(dismissedKey, 'true')
    setShowLinkPopup(false)
    setLinkUrl('')
    setLinkError(null)
    linkTriggerRef.current?.focus()
    linkTriggerRef.current = null
  }

  function switchView(view: LoginView) {
    setLoginView(view)
    setAuthError(null)
  }

  const handleLogout = async () => {
    setMenuOpen(false)
    setLogoutLoading(true)
    await fetch('/api/auth/signout', { method: 'POST' })
    window.location.href = en ? '/en' : '/'
  }

  const handleSteamLogin = () => {
    trackEvent('steam_login_started')
    window.location.href = en ? '/api/auth/steam?lang=en' : '/api/auth/steam'
  }

  const handleSignIn = async () => {
    setAuthLoading(true)
    setAuthError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: emailInput.trim(),
      password: passwordInput,
    })
    setAuthLoading(false)
    if (error) setAuthError(en ? 'Incorrect email or password.' : '이메일 또는 비밀번호가 올바르지 않아요')
    else closeLoginModal()
  }

  const handleSignUp = async () => {
    if (passwordInput !== passwordConfirm) {
      setAuthError(en ? 'Passwords do not match.' : '비밀번호가 일치하지 않아요')
      return
    }
    if (passwordInput.length < 6) {
      setAuthError(en ? 'Use at least 6 characters.' : '비밀번호는 6자 이상이어야 해요')
      return
    }
    setAuthLoading(true)
    setAuthError(null)
    const passwordError = await newPasswordError(passwordInput, en)
    if (passwordError) {
      setAuthLoading(false)
      setAuthError(passwordError)
      return
    }
    const { data, error } = await supabase.auth.signUp({
      email: emailInput.trim(),
      password: passwordInput,
    })
    setAuthLoading(false)
    if (error) {
      setAuthError(
        error.message.toLowerCase().includes('already registered')
          ? en
            ? 'This email is already registered.'
            : '이미 가입된 이메일이에요'
          : en
            ? 'Couldn’t create your account. Please try again.'
            : '회원가입에 실패했어요. 다시 시도해주세요',
      )
    } else if (data.user?.identities?.length === 0) {
      setAuthError(
        en
          ? 'This email is linked to Google. Sign in with Google.'
          : '이미 Google계정으로 가입된 이메일이에요. Google로 로그인해주세요',
      )
    } else {
      setLoginView('verify')
    }
  }

  const handleVerifyOtp = async () => {
    setAuthLoading(true)
    setAuthError(null)
    const { data, error } = await supabase.auth.verifyOtp({
      email: emailInput.trim(),
      token: otpInput.trim(),
      type: 'signup',
    })
    setAuthLoading(false)
    if (error) setAuthError(en ? 'Invalid verification code.' : '인증 코드가 올바르지 않아요')
    else {
      if (data.user) recordSignup(data.user, true)
      closeLoginModal()
    }
  }

  const handleForgotPassword = async () => {
    setAuthLoading(true)
    setAuthError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(emailInput.trim(), {
      redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL}${en ? '/en' : ''}/reset-password`,
    })
    setAuthLoading(false)
    if (error) {
      setAuthError(
        en ? 'Couldn’t send email. Please try again.' : '이메일 발송에 실패했어요. 다시 시도해주세요',
      )
    } else {
      setLoginView('forgot-sent')
    }
  }

  const handleLinkSteam = async () => {
    setLinkLoading(true)
    setLinkError(null)
    try {
      const res = await fetch('/api/auth/link-steam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steamUrl: linkUrl.trim() }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string; steam_id?: string }
      if (data.ok) {
        setSteamId(data.steam_id ?? null)
        closeLinkPopup()
        setToast(en ? 'Steam account linked!' : 'Steam 계정이 연동되었어요!')
        setTimeout(() => setToast(null), 3500)
      } else {
        setLinkError(
          data.error === 'INVALID_URL'
            ? en
              ? 'Enter a valid Steam URL.'
              : '올바른 Steam URL을 입력해주세요'
            : data.error === 'STEAM_ALREADY_LINKED'
              ? en
                ? 'This Steam account is already linked to another account.'
                : '이미 다른 계정에 연동된 Steam 계정이에요'
              : en
                ? 'Couldn’t link account. Please try again.'
                : '연동에 실패했어요. 다시 시도해주세요',
        )
      }
    } catch {
      setLinkError(en ? 'Couldn’t link account. Please try again.' : '연동에 실패했어요. 다시 시도해주세요')
    } finally {
      setLinkLoading(false)
    }
  }

  return (
    <>
      {toast && <Toast message={toast} />}
      <div className={styles.authFloat}>
        <LanguageSwitch />
        {session ? (
          <div className={styles.menuWrap}>
            {authState === 'unlinked_auth' && (
              <button
                className={styles.steamHeaderBtn}
                onClick={(e) => {
                  linkTriggerRef.current = e.currentTarget
                  setShowLinkPopup(true)
                }}
                aria-label={en ? 'Link Steam account' : 'Steam 계정 연동하기'}
              >
                <SteamIcon fill="currentColor" />
                <span>{en ? 'Link Steam' : 'Steam 연동'}</span>
              </button>
            )}
            <button
              ref={menuBtnRef}
              className={styles.menuBtn}
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? (en ? 'Close menu' : '메뉴 닫기') : en ? 'Open menu' : '메뉴 열기'}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpen1 : ''}`} />
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpen2 : ''}`} />
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpen3 : ''}`} />
            </button>

            {menuOpen && (
              <div ref={menuDropdownRef} className={styles.dropdown} role="menu">
                {/* User info */}
                <div className={styles.dropdownUser}>
                  {isSteamUser ? (
                    <span className={styles.dropdownEmail}>{en ? 'Steam sign-in' : 'Steam 로그인'}</span>
                  ) : (
                    <span className={styles.dropdownEmail}>{userEmail}</span>
                  )}
                  {steamId ? (
                    <span className={styles.dropdownSteamBadge}>{en ? 'Steam linked' : 'Steam 연동됨'}</span>
                  ) : (
                    <>
                      <p className={styles.dropdownSteamHint}>
                        {en
                          ? 'Link Steam to use play history or pick from your library.'
                          : '연동하면 플레이 기록 자동 분석 + 라이브러리 직접 선택'}
                      </p>
                      <button
                        className={styles.dropdownSteamLink}
                        onClick={(e) => {
                          linkTriggerRef.current = e.currentTarget
                          setMenuOpen(false)
                          setShowLinkPopup(true)
                        }}
                        role="menuitem"
                      >
                        {en ? 'Link Steam' : 'Steam 연동하기'}
                      </button>
                    </>
                  )}
                </div>

                <div className={styles.dropdownDivider} />

                {isPublic && session?.user?.id && (
                  <Link
                    href={`/users/${session.user.id}`}
                    className={styles.dropdownItem}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {en ? 'My profile' : '내 프로필 보기'}
                  </Link>
                )}

                <Link
                  href="/settings"
                  className={styles.dropdownItem}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                >
                  {en ? 'Settings' : '내 설정'}
                </Link>

                <div className={styles.dropdownDivider} />

                <button
                  className={`${styles.dropdownItem} ${styles.dropdownLogout}`}
                  onClick={handleLogout}
                  disabled={logoutLoading}
                  role="menuitem"
                >
                  {logoutLoading ? (en ? 'Signing out…' : '로그아웃 중…') : en ? 'Sign out' : '로그아웃'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={(e) => {
              loginTriggerRef.current = e.currentTarget
              setShowLoginModal(true)
            }}
            className={styles.loginBtn}
          >
            {en ? 'Sign in' : '로그인'}
          </button>
        )}
      </div>

      {/* Login Modal */}
      {showLoginModal && (
        <div
          className={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLoginModal()
          }}
        >
          <div className={styles.modalWrap} ref={loginModalRef}>
            {/* Title row — title centered, close button at right */}
            <div className={styles.modalTitleRow}>
              <h2 id="login-modal-title" className={styles.modalTitle}>
                {loginView === 'login' ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/guildeline-logo.png"
                      alt=""
                      aria-hidden="true"
                      width={22}
                      height={22}
                      className={styles.modalTitleIcon}
                    />
                    <span className={styles.modalTitleAccent}>guildeline</span>
                    {en ? ' sign-in' : '에 로그인하기'}
                  </>
                ) : (
                  modalTitles[loginView]
                )}
              </h2>
              <button
                onClick={closeLoginModal}
                className={styles.closeBtn}
                aria-label={en ? 'Close dialog' : '모달 닫기'}
              >
                ✕
              </button>
            </div>

            {/* Bordered card */}
            <div className={styles.card}>
              {loginView === 'login' && (
                <>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="modal-email" className={styles.fieldLabel}>
                      {en ? 'Email address' : '이메일 주소'}
                    </label>
                    <input
                      id="modal-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      className={styles.modalInput}
                      placeholder="you@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      spellCheck={false}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <div className={styles.fieldHeader}>
                      <label htmlFor="modal-password" className={styles.fieldLabel}>
                        {en ? 'Password' : '비밀번호'}
                      </label>
                      <button
                        onClick={() => switchView('forgot')}
                        className={styles.inlineLink}
                        type="button"
                      >
                        {en ? 'Forgot password?' : '비밀번호 찾기'}
                      </button>
                    </div>
                    <input
                      id="modal-password"
                      type="password"
                      name="password"
                      autoComplete="current-password"
                      className={styles.modalInput}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      spellCheck={false}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && emailInput.trim() && passwordInput) void handleSignIn()
                      }}
                    />
                  </div>
                  {authError && (
                    <>
                      <p className={styles.modalError} role="alert">
                        {authError}
                      </p>
                      <p className={styles.modalDesc}>
                        {en ? 'New here?' : '처음이신가요?'}{' '}
                        <button onClick={() => switchView('signup')} className={styles.inlineLink}>
                          {en ? 'Create an account' : '회원가입하기'}
                        </button>
                      </p>
                    </>
                  )}
                  <button
                    onClick={handleSignIn}
                    className={styles.primaryBtn}
                    disabled={authLoading || !emailInput.trim() || !passwordInput}
                  >
                    {authLoading ? (en ? 'Signing in…' : '로그인 중…') : en ? 'Sign in' : '로그인'}
                  </button>
                </>
              )}

              {loginView === 'signup' && (
                <>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="signup-email" className={styles.fieldLabel}>
                      {en ? 'Email address' : '이메일 주소'}
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      className={styles.modalInput}
                      placeholder="you@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      spellCheck={false}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="signup-password" className={styles.fieldLabel}>
                      {en ? 'Password' : '비밀번호'}
                    </label>
                    <input
                      id="signup-password"
                      type="password"
                      name="new-password"
                      autoComplete="new-password"
                      className={styles.modalInput}
                      placeholder={en ? 'At least 6 characters…' : '6자 이상…'}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      spellCheck={false}
                    />
                  </div>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="signup-confirm" className={styles.fieldLabel}>
                      {en ? 'Confirm password' : '비밀번호 확인'}
                    </label>
                    <input
                      id="signup-confirm"
                      type="password"
                      name="confirm-password"
                      autoComplete="new-password"
                      className={styles.modalInput}
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      spellCheck={false}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && emailInput.trim() && passwordInput && passwordConfirm)
                          void handleSignUp()
                      }}
                    />
                  </div>
                  {authError && (
                    <p className={styles.modalError} role="alert">
                      {authError}
                    </p>
                  )}
                  <button
                    onClick={handleSignUp}
                    className={styles.primaryBtn}
                    disabled={authLoading || !emailInput.trim() || !passwordInput || !passwordConfirm}
                  >
                    {authLoading ? (en ? 'Working…' : '처리 중…') : en ? 'Sign up' : '회원가입'}
                  </button>
                </>
              )}

              {loginView === 'verify' && (
                <>
                  <p className={styles.modalDesc}>
                    <strong>{emailInput}</strong>
                    {en
                      ? ' — enter the six-digit code we sent to this address.'
                      : '으로 발송된 6자리 인증 코드를 입력해주세요'}
                  </p>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="modal-otp" className={styles.fieldLabel}>
                      {en ? 'Verification code' : '인증 코드'}
                    </label>
                    <input
                      id="modal-otp"
                      type="text"
                      name="otp"
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      className={styles.modalInput}
                      placeholder="XXXXXX"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      spellCheck={false}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && otpInput.length === 6) void handleVerifyOtp()
                      }}
                    />
                  </div>
                  {authError && (
                    <p className={styles.modalError} role="alert">
                      {authError}
                    </p>
                  )}
                  <button
                    onClick={handleVerifyOtp}
                    className={styles.primaryBtn}
                    disabled={authLoading || otpInput.length !== 6}
                  >
                    {authLoading ? (en ? 'Verifying…' : '확인 중…') : en ? 'Verify email' : '인증 완료'}
                  </button>
                </>
              )}

              {loginView === 'forgot' && (
                <>
                  <p className={styles.modalDesc}>
                    {en
                      ? 'Enter your account email to get a password reset link.'
                      : '가입한 이메일 주소를 입력하면 비밀번호 재설정 링크를 보내드려요'}
                  </p>
                  <div className={styles.fieldGroup}>
                    <label htmlFor="forgot-email" className={styles.fieldLabel}>
                      {en ? 'Email address' : '이메일 주소'}
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      className={styles.modalInput}
                      placeholder="you@example.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      spellCheck={false}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && emailInput.trim()) void handleForgotPassword()
                      }}
                    />
                  </div>
                  {authError && (
                    <p className={styles.modalError} role="alert">
                      {authError}
                    </p>
                  )}
                  <button
                    onClick={handleForgotPassword}
                    className={styles.primaryBtn}
                    disabled={authLoading || !emailInput.trim()}
                  >
                    {authLoading
                      ? en
                        ? 'Sending…'
                        : '발송 중…'
                      : en
                        ? 'Send reset link'
                        : '재설정 링크 발송'}
                  </button>
                </>
              )}

              {loginView === 'forgot-sent' && (
                <p className={styles.modalDesc}>
                  <strong>{emailInput}</strong>
                  {en
                    ? ' — check this inbox for your password reset link.'
                    : '으로 비밀번호 재설정 링크를 발송했어요. 이메일을 확인해주세요.'}
                </p>
              )}
            </div>

            {/* OAuth buttons — outside card, only on login/signup */}
            {showOAuth && (
              <div className={styles.oauthSection}>
                <div className={styles.orDivider}>
                  <span>{en ? 'or' : '또는'}</span>
                </div>
                <div ref={googleBtnRef} className={styles.googleBtnContainer} />
                <button onClick={handleSteamLogin} className={styles.steamBtn}>
                  <SteamIcon />
                  {en ? 'Sign in with Steam' : 'Steam으로 로그인하기'}
                </button>
              </div>
            )}

            {/* Footer link — outside card */}
            <div className={styles.authFooter}>
              {loginView === 'login' && (
                <span>
                  {en ? 'New here?' : '처음이신가요?'}{' '}
                  <button onClick={() => switchView('signup')} className={styles.footerLink}>
                    {en ? 'Sign up' : '회원가입'}
                  </button>
                </span>
              )}
              {loginView === 'signup' && (
                <span>
                  {en ? 'Already a member?' : '이미 계정이 있으신가요?'}{' '}
                  <button onClick={() => switchView('login')} className={styles.footerLink}>
                    {en ? 'Sign in' : '로그인'}
                  </button>
                </span>
              )}
              {(loginView === 'verify' || loginView === 'forgot' || loginView === 'forgot-sent') && (
                <button onClick={() => switchView('login')} className={styles.footerLink}>
                  {en ? '← Back to sign in' : '← 로그인으로'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Steam Link Popup */}
      {showLinkPopup && (
        <div
          className={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="link-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLinkPopup()
          }}
        >
          <div className={styles.modalWrap} ref={linkPopupRef}>
            {/* Logo — centered, above title and close button */}
            <div className={styles.modalLogoArea}>
              <GuildelineMark size={48} />
            </div>

            {/* Title row — title centered, close button at right */}
            <div className={styles.modalTitleRow}>
              <h2 id="link-popup-title" className={styles.modalTitle}>
                {en ? 'Link Steam account' : 'Steam 계정 연동'}
              </h2>
              <button
                onClick={closeLinkPopup}
                className={styles.closeBtn}
                aria-label={en ? 'Close popup' : '팝업 닫기'}
              >
                ✕
              </button>
            </div>
            <div className={styles.card}>
              <div className={styles.fieldGroup}>
                <label htmlFor="steam-url-input" className={styles.fieldLabel}>
                  {en ? 'Steam profile URL' : 'Steam 프로필 URL'}
                </label>
                <input
                  id="steam-url-input"
                  type="url"
                  name="steam-url"
                  autoComplete="off"
                  className={styles.modalInput}
                  placeholder="https://steamcommunity.com/id/…"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  spellCheck={false}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && linkUrl.trim()) void handleLinkSteam()
                  }}
                />
              </div>
              {linkError && (
                <p className={styles.modalError} role="alert">
                  {linkError}
                </p>
              )}
              <button
                onClick={handleLinkSteam}
                className={styles.primaryBtn}
                disabled={linkLoading || !linkUrl.trim()}
              >
                {linkLoading ? (en ? 'Linking…' : '연동 중…') : en ? 'Link account' : '연동하기'}
              </button>
            </div>
            <div className={styles.authFooter}>
              <button onClick={closeLinkPopup} className={styles.footerLink}>
                {en ? 'Close' : '닫기'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
