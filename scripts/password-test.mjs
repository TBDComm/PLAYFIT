// Node 24+, isolated fixtures only. Never query real account data here.
import assert from 'node:assert/strict'
import { newPasswordError } from '../lib/password-safety.ts'
import { POST } from '../app/api/password-range/route.ts'
const originalFetch = globalThis.fetch
const value = 'offline test fixture 🔒'
const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value)))
const hex = Buffer.from(digest).toString('hex').toUpperCase()
const prefix = hex.slice(0, 5),
  tail = hex.slice(5)
const filler = '0'.repeat(35) + ':4'
try {
  let rows = tail + ':3\r\n' + filler
  let hits = 0
  let outage = false
  let proxyUnavailable = false
  globalThis.fetch = async (url, options) => {
    if (url === '/api/password-range') {
      assert.equal(options.body, prefix)
      assert.equal(options.credentials, 'omit')
      if (proxyUnavailable) return new Response(null, { status: 503 })
      return POST(new Request('https://guildeline.com' + url, options))
    }
    hits++
    assert.equal(url, 'https://api.pwnedpasswords.com/range/' + prefix)
    assert.equal(options.headers['Add-Padding'], 'true')
    assert.equal(options.body, undefined)
    if (outage) throw new Error('offline')
    return new Response(rows)
  }
  const invalid = await POST(new Request('https://example.invalid', { method: 'POST', body: 'ABCDEF' }))
  assert.equal(invalid.status, 400)
  assert.equal(hits, 0)
  assert.match(await newPasswordError(value), /유출 기록/)
  rows = tail + ':0\r\n' + filler
  assert.equal(await newPasswordError(value), null)
  proxyUnavailable = true
  assert.equal(await newPasswordError(value), null)
  proxyUnavailable = false
  rows = 'broken'
  assert.match(await newPasswordError(value), /다시 시도/)
  outage = true
  assert.match(await newPasswordError(value), /다시 시도/)
  assert.equal(hits, 6)
  console.log('PASS prefix-only, reject invalid inputs, block known leak, ignore padding, handle outages')
} finally {
  globalThis.fetch = originalFetch
}
