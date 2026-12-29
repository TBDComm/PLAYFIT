// Read-only regression check. Pass a running app URL as the first argument.
import assert from 'node:assert/strict'
const origin = process.argv[2] ?? 'http://127.0.0.1:3000'
const ids = (rows) => rows.map((g) => g.id)
async function get(params, status = 200) {
  const url = new URL('/api/tonight', origin)
  url.search = new URLSearchParams(params)
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  const data = await res.json()
  assert.equal(res.status, status, JSON.stringify({ params, error: data.error }))
  return data
}
async function check(filters, walkAll = false) {
  const draw = await get(filters)
  if (draw.total <= 8) {
    assert.equal(draw.games.length, draw.total)
    return
  }
  const shown = ids(draw.games)
  const seen = new Set(shown)
  assert.equal(seen.size, 8)
  const rem = draw.total - 8
  const pages = Math.ceil(rem / 20)
  const options = { ...filters, exclude: shown.join(',') }
  const numbers = walkAll
    ? Array.from({ length: pages }, (_, i) => i + 1)
    : [...new Set([1, Math.min(2, pages), pages])]
  let first = []
  for (const page of numbers) {
    const result = await get({ ...options, page })
    assert.equal(result.total, rem)
    assert.equal(result.page, page)
    assert.equal(result.games.length, Math.min(20, rem - (page - 1) * 20))
    if (page === 1) first = ids(result.games)
    for (const game of result.games) {
      assert(!seen.has(game.id), 'Duplicate game ' + game.id)
      seen.add(game.id)
      if (filters.players && (filters.strict !== 0 || game.range))
        assert(game.range && game.range[0] <= filters.players && game.range[1] >= filters.players)
      if (filters.free) assert(game.free)
      if (filters.minutes) assert(game.minutes <= filters.minutes)
      if (filters.mood === '협동') assert(game.mode.includes('협동'))
    }
  }
  if (walkAll) assert.equal(seen.size, draw.total)
  assert.deepEqual(ids((await get({ ...options, page: 1 })).games), first)
  console.log(
    'PASS',
    JSON.stringify(filters),
    draw.total,
    '=',
    shown.length,
    '+',
    rem,
    'in',
    pages,
    'pages, checked',
    numbers.length,
  )
}
await check({})
await check({ players: 4, minutes: 60, mood: '협동', free: 1 }, true)
await check({ q: 'party', players: 4, strict: 0 })
await get({ exclude: '1,2,3,4,5,6,7,7', page: 1 }, 400)
await get({ exclude: '1,2,3,4,5,6,7,8', page: 0 }, 400)
await get({ exclude: '1,2,3,4,5,6,7,8', order: 'invalid' }, 400)
console.log('PASS invalid page inputs')
