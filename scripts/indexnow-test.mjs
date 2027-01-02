import assert from 'node:assert/strict'
import { inventory, delta } from './indexnow.mjs'
const thread = '/community/board/00000000-0000-4000-8000-000000000001'
const list = [
  '/',
  '/en',
  '/en/community/friends',
  '/community/friends',
  '/community/board',
  thread,
  '/api/board',
  '/community?room=private',
  '/settings',
  '/community/board?sort=mine',
  '/games/620',
  '/en/recommend/no-mic',
]
const xml = list
  .map((p) => '<url><loc>https://guildeline.com' + p + '</loc><lastmod>2027-01-01</lastmod></url>')
  .join('')
const map = inventory(xml + '<url><loc>https://example.com/</loc></url>')
assert.equal(Object.keys(map).length, 8)
assert.equal(map[thread], '2027-01-01')
assert.deepEqual(delta(map, map), [])
assert.ok(delta(null, map).includes('/en/community/friends'))
assert.deepEqual(delta(map, { ...map, [thread]: '2027-01-02' }), [
  thread,
  '/community/board',
  '/community/friends',
])
const next = { ...map, '/games/123': '' }
delete next[thread]
assert.deepEqual(delta({ ...map, '/api/board': '' }, next), [
  '/games/123',
  thread,
  '/community/board',
  '/community/friends',
])
console.log('PASS IndexNow add/edit/remove, deduplication and public URL boundaries')
