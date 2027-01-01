// Check a complete password only on submit. SHA-1 is the Pwned Passwords
// range protocol, never a password storage scheme. Compare locally.
export async function newPasswordError(password: string, en = false): Promise<string | null> {
  const offline = en
    ? 'Couldn’t check for exposed passwords. Please try again later.'
    : '유출 여부를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.'
  try {
    const bytes = new TextEncoder().encode(password)
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
    const prefix = hex.slice(0, 5)
    const proxy = await fetch('/api/password-range', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: prefix,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    }).catch(() => null)
    // Keep registration available when an edge provider cannot reach the range API.
    const response = proxy?.ok
      ? proxy
      : await fetch('https://api.pwnedpasswords.com/range/' + prefix, {
          headers: { 'Add-Padding': 'true' },
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.timeout(7000),
        })
    if (!response.ok) return offline
    const rows = (await response.text()).trim().split(/\r?\n/)
    const tail = hex.slice(5)
    let hasData = false
    for (const line of rows) {
      const match = /^([0-9A-F]{35}):(\d+)$/i.exec(line)
      if (!match) return offline
      if (Number(match[2]) === 0) continue // padding
      hasData = true
      if (match[1].toUpperCase() === tail) {
        return en
          ? 'This password appeared in a data breach. Choose another password.'
          : '유출 기록이 있는 비밀번호예요. 다른 비밀번호를 사용해 주세요.'
      }
    }
    return hasData ? null : offline
  } catch {
    return offline
  }
}
