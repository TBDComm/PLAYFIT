// Run on Node 24 with node scripts/tonight-test.mjs
import assert from 'node:assert/strict'
import { affordable, rankSquad, analyzeSquad } from '../lib/squad.ts'
import { playerRange, indexGame, card } from '../lib/party-finder.ts'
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
assert.deepEqual(playerRange('Co-op for 1–4 players.'), [2, 4])
assert.deepEqual(playerRange('Online for up to eight players.'), [2, 8])
assert.equal(playerRange('Two teams and 4 maps'), undefined)
const steamItem = {
  id: outside.id,
  name: outside.title,
  categories: { supported_player_categoryids: outside.categories },
  is_free: true,
  tagids: [7178, 1654],
  basic_info: { short_description: outside.description },
}
const indexed = indexGame(steamItem, '다른 게임')
assert.equal(indexed.alias, outside.title)
assert.equal(indexed.minutes, 30)
assert.equal(indexed.minimum, 2)
assert.equal(indexed.maximum, 6)
assert.equal(indexed.relax, true)
assert.equal(indexed.coop, true)
assert.equal(indexed.pvp, false)
assert.equal(indexed.free, true)
assert.equal(card(indexed).title, '다른 게임')
assert.deepEqual(card(indexed).range, [2, 6])
assert.equal(indexGame({ ...steamItem, release: { is_coming_soon: true } }, ''), null)
assert.equal(
  indexGame({ ...steamItem, categories: { supported_player_categoryids: [2] }, tagids: [3859] }, ''),
  null,
)
assert.equal(indexGame({ ...steamItem, basic_info: {} }, '').minimum, null)
assert.deepEqual(playerRange('Invite up to three friends'), [2, 4])
assert.deepEqual(playerRange('A two-player adventure.'), [2, 2])
assert.deepEqual(playerRange('2 to 8 people online'), [2, 8])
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
