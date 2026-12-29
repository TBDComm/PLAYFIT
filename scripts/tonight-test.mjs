// Run on Node 24 with node scripts/tonight-test.mjs
import assert from 'node:assert/strict'
import { affordable, rankSquad, analyzeSquad } from '../lib/squad.ts'
import { options, picks, multiTag, supportsGroup } from '../lib/tonight.ts'
import { almostShared, sharedLibrary } from '../lib/shared-library.ts'

assert.equal(new Set(picks.map((g) => g.id)).size, picks.length)
assert.deepEqual(
  options(2, 60, '협동', true).map((g) => g.id),
  [582500],
)
assert(!options(4, 30, '', false).some((g) => g.minutes > 30))
assert(!supportsGroup(620, 4))
assert(multiTag({ 'Online Co-Op': 3 }))
assert(!multiTag({ Singleplayer: 9 }))
for (let n = 2; n <= 8; n++) assert(options(n, 60, '', false).length >= 2)
const game = (appid) => ({ appid, name: 'Title ' + appid, playtime_hours: 100 })
const lists = [
  [1, 2, 3, 3],
  [1, 2, 4],
  [1, 4, 6],
].map((l) => l.map(game))
assert.deepEqual(sharedLibrary(lists), [{ appid: 1, name: 'Title 1' }])
assert.deepEqual(almostShared(lists), [
  { appid: 2, name: 'Title 2' },
  { appid: 4, name: 'Title 4' },
])
assert.deepEqual(almostShared(lists.slice(0, 2)), [])
const members = [
  { steamId: 'A', tagProfile: { Adventure: 1 }, ownedAppIds: [1, 2] },
  { steamId: 'B', tagProfile: { Action: 1 }, ownedAppIds: [2, 3] },
]
const profile = analyzeSquad(members)
assert.deepEqual(profile.allExcludedAppIds, [1, 2, 3])
const ranked = rankSquad(
  [
    { appid: '10', tags: { Action: 1 } },
    { appid: '20', tags: { Action: 1, Adventure: 1 } },
  ],
  members,
  profile.mergedProfile,
)
assert.equal(ranked[0].appid, 20)
assert.equal(ranked[0].fit, 74)
assert(affordable({ is_free: true, price_krw: 0 }, true, null))
assert(!affordable(undefined, true, null))
assert(!affordable(undefined, false, 20000))
assert(!affordable({ is_free: false, price_krw: null }, false, 100))
assert(affordable({ is_free: false, price_krw: 9900 }, false, 9900))
assert(!affordable({ is_free: false, price_krw: 9900 }, false, 9800))
console.log('PASS party filters, shared titles, single missing purchase, ranking, free and price limits')
