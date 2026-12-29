// Run on Node 24 with node scripts/tonight-test.mjs
import assert from 'node:assert/strict'
import { affordable, rankSquad, analyzeSquad } from '../lib/squad.ts'
import { describe, playerRange, ranked, parseSearch, storeParams } from '../lib/party-finder.ts'
import { gameTags } from '../lib/steam-browse.ts'
import { picks, multiTag, supportsGroup } from '../lib/tonight.ts'
import { almostShared, sharedLibrary } from '../lib/shared-library.ts'

assert.equal(new Set(picks.map((g) => g.id)).size, picks.length)
const outside = {
  id: 9999999,
  title: 'Other example',
  names: ['Party Game'],
  categories: [1, 9, 38],
  description: 'Online for two to six players.',
  free: true,
}
const title = describe(outside, '협동', true)
assert.equal(title.id, outside.id)
assert.deepEqual(playerRange('Co-op for 1–4 players.'), [2, 4])
assert.deepEqual(playerRange('Online for up to eight players.'), [2, 8])
assert.equal(playerRange('Two teams and 4 maps'), undefined)
assert.equal(describe(outside, '대결', true), null)
assert.equal(describe({ ...outside, free: false }, '협동', true), null)
assert.equal(describe({ ...outside, categories: [2] }, '', false), null)
assert.deepEqual(ranked([title], 6, 30, true), [title])
assert.equal(ranked([title], 7, 30, true).length, 0)
const unknown = describe({ ...outside, description: 'co-op' }, '', false)
assert.equal(ranked([unknown], 4, 60, true).length, 0)
assert.equal(ranked([unknown], 4, 60, false).length, 1)
assert.equal(storeParams(408, '협동', true, '').get('start'), '40700')
assert.equal(storeParams(1, '대결', true, '').get('maxprice'), 'free')
assert.equal(
  parseSearch('<a data-ds-itemkey="App_123"><span class="title">A &amp; B</span></a>').get(123),
  'A & B',
)
assert.equal(gameTags({ tags: [{ tagid: 1, weight: 70 }] }, new Map([[1, 'Action']])).Action, 70)
assert(!supportsGroup(620, 4))
assert(multiTag({ 'Online Co-Op': 3 }))
assert(!multiTag({ Singleplayer: 9 }))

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
const squads = rankSquad(
  [
    { appid: '10', tags: { Action: 1 } },
    { appid: '20', tags: { Action: 1, Adventure: 1 } },
  ],
  members,
  profile.mergedProfile,
)
assert.equal(squads[0].appid, 20)
assert.equal(squads[0].fit, 74)
assert(affordable({ is_free: true, price_krw: 0 }, true, null))
assert(!affordable(undefined, true, null))
assert(!affordable(undefined, false, 20000))
assert(!affordable({ is_free: false, price_krw: null }, false, 100))
assert(affordable({ is_free: false, price_krw: 9900 }, false, 9900))
assert(!affordable({ is_free: false, price_krw: 9900 }, false, 9800))
console.log('PASS party filters, shared titles, single missing purchase, ranking, free and price limits')
