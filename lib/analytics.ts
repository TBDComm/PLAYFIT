import type { User } from '@supabase/supabase-js'

declare global {
  interface Window {
    gtag?: (command: string, ...args: unknown[]) => void
  }
}

// Keep the original landing page through navigation and login redirects.
// Never attach search terms, invite URLs, account identifiers or form data.
function entry() {
  try {
    const key = 'guildeline-landing'
    const cached = sessionStorage.getItem(key)
    if (cached) return JSON.parse(cached)
    const path = location.pathname
    const landing =
      /^\/(?:en\/)?(?:games\/\d+|(?:blog|recommend|genre)\/[\w-]+|community(?:\/(?:board|friends))?|tonight|genre|blog|squad)?$/.test(
        path,
      )
        ? path
        : 'other'
    const host = document.referrer ? new URL(document.referrer).hostname : ''
    const source = /^(www\.)?google\.(com|co\.kr|co\.jp|[a-z]{2})$/.test(host)
      ? 'google'
      : /(^|\.)naver\.com$/.test(host)
        ? 'naver'
        : /(^|\.)bing\.com$/.test(host)
          ? 'bing'
          : host
            ? 'other'
            : 'direct'
    const values = { entry_page: landing, entry_channel: source }
    sessionStorage.setItem(key, JSON.stringify(values))
    return values
  } catch {
    return {}
  }
}
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) entry()

export function trackEvent(eventName: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) return
  try {
    const values = { ...entry(), ...params }
    const send = () => window.gtag?.('event', eventName, values)
    if (window.gtag) send()
    else window.setTimeout(send, 1000)
  } catch {
    /* Analytics must never block site actions. */
  }
}

export function recordSignup(user: User, verified = false) {
  if (typeof window === 'undefined' || !process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID) return
  const method = user.email?.endsWith('@steam.playfit')
    ? 'steam'
    : user.app_metadata.provider === 'google'
      ? 'google'
      : 'email'
  const created = Date.parse(user.created_at)
  const signedIn = Date.parse(user.last_sign_in_at || '')
  if (
    !verified &&
    (method === 'email' ||
      !Number.isFinite(signedIn) ||
      !Number.isFinite(created) ||
      Math.abs(signedIn - created) > 60000 ||
      Math.abs(Date.now() - signedIn) > 120000)
  )
    return
  try {
    const key = 'guildeline-joined-' + method
    if (sessionStorage.getItem(key) === user.created_at) return
    sessionStorage.setItem(key, user.created_at)
    trackEvent('sign_up', { method })
  } catch {
    /* Storage may be disabled. */
  }
}
